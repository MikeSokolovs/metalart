import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { Injectable, Logger } from '@nestjs/common';
import type { Order } from '@prisma/client';
import { config } from '../config';
import { maskLog } from '../logs/log.util';
import { orderCode, picturesOf } from '../orders/order.util';

type Lang = 'lv' | 'ru' | 'en';

const money = (cents: number) =>
  `${(cents / 100).toFixed(2).replace(/\.00$/, '')} €`;

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

const TEXT: Record<
  Lang,
  {
    paidSubject: (code: string) => string;
    paidLead: string;
    paidNext: string;
    paidNextPickup: string;
    shippedSubject: (code: string) => string;
    shippedLead: string;
    readySubject: (code: string) => string;
    readyLead: string;
    pickup: string;
    pickupLater: string;
    tracking: string;
    order: string;
    product: string;
    productLed: string;
    delivery: string;
    address: string;
    invoiceAttached: string;
    total: string;
    myOrders: string;
    footer: string;
  }
> = {
  lv: {
    paidSubject: (c) => `Pasūtījums ${c} apmaksāts`,
    paidLead: 'Maksājums saņemts. Paldies.',
    paidNext: 'Foto tiks pārbaudīts. Pēc tam sākas izgatavošana. Par nosūtīšanu tiks paziņots e-pastā.',
    shippedSubject: (c) => `Pasūtījums ${c} nosūtīts`,
    shippedLead: 'Pasūtījums ir nosūtīts.',
    paidNextPickup: 'Foto tiks pārbaudīts. Pēc tam sākas izgatavošana. Kad pasūtījums būs gatavs, tiks nosūtīts e-pasts.',
    readySubject: (c) => `Pasūtījums ${c} ir gatavs saņemšanai`,
    readyLead: 'Pasūtījumu var saņemt.',
    pickup: 'Saņemšana uz vietas',
    pickupLater: 'vieta un laiks tiks saskaņoti pa tālruni vai e-pastā',
    tracking: 'Sūtījuma numurs',
    order: 'Pasūtījums',
    product: 'Foto uz metāla 30 × 40 cm',
    productLed: 'Foto uz metāla 30 × 40 cm ar LED apgaismojumu',
    delivery: 'Piegāde',
    address: 'Piegādes vieta',
    invoiceAttached: 'Rēķins ir pielikumā.',
    total: 'Kopā',
    myOrders: 'Mani pasūtījumi',
    footer: 'Vēstule nosūtīta automātiski. Neatbildiet uz to. Jautājumiem izmantojiet saziņas formu:',
  },
  ru: {
    paidSubject: (c) => `Заказ ${c} оплачен`,
    paidLead: 'Оплата получена. Спасибо.',
    paidNext: 'Фото будет проверено. Затем начнётся изготовление. Об отправке придёт письмо.',
    shippedSubject: (c) => `Заказ ${c} отправлен`,
    shippedLead: 'Заказ отправлен.',
    paidNextPickup: 'Фото будет проверено. Затем начнётся изготовление. О готовности придёт письмо.',
    readySubject: (c) => `Заказ ${c} готов к выдаче`,
    readyLead: 'Заказ можно забрать.',
    pickup: 'Самовывоз',
    pickupLater: 'место и время согласуем по телефону или email',
    tracking: 'Номер отправления',
    order: 'Заказ',
    product: 'Фото на металле 30 × 40 см',
    productLed: 'Фото на металле 30 × 40 см с LED-подсветкой',
    delivery: 'Доставка',
    address: 'Куда',
    invoiceAttached: 'Счёт во вложении.',
    total: 'Итого',
    myOrders: 'Мои заказы',
    footer: 'Письмо отправлено автоматически. Не отвечайте на него. Для вопросов используйте форму связи:',
  },
  en: {
    paidSubject: (c) => `Order ${c} paid`,
    paidLead: 'Payment received. Thank you.',
    paidNext: 'The photo will be checked. Then production starts. A shipping notice follows by email.',
    shippedSubject: (c) => `Order ${c} shipped`,
    shippedLead: 'The order has been shipped.',
    paidNextPickup: 'The photo will be checked. Then production starts. An email follows when the order is ready.',
    readySubject: (c) => `Order ${c} is ready for pickup`,
    readyLead: 'The order can be collected.',
    pickup: 'Pickup',
    pickupLater: 'place and time will be agreed by phone or email',
    tracking: 'Tracking number',
    order: 'Order',
    product: 'Photo on metal 30 × 40 cm',
    productLed: 'Photo on metal 30 × 40 cm with LED backlight',
    delivery: 'Delivery',
    address: 'Deliver to',
    invoiceAttached: 'The invoice is attached.',
    total: 'Total',
    myOrders: 'My orders',
    footer: 'This email was sent automatically. Do not reply to it. For questions, use the contact form:',
  },
};

const langOf = (o: Order): Lang => (o.locale in TEXT ? (o.locale as Lang) : 'lv');

const destination = (o: Order, t: (typeof TEXT)[Lang], pickupAddress: string) =>
  o.deliveryMethod === 'PICKUP'
    ? `${t.pickup}: ${pickupAddress || t.pickupLater}`
    : o.lockerName ?? [o.street, o.city, o.postcode, o.country].filter(Boolean).join(', ');

/** Public page that follows a parcel by its number. */
const trackingUrl = (n: string) => `https://parcelsapp.com/en/tracking/${encodeURIComponent(n)}`;

/** One plain layout for every letter: rows of label/value and an optional button. */
function layout(opts: {
  title: string;
  lines: string[];
  /** Label, value and an optional link for the value. */
  rows: [string, string, string?][];
  button?: { label: string; url: string };
  footer?: string;
}) {
  // Label above value: two columns do not fit on a phone and long values
  // (addresses, e-mails) got squeezed into a few letters per line.
  const rows = opts.rows
    .map(
      ([k, v, url]) =>
        `<tr><td style="padding:10px 0;border-top:1px solid #eee9df"><div style="font-size:13px;line-height:1.3;color:#7a7468">${esc(k)}</div><div style="padding-top:3px;font-size:16px;line-height:1.4;color:#17140f;word-break:break-word">${url ? `<a href="${esc(url)}" target="_blank" style="color:#17140f;text-decoration:underline">${esc(v)}</a>` : esc(v)}</div></td></tr>`,
    )
    .join('');
  const pad = 'padding-left:24px;padding-right:24px';
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;padding:0;background:#f6f3ec;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3ec"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="${pad};padding-top:24px;font-size:20px;font-weight:600;color:#17140f">Metāla<span style="color:#e2562f">Bilde</span></td></tr>
<tr><td style="${pad};padding-top:14px;font-size:22px;line-height:1.25;font-weight:600;color:#17140f">${esc(opts.title)}</td></tr>
<tr><td style="${pad};padding-top:10px;font-size:16px;line-height:1.5;color:#3d382f">${opts.lines.map(esc).join('<br>')}</td></tr>
<tr><td style="${pad};padding-top:18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
${opts.button ? `<tr><td style="${pad};padding-top:20px"><a href="${esc(opts.button.url)}" style="display:block;background:#17140f;color:#ffffff;text-decoration:none;text-align:center;padding:15px 22px;border-radius:999px;font-size:16px;font-weight:600">${esc(opts.button.label)}</a></td></tr>` : ''}
<tr><td style="${pad};padding-top:20px;padding-bottom:24px;font-size:13px;line-height:1.5;color:#7a7468">${esc(opts.footer ?? '')}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    opts.title,
    '',
    ...opts.lines,
    '',
    ...opts.rows.map(([k, v, url]) => `${k}: ${v}${url ? ` ${url}` : ''}`),
    ...(opts.button ? ['', `${opts.button.label}: ${opts.button.url}`] : []),
    ...(opts.footer ? ['', opts.footer] : []),
  ].join('\n');
  return { html, text };
}

/**
 * Order letters through Amazon SES. Mail is never allowed to break an order:
 * every failure is logged and swallowed. Off until SES_ACCESS_KEY_ID is set.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger('Mail');
  private readonly ses = config.sesAccessKeyId
    ? new SESv2Client({
        region: config.sesRegion,
        credentials: {
          accessKeyId: config.sesAccessKeyId,
          secretAccessKey: config.sesSecretAccessKey,
        },
      })
    : null;

  get enabled() {
    return this.ses !== null && config.notifyEmails.length > 0;
  }

  private async send(
    to: string[],
    subject: string,
    body: { html: string; text: string },
    replyTo?: string,
    attachment?: { filename: string; pdf: Buffer },
  ) {
    if (!this.ses || to.length === 0) return false;
    // The subject of a contact letter holds the visitor's name.
    const what = maskLog(`"${subject.replace(/^(Вопрос с сайта).*/, '$1')}" to ${to.join(', ')}`);
    try {
      await this.ses.send(
        new SendEmailCommand({
          FromEmailAddress: config.mailFrom,
          ReplyToAddresses: replyTo ? [replyTo] : undefined,
          Destination: { ToAddresses: to },
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: 'UTF-8' },
              Body: {
                Html: { Data: body.html, Charset: 'UTF-8' },
                Text: { Data: body.text, Charset: 'UTF-8' },
              },
              Attachments: attachment
                ? [
                    {
                      FileName: attachment.filename,
                      RawContent: attachment.pdf,
                      ContentType: 'application/pdf',
                      ContentDisposition: 'ATTACHMENT',
                      ContentTransferEncoding: 'BASE64',
                    },
                  ]
                : undefined,
            },
          },
        }),
      );
      this.log.log(`Sent ${what}${attachment ? ` with ${attachment.filename}` : ''}`);
      return true;
    } catch (err) {
      this.log.warn(`Not sent ${what}: ${maskLog((err as Error).message)}`);
      return false;
    }
  }

  private footer(o: Order) {
    return `${TEXT[langOf(o)].footer} ${config.siteUrl}/${langOf(o)}#contact`;
  }

  /** Tells a newly added admin where to sign in. */
  adminInvited(email: string, addedBy: string) {
    return this.send(
      [email],
      'Доступ в админку MetālaBilde',
      layout({
        title: 'Вам выдан доступ в админку',
        lines: [
          `Администратор ${addedBy} добавил вас в список администраторов MetālaBilde.`,
          'Для входа откройте админку и войдите через Google под этим адресом.',
        ],
        rows: [['Аккаунт Google', email]],
        button: config.adminUrl ? { label: 'Открыть админку', url: config.adminUrl } : undefined,
        footer: 'Письмо отправлено автоматически. Не отвечайте на него.',
      }),
    );
  }

  /** A question from the site's contact form. Replying answers the visitor. */
  contact(m: { name: string; email: string; message: string; locale: string }) {
    return this.send(
      config.notifyEmails,
      `Вопрос с сайта: ${m.name}`,
      layout({
        title: 'Вопрос с сайта',
        lines: m.message.split(/\r?\n/),
        rows: [
          ['Имя', m.name],
          ['Email', m.email],
          ['Язык сайта', m.locale],
        ],
        footer: 'Ответ на это письмо уйдёт отправителю вопроса.',
      }),
      m.email,
    );
  }

  private rows(o: Order, t: (typeof TEXT)[Lang], pickupAddress: string): [string, string][] {
    return [
      [t.order, orderCode(o.number)],
      ...picturesOf(o).map((p): [string, string] => [
        p.led ? t.productLed : t.product,
        money(p.priceCents),
      ]),
      [t.delivery, money(o.shippingCents)],
      [t.address, destination(o, t, pickupAddress)],
      [t.total, money(o.totalCents)],
    ];
  }

  /** To the customer and to the shop, once the payment has arrived. */
  async orderPaid(
    o: Order,
    invoice?: { filename: string; pdf: Buffer },
    shop: string[] = config.notifyEmails,
    pickupAddress = '',
  ) {
    const t = TEXT[langOf(o)];
    const code = orderCode(o.number);
    await Promise.all([
      this.send(
        [o.email],
        t.paidSubject(code),
        layout({
          title: t.paidSubject(code),
          lines: [
            t.paidLead,
            o.deliveryMethod === 'PICKUP' ? t.paidNextPickup : t.paidNext,
            ...(invoice ? [t.invoiceAttached] : []),
          ],
          rows: this.rows(o, t, pickupAddress),
          button: { label: t.myOrders, url: `${config.siteUrl}/${langOf(o)}/orders` },
          footer: this.footer(o),
        }),
        undefined,
        invoice,
      ),
      this.send(
        shop,
        `Новый оплаченный заказ ${code} · ${money(o.totalCents)}`,
        layout({
          title: `Новый оплаченный заказ ${code}`,
          lines: ['Оплата получена. Заказ ждёт изготовления.'],
          rows: [
            ...this.rows(o, TEXT.ru, pickupAddress),
            ['Клиент', o.customerName],
            ['Телефон', o.phone],
            ['Email', o.email],
            [
              'Формат',
              picturesOf(o)
                .map((p) => (p.orientation === 'PORTRAIT' ? 'Вертикальный' : 'Горизонтальный'))
                .join(', '),
            ],
          ],
          button: config.adminUrl
            ? { label: 'Открыть заказ', url: `${config.adminUrl}/orders/${o.id}` }
            : undefined,
        }),
        undefined,
        invoice,
      ),
    ]);
  }

  /** Shipped, or ready to be collected when the customer chose pickup. */
  async orderShipped(o: Order, pickupAddress = '') {
    const t = TEXT[langOf(o)];
    const code = orderCode(o.number);
    const pickup = o.deliveryMethod === 'PICKUP';
    const subject = pickup ? t.readySubject(code) : t.shippedSubject(code);
    await this.send(
      [o.email],
      subject,
      layout({
        title: subject,
        lines: [pickup ? t.readyLead : t.shippedLead],
        rows: [
          [t.order, code],
          [t.address, destination(o, t, pickupAddress)],
          ...(o.trackingNumber
            ? ([[t.tracking, o.trackingNumber, trackingUrl(o.trackingNumber)]] as [string, string, string][])
            : []),
        ],
        button: { label: t.myOrders, url: `${config.siteUrl}/${langOf(o)}/orders` },
        footer: this.footer(o),
      }),
    );
  }
}
