import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Order, OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import type { SessionUser } from '../auth/auth.service';
import { config } from '../config';
import { StorageService } from '../files/storage.service';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly settings: SettingsService,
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

    const locker = isLockerCountry(data.country);
    if (locker && !data.lockerName) {
      throw fail('LOCKER_REQUIRED', 'Choose an Omniva parcel locker');
    }
    if (!locker && (!data.city || !data.street || !data.postcode)) {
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
    const shippingCents = this.settings.shippingFor(pricing, data.country);
    const priceCents = data.led ? pricing.ledPrintCents : pricing.printCents;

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
          deliveryMethod: locker ? 'OMNIVA_LOCKER' : 'ADDRESS',
          lockerName: locker ? data.lockerName : null,
          city: locker ? null : data.city,
          street: locker ? null : data.street,
          postcode: locker ? null : data.postcode,
          priceCents,
          shippingCents,
          totalCents: priceCents + shippingCents,
        },
      });
      return this.toCustomerDto(order);
    } catch (err) {
      await this.storage.remove(this.storage.originalPath(photoKey));
      await this.storage.remove(this.storage.previewPath(previewKey));
      throw err;
    }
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
    await this.prisma.order.update({ where: { id }, data });
    return this.adminGet(id);
  }

  private toCustomerDto(o: Order) {
    return {
      id: o.id,
      code: orderCode(o.number),
      status: o.status,
      paymentStatus: o.paymentStatus,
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
      cropPixels: cropPixels(o),
      previewUrl: this.storage.signedUrl(o.id, 'preview'),
      originalUrl: this.storage.signedUrl(o.id, 'original'),
      printUrl: this.storage.signedUrl(o.id, 'print'),
    };
  }
}
