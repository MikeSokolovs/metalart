import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { Injectable, Logger } from '@nestjs/common';
import type { Order } from '@prisma/client';
import { config } from '../config';
import { orderCode } from '../orders/order.util';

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
    shippedSubject: (code: string) => string;
    shippedLead: string;
    tracking: string;
    order: string;
    product: string;
    productLed: string;
    delivery: string;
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
    tracking: 'Sūtījuma numurs',
    order: 'Pasūtījums',
    product: 'Foto uz metāla 30 × 40 cm',
    productLed: 'Foto uz metāla 30 × 40 cm ar LED apgaismojumu',
    delivery: 'Piegāde',
    total: 'Kopā',
    myOrders: 'Mani pasūtījumi',
    footer: 'Jautājumu gadījumā atbildiet uz šo e-pastu.',
  },
  ru: {
    paidSubject: (c) => `Заказ ${c} оплачен`,
    paidLead: 'Оплата получена. Спасибо.',
    paidNext: 'Фото будет проверено. Затем начнётся изготовление. Об отправке придёт письмо.',
    shippedSubject: (c) => `Заказ ${c} отправлен`,
    shippedLead: 'Заказ отправлен.',
    tracking: 'Номер отправления',
    order: 'Заказ',
    product: 'Фото на металле 30 × 40 см',
    productLed: 'Фото на металле 30 × 40 см с LED-подсветкой',
    delivery: 'Доставка',
    total: 'Итого',
    myOrders: 'Мои заказы',
    footer: 'При вопросах ответьте на это письмо.',
  },
  en: {
    paidSubject: (c) => `Order ${c} paid`,
    paidLead: 'Payment received. Thank you.',
    paidNext: 'The photo will be checked. Then production starts. A shipping notice follows by email.',
    shippedSubject: (c) => `Order ${c} shipped`,
    shippedLead: 'The order has been shipped.',
    tracking: 'Tracking number',
    order: 'Order',
    product: 'Photo on metal 30 × 40 cm',
    productLed: 'Photo on metal 30 × 40 cm with LED backlight',
    delivery: 'Delivery',
    total: 'Total',
    myOrders: 'My orders',
    footer: 'For questions, reply to this email.',
  },
};

const langOf = (o: Order): Lang => (o.locale in TEXT ? (o.locale as Lang) : 'lv');

const destination = (o: Order) =>
  o.lockerName ?? [o.street, o.city, o.postcode, o.country].filter(Boolean).join(', ');

/** One plain layout for every letter: rows of label/value and an optional button. */
function layout(opts: {
  title: string;
  lines: string[];
  rows: [string, string][];
  button?: { label: string; url: string };
  footer?: string;
}) {
  const rows = opts.rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#7a7468;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#17140f">${esc(v)}</td></tr>`,
    )
    .join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3ec;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 8px;font-size:20px;font-weight:600;color:#17140f">Metāla<span style="color:#e2562f">Bilde</span></td></tr>
<tr><td style="padding:8px 32px 0;font-size:22px;font-weight:600;color:#17140f">${esc(opts.title)}</td></tr>
<tr><td style="padding:12px 32px 0;font-size:15px;line-height:1.55;color:#3d382f">${opts.lines.map(esc).join('<br>')}</td></tr>
<tr><td style="padding:20px 32px 0"><table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.4">${rows}</table></td></tr>
${opts.button ? `<tr><td style="padding:24px 32px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#17140f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px">${esc(opts.button.label)}</a></td></tr>` : ''}
<tr><td style="padding:24px 32px 28px;font-size:13px;color:#7a7468">${esc(opts.footer ?? '')}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    opts.title,
    '',
    ...opts.lines,
    '',
    ...opts.rows.map(([k, v]) => `${k}: ${v}`),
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

  private async send(to: string[], subject: string, body: { html: string; text: string }) {
    if (!this.ses || to.length === 0) return;
    try {
      await this.ses.send(
        new SendEmailCommand({
          FromEmailAddress: config.mailFrom,
          ReplyToAddresses: config.mailReplyTo ? [config.mailReplyTo] : undefined,
          Destination: { ToAddresses: to },
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: 'UTF-8' },
              Body: {
                Html: { Data: body.html, Charset: 'UTF-8' },
                Text: { Data: body.text, Charset: 'UTF-8' },
              },
            },
          },
        }),
      );
    } catch (err) {
      this.log.warn(`"${subject}" not sent: ${(err as Error).message}`);
    }
  }

  private rows(o: Order, t: (typeof TEXT)[Lang]): [string, string][] {
    return [
      [t.order, orderCode(o.number)],
      [o.led ? t.productLed : t.product, money(o.priceCents)],
      [t.delivery, `${money(o.shippingCents)} · ${destination(o)}`],
      [t.total, money(o.totalCents)],
    ];
  }

  /** To the customer and to the shop, once the payment has arrived. */
  async orderPaid(o: Order) {
    const t = TEXT[langOf(o)];
    const code = orderCode(o.number);
    await Promise.all([
      this.send(
        [o.email],
        t.paidSubject(code),
        layout({
          title: t.paidSubject(code),
          lines: [t.paidLead, t.paidNext],
          rows: this.rows(o, t),
          button: { label: t.myOrders, url: `${config.siteUrl}/${langOf(o)}/orders` },
          footer: config.mailReplyTo ? t.footer : undefined,
        }),
      ),
      this.send(
        config.notifyEmails,
        `Новый оплаченный заказ ${code} · ${money(o.totalCents)}`,
        layout({
          title: `Новый оплаченный заказ ${code}`,
          lines: ['Оплата получена. Заказ ждёт изготовления.'],
          rows: [
            ...this.rows(o, TEXT.ru),
            ['Клиент', `${o.customerName}, ${o.phone}, ${o.email}`],
            ['Формат', o.orientation === 'PORTRAIT' ? 'Вертикальный' : 'Горизонтальный'],
          ],
          button: config.adminUrl
            ? { label: 'Открыть заказ', url: `${config.adminUrl}/orders/${o.id}` }
            : undefined,
        }),
      ),
    ]);
  }

  async orderShipped(o: Order) {
    const t = TEXT[langOf(o)];
    const code = orderCode(o.number);
    await this.send(
      [o.email],
      t.shippedSubject(code),
      layout({
        title: t.shippedSubject(code),
        lines: [t.shippedLead],
        rows: [
          [t.order, code],
          [t.delivery, destination(o)],
          ...(o.trackingNumber ? ([[t.tracking, o.trackingNumber]] as [string, string][]) : []),
        ],
        button: { label: t.myOrders, url: `${config.siteUrl}/${langOf(o)}/orders` },
        footer: config.mailReplyTo ? t.footer : undefined,
      }),
    );
  }
}
