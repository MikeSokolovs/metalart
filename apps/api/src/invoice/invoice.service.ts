import { Injectable } from '@nestjs/common';
import type { Order } from '@prisma/client';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { orderCode } from '../orders/order.util';
import { PrismaService } from '../prisma.service';
import { Seller, SettingsService } from '../settings/settings.service';

// Fonts with Latvian diacritics and Cyrillic; the built-in PDF fonts have neither.
// Resolved at run time from node_modules: the bundler would turn a plain
// require.resolve into a module id.
const fromCwd = createRequire(join(process.cwd(), 'index.js'));
const FONT = fromCwd.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const FONT_BOLD = fromCwd.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');

const VAT_RATE = 21;

export const invoiceCode = (no: number) => `MB-${String(no).padStart(5, '0')}`;

const money = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;

const date = (d: Date) =>
  new Intl.DateTimeFormat('lv-LV', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Riga',
  }).format(d);

/** Translations printed next to the Latvian text, which always stays: the seller's books need it. */
const TEXT: Record<string, Record<string, string>> = {
  ru: {
    'Rēķins Nr.': 'Счёт №',
    Datums: 'Дата',
    Pasūtījums: 'Заказ',
    Pārdevējs: 'Продавец',
    Pircējs: 'Покупатель',
    'Reģ. Nr.': 'Рег. №',
    'PVN Nr.': 'НДС №',
    'Nav PVN maksātājs': 'Не плательщик НДС',
    Konts: 'Счёт',
    Piegāde: 'Доставка',
    'Saņemšana uz vietas': 'Самовывоз',
    Nosaukums: 'Наименование',
    'Daudz.': 'Кол-во',
    Cena: 'Цена',
    Summa: 'Сумма',
    'Foto uz metāla 30 × 40 cm': 'Фото на металле 30 × 40 см',
    'Foto uz metāla 30 × 40 cm ar LED apgaismojumu': 'Фото на металле 30 × 40 см с LED-подсветкой',
    'Piegāde: Omniva pakomāts': 'Доставка: пакомат Omniva',
    'Piegāde: kurjers': 'Доставка: курьер',
    'Summa bez PVN': 'Сумма без НДС',
    PVN: 'НДС',
    'Kopā apmaksai': 'Итого к оплате',
    Apmaksāts: 'Оплачено',
    'Apmaksāts ar maksājumu karti': 'Оплачено картой',
    'Rēķins sagatavots elektroniski un ir derīgs bez paraksta.':
      'Счёт подготовлен в электронном виде и действителен без подписи.',
  },
  en: {
    'Rēķins Nr.': 'Invoice No.',
    Datums: 'Date',
    Pasūtījums: 'Order',
    Pārdevējs: 'Seller',
    Pircējs: 'Buyer',
    'Reģ. Nr.': 'Reg. No.',
    'PVN Nr.': 'VAT No.',
    'Nav PVN maksātājs': 'Not VAT registered',
    Konts: 'Account',
    Piegāde: 'Delivery',
    'Saņemšana uz vietas': 'Pickup',
    Nosaukums: 'Description',
    'Daudz.': 'Qty',
    Cena: 'Price',
    Summa: 'Amount',
    'Foto uz metāla 30 × 40 cm': 'Photo on metal 30 × 40 cm',
    'Foto uz metāla 30 × 40 cm ar LED apgaismojumu': 'Photo on metal 30 × 40 cm with LED backlight',
    'Piegāde: Omniva pakomāts': 'Delivery: Omniva parcel locker',
    'Piegāde: kurjers': 'Delivery: courier',
    'Summa bez PVN': 'Amount excl. VAT',
    PVN: 'VAT',
    'Kopā apmaksai': 'Total due',
    Apmaksāts: 'Paid',
    'Apmaksāts ar maksājumu karti': 'Paid by card',
    'Rēķins sagatavots elektroniski un ir derīgs bez paraksta.':
      'This invoice was prepared electronically and is valid without a signature.',
  },
};

const COUNTRY: Record<string, string> = { LV: 'Latvija', LT: 'Lietuva', EE: 'Igaunija' };

export interface Invoice {
  filename: string;
  pdf: Buffer;
}

/** The invoice (rēķins) for a paid order, as a PDF: in Latvian, plus the language the customer ordered in. */
@Injectable()
export class InvoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Gives a paid order its invoice number once; later calls keep it. */
  async number(order: Order): Promise<number> {
    if (order.invoiceNo) return order.invoiceNo;
    await this.prisma.$executeRaw`
      UPDATE "Order" SET "invoiceNo" = nextval('invoice_no_seq')
      WHERE "id" = ${order.id} AND "invoiceNo" IS NULL`;
    const row = await this.prisma.order.findUnique({
      where: { id: order.id },
      select: { invoiceNo: true },
    });
    if (!row?.invoiceNo) throw new Error('Invoice number was not assigned');
    return row.invoiceNo;
  }

  async forOrder(order: Order): Promise<Invoice> {
    const no = await this.number(order);
    const seller = await this.settings.getSeller();
    const pdf = await render(order, no, seller);
    return { filename: `rekins-${invoiceCode(no)}.pdf`, pdf };
  }
}

function render(o: Order, no: number, seller: Seller): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('r', FONT).registerFont('b', FONT_BOLD);
    doc.info.Title = `Rēķins ${invoiceCode(no)}`;

    const other = (lv: string) => TEXT[o.locale]?.[lv];
    const both = (lv: string) => (other(lv) ? `${lv} / ${other(lv)}` : lv);

    const left = 50;
    const right = 545;
    const width = right - left;
    const ink = '#17140f';
    const muted = '#6f685d';
    const paidAt = o.paidAt ?? new Date();

    doc.font('b').fontSize(18).fillColor(ink).text('Metāla', left, 50, { continued: true });
    doc.fillColor('#e2562f').text('Bilde');
    doc.font('b').fontSize(20).fillColor(ink).text(`${both('Rēķins Nr.')} ${invoiceCode(no)}`, left, 92);
    doc.font('r').fontSize(10).fillColor(muted);
    doc.text(`${both('Datums')}: ${date(paidAt)}`, left, 122);
    doc.text(`${both('Pasūtījums')}: ${orderCode(o.number)}`, left, 137);

    // Seller and buyer side by side.
    const colW = width / 2 - 12;
    const block = (title: string, lines: string[], x: number, y: number) => {
      doc.font('b').fontSize(9).fillColor(muted).text(title.toUpperCase(), x, y, { width: colW });
      doc.font('r').fontSize(10.5).fillColor(ink);
      let cy = y + 16;
      for (const line of lines.filter(Boolean)) {
        doc.text(line, x, cy, { width: colW });
        cy = doc.y + 3;
      }
      return cy;
    };
    const sellerEnd = block(
      both('Pārdevējs'),
      [
        seller.name,
        seller.regNo && `${both('Reģ. Nr.')} ${seller.regNo}`,
        seller.vatNo ? `${both('PVN Nr.')} ${seller.vatNo}` : both('Nav PVN maksātājs'),
        seller.address,
        seller.iban && `${both('Konts')}: ${seller.iban}`,
      ],
      left,
      175,
    );
    const address =
      o.lockerName ??
      [o.street, o.city, o.postcode, COUNTRY[o.country] ?? o.country].filter(Boolean).join(', ');
    const buyerEnd = block(
      both('Pircējs'),
      [
        o.customerName,
        o.email,
        o.phone,
        o.deliveryMethod === 'PICKUP'
          ? both('Saņemšana uz vietas')
          : `${both('Piegāde')}: ${address}`,
      ],
      left + colW + 24,
      175,
    );

    // Items.
    let y = Math.max(sellerEnd, buyerEnd) + 26;
    const cols = { name: left, qty: 330, price: 385, sum: 465 };
    const numW = right - cols.sum;
    doc.font('b').fontSize(9).fillColor(muted);
    const header = (of: (lv: string) => string) => {
      doc.text(of('Nosaukums').toUpperCase(), cols.name, y);
      doc.text(of('Daudz.').toUpperCase(), cols.qty - 10, y, { width: 55, align: 'right' });
      doc.text(of('Cena').toUpperCase(), cols.price, y, { width: 70, align: 'right' });
      doc.text(of('Summa').toUpperCase(), cols.sum, y, { width: numW, align: 'right' });
    };
    header((lv) => lv);
    if (TEXT[o.locale]) {
      // The columns are too narrow for "one / other", so the translation goes below.
      y += 13;
      doc.font('r').fontSize(8);
      header((lv) => other(lv) ?? lv);
    }
    y += 16;
    doc.moveTo(left, y).lineTo(right, y).strokeColor('#cfc7b6').lineWidth(1).stroke();
    y += 10;

    const items: [string, number][] = [
      [
        o.led
          ? 'Foto uz metāla 30 × 40 cm ar LED apgaismojumu'
          : 'Foto uz metāla 30 × 40 cm',
        o.priceCents,
      ],
      [
        {
          OMNIVA_LOCKER: 'Piegāde: Omniva pakomāts',
          ADDRESS: 'Piegāde: kurjers',
          PICKUP: 'Saņemšana uz vietas',
        }[o.deliveryMethod],
        o.shippingCents,
      ],
    ];
    doc.font('r').fontSize(10.5).fillColor(ink);
    for (const [name, cents] of items) {
      doc.text([name, other(name)].filter(Boolean).join('\n'), cols.name, y, { width: cols.qty - cols.name - 10 });
      const rowEnd = doc.y;
      doc.text('1', cols.qty, y, { width: 45, align: 'right' });
      doc.text(money(cents), cols.price, y, { width: 70, align: 'right' });
      doc.text(money(cents), cols.sum, y, { width: numW, align: 'right' });
      y = rowEnd + 8;
      doc.moveTo(left, y).lineTo(right, y).strokeColor('#e2dccf').lineWidth(0.5).stroke();
      y += 10;
    }

    // Totals.
    const total = (label: string, value: string, bold = false) => {
      doc.font(bold ? 'b' : 'r').fontSize(bold ? 12 : 10.5).fillColor(ink);
      doc.text(label, left, y, { width: cols.sum - left - 10, align: 'right' });
      doc.text(value, cols.sum, y, { width: numW, align: 'right' });
      y += bold ? 22 : 17;
    };
    y += 4;
    if (seller.vatNo) {
      // Prices on the site include VAT.
      const vat = Math.round((o.totalCents * VAT_RATE) / (100 + VAT_RATE));
      total(both('Summa bez PVN'), money(o.totalCents - vat));
      total(`${both('PVN')} ${VAT_RATE}%`, money(vat));
    }
    total(both('Kopā apmaksai'), money(o.totalCents), true);

    y += 14;
    doc.font('r').fontSize(10.5).fillColor(ink);
    doc.text(
      `${both(o.stripeSessionId ? 'Apmaksāts ar maksājumu karti' : 'Apmaksāts')}: ${date(paidAt)}`,
      left,
      y,
      { width },
    );
    doc.font('r').fontSize(9).fillColor(muted);
    const note = 'Rēķins sagatavots elektroniski un ir derīgs bez paraksta.';
    doc.text([note, other(note)].filter(Boolean).join('\n'), left, doc.y + 10, { width });
    doc.end();
  });
}
