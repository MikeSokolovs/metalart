import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Order, OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import Stripe from 'stripe';
import { z } from 'zod';
import type { SessionUser } from '../auth/auth.service';
import { config, isAdminEmail, isNotifyEmail } from '../config';
import { StorageService } from '../files/storage.service';
import { InvoiceService, invoiceCode } from '../invoice/invoice.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma.service';
import { SettingsService, isLockerCountry } from '../settings/settings.service';
import { cropPixels, orderCode } from './order.util';

export const COUNTRIES = [
  'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB',
  'GR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD', 'ME',
  'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK', 'SM', 'TR',
  'UA', 'VA',
] as const;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => v || undefined);
const fraction = z.number().min(0).max(1);

const createOrderSchema = z.object({
  customerName: text(2, 120),
  email: z.email().max(200),
  phone: text(5, 30),
  locale: z.enum(['lv', 'ru', 'en']).default('lv'),
  orientation: z.enum(['PORTRAIT', 'LANDSCAPE']),
  led: z.boolean().default(false),
  crop: z.object({ x: fraction, y: fraction, w: fraction, h: fraction }),
  country: z.enum(COUNTRIES),
  pickup: z.boolean().default(false),
  lockerName: optionalText(200),
  city: optionalText(120),
  street: optionalText(200),
  postcode: optionalText(20),
});

const updateOrderSchema = z
  .object({
    status: z.enum(OrderStatus),
    paymentStatus: z.enum(PaymentStatus),
    adminNote: z.string().max(5000).nullable(),
    trackingNumber: z.string().trim().max(100).nullable(),
  })
  .partial();

/** Line item names shown on the Stripe payment page. */
const PAY_TEXT: Record<string, { print: string; led: string; shipping: string }> = {
  lv: {
    print: 'Foto uz metāla 30 × 40 cm',
    led: 'Foto uz metāla 30 × 40 cm ar LED apgaismojumu',
    shipping: 'Piegāde',
  },
  ru: {
    print: 'Фото на металле 30 × 40 см',
    led: 'Фото на металле 30 × 40 см с LED-подсветкой',
    shipping: 'Доставка',
  },
  en: {
    print: 'Photo on metal 30 × 40 cm',
    led: 'Photo on metal 30 × 40 cm with LED backlight',
    shipping: 'Delivery',
  },
};

const FORMATS: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const EXT: Record<string, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' };

/** A 400 with a machine-readable code the storefront translates. */
const fail = (code: string, message: string) =>
  new BadRequestException({ code, message });

@Injectable()
export class OrdersService {
  private readonly log = new Logger('Orders');
  private readonly stripe = config.stripeSecretKey
    ? new Stripe(config.stripeSecretKey)
    : null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
    private readonly invoices: InvoiceService,
  ) {}

  async create(
    file: Express.Multer.File | undefined,
    rawData: unknown,
    user: SessionUser | null,
  ) {
    if (!file) throw fail('PHOTO_REQUIRED', 'A photo is required');
    try {
      return await this.createFromUpload(file, rawData, user);
    } catch (err) {
      await this.storage.remove(file.path);
      if (err instanceof HttpException) throw err;
      throw err;
    }
  }

  private async createFromUpload(
    file: Express.Multer.File,
    rawData: unknown,
    user: SessionUser | null,
  ) {
    let json: unknown;
    try {
      json = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
    } catch {
      throw fail('INVALID_DATA', 'Order data is not valid JSON');
    }
    const parsed = createOrderSchema.safeParse(json);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_DATA',
        message: 'Some order fields are missing or invalid',
        fields: parsed.error.issues.map((i) => i.path.join('.')),
      });
    }
    const data = parsed.data;

    const { pickup } = data;
    if (pickup && data.country !== 'LV') {
      throw fail('INVALID_DATA', 'Pickup is only available in Latvia');
    }
    const locker = !pickup && isLockerCountry(data.country);
    if (locker && !data.lockerName) {
      throw fail('LOCKER_REQUIRED', 'Choose an Omniva parcel locker');
    }
    if (!locker && !pickup && (!data.city || !data.street || !data.postcode)) {
      throw fail('ADDRESS_REQUIRED', 'City, street and postcode are required');
    }

    if (file.size < config.minPhotoBytes) {
      throw fail(
        'PHOTO_TOO_SMALL',
        'The photo file is smaller than 1 MB, so it would print blurry',
      );
    }

    let meta: sharp.Metadata;
    try {
      meta = await sharp(file.path).metadata();
    } catch {
      throw fail('PHOTO_UNSUPPORTED', 'The file is not a readable image');
    }
    const mime = meta.format ? FORMATS[meta.format] : undefined;
    if (!mime || !meta.format || !meta.width || !meta.height) {
      throw fail('PHOTO_UNSUPPORTED', 'Only JPG, PNG and WebP are supported');
    }
    // EXIF orientations 5-8 mean the picture is stored rotated by 90 degrees.
    const swap = (meta.orientation ?? 1) >= 5;
    const photoWidth = swap ? meta.height : meta.width;
    const photoHeight = swap ? meta.width : meta.height;

    const { crop } = data;
    if (crop.w <= 0 || crop.h <= 0 || crop.x + crop.w > 1.001 || crop.y + crop.h > 1.001) {
      throw fail('INVALID_CROP', 'The crop area is outside the photo');
    }
    const px = cropPixels({
      photoWidth,
      photoHeight,
      cropX: crop.x,
      cropY: crop.y,
      cropW: crop.w,
      cropH: crop.h,
    });
    const targetRatio = data.orientation === 'PORTRAIT' ? 3 / 4 : 4 / 3;
    if (Math.abs(px.width / px.height / targetRatio - 1) > 0.03) {
      throw fail('INVALID_CROP', 'The crop area does not match 30x40 cm');
    }
    const lowResolution =
      Math.min(px.width, px.height) < config.recommendedShortSide ||
      Math.max(px.width, px.height) < config.recommendedLongSide;

    const fileId = randomUUID();
    const photoKey = `${fileId}.${EXT[meta.format]}`;
    const previewKey = `${fileId}.jpg`;

    await sharp(file.path)
      .rotate()
      .extract(px)
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toFile(this.storage.previewPath(previewKey));
    await this.storage.adoptOriginal(file.path, photoKey);

    const pricing = await this.settings.getPricing();
    const shippingCents = pickup ? 0 : this.settings.shippingFor(pricing, data.country);
    const priceCents = data.led ? pricing.ledPrintCents : pricing.printCents;

    let created: Order;
    try {
      const order = await this.prisma.order.create({
        data: {
          userId: user?.id,
          customerName: data.customerName,
          email: data.email.toLowerCase(),
          phone: data.phone,
          locale: data.locale,
          orientation: data.orientation,
          led: data.led,
          cropX: crop.x,
          cropY: crop.y,
          cropW: crop.w,
          cropH: crop.h,
          photoKey,
          photoOriginalName: file.originalname.slice(0, 200),
          photoMime: mime,
          photoBytes: file.size,
          photoWidth,
          photoHeight,
          lowResolution,
          previewKey,
          country: data.country,
          deliveryMethod: pickup ? 'PICKUP' : locker ? 'OMNIVA_LOCKER' : 'ADDRESS',
          lockerName: locker ? data.lockerName : null,
          city: locker || pickup ? null : data.city,
          street: locker || pickup ? null : data.street,
          postcode: locker || pickup ? null : data.postcode,
          priceCents,
          shippingCents,
          totalCents: priceCents + shippingCents,
        },
      });
      created = order;
    } catch (err) {
      await this.storage.remove(this.storage.originalPath(photoKey));
      await this.storage.remove(this.storage.previewPath(previewKey));
      throw err;
    }

    this.log.log(
      `Order ${orderCode(created.number)} created: ${created.deliveryMethod} ${created.country}, ${created.locale}, ${created.led ? 'LED, ' : ''}${photoWidth}x${photoHeight} ${meta.format}, ${(file.size / 1024 / 1024).toFixed(1)} MB, total ${(created.totalCents / 100).toFixed(2)} EUR`,
    );

    // The order is safe in the database. A payment hiccup must not lose it:
    // the customer can pay later from the confirmation or "My orders".
    let checkoutUrl: string | null = null;
    if (this.stripe) {
      try {
        checkoutUrl = await this.startCheckout(created);
      } catch (err) {
        this.log.error(`Checkout failed for ${orderCode(created.number)}: ${err}`);
      }
    }
    return { ...this.toCustomerDto(created), checkoutUrl };
  }

  private async startCheckout(order: Order) {
    if (!this.stripe) {
      throw new ServiceUnavailableException({
        code: 'PAYMENTS_OFF',
        message: 'Online payment is not available',
      });
    }
    const text = PAY_TEXT[order.locale] ?? PAY_TEXT.en;
    const back = `${config.siteUrl}/${order.locale in PAY_TEXT ? order.locale : 'lv'}`;
    const item = (name: string, amount: number) => ({
      quantity: 1,
      price_data: { currency: 'eur', unit_amount: amount, product_data: { name } },
    });
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      locale: (order.locale in PAY_TEXT ? order.locale : 'auto') as 'lv' | 'ru' | 'en' | 'auto',
      customer_email: order.email,
      client_reference_id: order.id,
      metadata: { orderId: order.id, orderCode: orderCode(order.number) },
      payment_intent_data: {
        description: `${orderCode(order.number)} · ${order.led ? text.led : text.print}`,
        metadata: { orderId: order.id, orderCode: orderCode(order.number) },
      },
      line_items: [
        item(`${order.led ? text.led : text.print} (${orderCode(order.number)})`, order.priceCents),
        ...(order.shippingCents > 0 ? [item(text.shipping, order.shippingCents)] : []),
      ],
      success_url: `${back}?paid=${order.id}#order`,
      cancel_url: `${back}?unpaid=${order.id}#order`,
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    await this.prisma.order.update({
      where: { id: order.id },
      data: { stripeSessionId: session.id },
    });
    this.log.log(`Order ${orderCode(order.number)} payment page opened`);
    return session.url;
  }

  /** A fresh payment link for an order that is still unpaid. */
  async checkoutFor(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException();
    if (order.paymentStatus !== 'UNPAID' || order.status === 'CANCELLED') {
      throw fail('NOT_PAYABLE', 'This order cannot be paid');
    }
    return { url: await this.startCheckout(order) };
  }

  /**
   * Order as the customer sees it, by its unguessable id. Asks Stripe about the
   * last payment session first, so the page is right even if the webhook is late.
   */
  async paymentState(id: string) {
    let order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException();
    if (this.stripe && order.paymentStatus === 'UNPAID' && order.stripeSessionId) {
      try {
        const session = await this.stripe.checkout.sessions.retrieve(order.stripeSessionId);
        if (await this.settle(session)) {
          order = (await this.prisma.order.findUnique({ where: { id } })) ?? order;
        }
      } catch (err) {
        this.log.warn(`Could not read Stripe session for ${orderCode(order.number)}: ${err}`);
      }
    }
    return this.toCustomerDto(order);
  }

  /** Marks the order paid when its checkout session has been paid. */
  private async settle(session: Stripe.Checkout.Session) {
    const orderId = session.metadata?.orderId ?? session.client_reference_id;
    if (!orderId || session.payment_status !== 'paid') return false;
    const { count } = await this.prisma.order.updateMany({
      where: { id: orderId, paymentStatus: 'UNPAID' },
      data: { paymentStatus: 'PAID', paidAt: new Date(), stripeSessionId: session.id },
    });
    if (count) {
      this.log.log(`Order ${session.metadata?.orderCode ?? orderId} paid`);
      const order = await this.prisma.order.findUnique({ where: { id: orderId } });
      // Not awaited: Stripe and the customer should not wait for the mail server.
      if (order) void this.sendPaid(order);
    }
    return count > 0;
  }

  /** The "paid" letters with the invoice attached; never throws. */
  private async sendPaid(order: Order) {
    let invoice;
    try {
      invoice = await this.invoices.forOrder(order);
    } catch (err) {
      this.log.warn(`Invoice for ${orderCode(order.number)} failed: ${err}`);
    }
    await this.mail.orderPaid(
      order,
      invoice,
      await this.shopRecipients(),
      await this.pickupAddress(order),
    );
  }

  /** The "shipped" letter, or "ready for pickup"; never throws. */
  private async sendShipped(order: Order) {
    await this.mail.orderShipped(order, await this.pickupAddress(order));
  }

  private async pickupAddress(order: Order) {
    if (order.deliveryMethod !== 'PICKUP') return '';
    return this.settings.getPickupAddress().catch(() => '');
  }

  /** The fixed addresses plus the admins who ticked order letters in the admin panel. */
  private async shopRecipients() {
    try {
      const ticked = await this.settings.getOrderNotify();
      if (!ticked.length) return config.notifyEmails;
      const admins = await this.prisma.admin.findMany({ where: { email: { in: ticked } } });
      const added = new Set(admins.map((a) => a.email));
      const extra = ticked.filter(
        (e) => !isNotifyEmail(e) && (isAdminEmail(e) || added.has(e)),
      );
      return [...config.notifyEmails, ...extra];
    } catch (err) {
      this.log.warn(`Order letter recipients not read: ${err}`);
      return config.notifyEmails;
    }
  }

  /** The invoice PDF of a paid order. Like the order itself, it is reached by its id. */
  async invoice(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.paymentStatus === 'UNPAID') throw new NotFoundException();
    return this.invoices.forOrder(order);
  }

  async stripeWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!this.stripe || !config.stripeWebhookSecret) throw new NotFoundException();
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody ?? '',
        signature ?? '',
        config.stripeWebhookSecret,
      );
    } catch {
      throw new BadRequestException('Bad signature');
    }
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      await this.settle(event.data.object);
    }
    return { received: true };
  }

  async listForUser(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return orders.map((o) => this.toCustomerDto(o));
  }

  async adminList(query: { status?: string; q?: string; page?: string }) {
    const pageSize = 25;
    const page = Math.max(1, Number(query.page) || 1);
    const where: Prisma.OrderWhereInput = {};
    if (query.status && query.status in OrderStatus) {
      where.status = query.status as OrderStatus;
    }
    const q = query.q?.trim();
    if (q) {
      const number = /^(?:ma-?)?(\d+)$/i.exec(q);
      where.OR = [
        { customerName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
        ...(number && Number(number[1]) > 1000 && Number(number[1]) < 2_000_000_000
          ? [{ number: Number(number[1]) - 1000 }]
          : []),
      ];
    }
    const [items, total, grouped] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({ by: ['status'], _count: true }),
    ]);
    const counts = Object.fromEntries(
      Object.keys(OrderStatus).map((s) => [s, 0]),
    ) as Record<OrderStatus, number>;
    for (const g of grouped) counts[g.status] = g._count;
    return {
      items: items.map((o) => this.toAdminDto(o)),
      total,
      page,
      pageSize,
      counts,
    };
  }

  async adminGet(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { user: { select: { email: true, name: true } } },
    });
    if (!order) throw new NotFoundException();
    return { ...this.toAdminDto(order), account: order.user };
  }

  async adminUpdate(id: string, body: unknown) {
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid update');
    const exists = await this.prisma.order.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException();
    const data: Prisma.OrderUpdateInput = { ...parsed.data };
    if (parsed.data.paymentStatus === 'PAID' && !exists.paidAt) {
      data.paidAt = new Date();
    }
    const updated = await this.prisma.order.update({ where: { id }, data });
    if (updated.status !== exists.status || updated.paymentStatus !== exists.paymentStatus) {
      this.log.log(
        `Order ${orderCode(updated.number)} changed in admin: ${exists.status}/${exists.paymentStatus} -> ${updated.status}/${updated.paymentStatus}`,
      );
    }
    if (updated.status === 'SHIPPED' && exists.status !== 'SHIPPED') {
      void this.sendShipped(updated);
    }
    if (updated.paymentStatus === 'PAID' && exists.paymentStatus === 'UNPAID') {
      void this.sendPaid(updated);
    }
    return this.adminGet(id);
  }

  private toCustomerDto(o: Order) {
    return {
      id: o.id,
      code: orderCode(o.number),
      status: o.status,
      paymentStatus: o.paymentStatus,
      invoiceUrl:
        o.paymentStatus === 'UNPAID' ? null : `${config.publicApiUrl}/api/orders/${o.id}/invoice`,
      orientation: o.orientation,
      led: o.led,
      country: o.country,
      deliveryMethod: o.deliveryMethod,
      lockerName: o.lockerName,
      priceCents: o.priceCents,
      shippingCents: o.shippingCents,
      totalCents: o.totalCents,
      trackingNumber: o.trackingNumber,
      createdAt: o.createdAt,
      previewUrl: this.storage.signedUrl(o.id, 'preview'),
    };
  }

  private toAdminDto(o: Order) {
    const { photoKey: _p, previewKey: _v, number, ...rest } = o;
    return {
      ...rest,
      code: orderCode(number),
      invoiceCode: o.invoiceNo ? invoiceCode(o.invoiceNo) : null,
      invoiceUrl:
        o.paymentStatus === 'UNPAID' ? null : `${config.publicApiUrl}/api/orders/${o.id}/invoice`,
      cropPixels: cropPixels(o),
      previewUrl: this.storage.signedUrl(o.id, 'preview'),
      originalUrl: this.storage.signedUrl(o.id, 'original'),
      printUrl: this.storage.signedUrl(o.id, 'print'),
    };
  }
}
