import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SellerInfo } from '../../../components/SellerInfo';
import { HREFLANG, LOCALES, Locale, isLocale } from '../../../lib/dict';

type Section = { h: string; p?: string[]; ul?: string[]; seller?: boolean };
type Doc = { title: string; updated: string; contact: string; privacy: string; sections: Section[] };

const DOCS: Record<Locale, Doc> = {
  lv: {
    title: 'Pirkuma noteikumi',
    updated: 'Spēkā no 2026. gada 15. decembra.',
    contact: 'Saziņas forma',
    privacy: 'Privātuma politika',
    sections: [
      {
        h: '1. Pārdevējs',
        seller: true,
        p: ['Interneta veikals MetālaBilde, www.metalabilde.lv. Saziņai izmantojiet saziņas formu vietnē.'],
      },
      {
        h: '2. Prece un cena',
        p: [
          'Prece ir fotogrāfijas druka uz alumīnija paneļa 30 × 40 cm, pēc izvēles ar LED apgaismojumu. Katra prece tiek izgatavota pēc pircēja iesniegtās fotogrāfijas.',
          'Cenas vietnē ir norādītas eiro un ir galīgas. Piegādes maksa tiek parādīta pirms apmaksas.',
        ],
      },
      {
        h: '3. Pasūtījums un apmaksa',
        p: [
          'Pasūtījumu noformē vietnē. Apmaksa notiek ar maksājumu karti drošā Stripe lapā. Līgums ir noslēgts brīdī, kad saņemta apmaksa.',
          'Pēc apmaksas uz e-pastu tiek nosūtīts apstiprinājums un rēķins.',
        ],
      },
      {
        h: '4. Izgatavošana un piegāde',
        p: [
          'Izgatavošanas termiņš: 3–5 darba dienas pēc apmaksas. Piegāde Latvijā, Lietuvā un Igaunijā: Omniva pakomāts. Latvijā iespējama bezmaksas saņemšana uz vietas. Piegāde uz citām Eiropas valstīm: kurjers.',
          'Pēc nosūtīšanas pircējs saņem e-pastu ar sūtījuma numuru.',
        ],
      },
      {
        h: '5. Atteikuma tiesības',
        p: [
          'Prece tiek izgatavota pēc pircēja norādījumiem un ir personalizēta. Saskaņā ar Ministru kabineta noteikumu Nr. 255 22. punktu 14 dienu atteikuma tiesības šādai precei nav piemērojamas.',
          'Ja pasūtījumu vajag atcelt, nekavējoties rakstiet saziņas formā. Līdz izgatavošanas sākumam pasūtījumu var atcelt, un samaksa tiek atmaksāta.',
        ],
      },
      {
        h: '6. Preces neatbilstība',
        p: [
          'Ja prece ir bojāta piegādes laikā vai neatbilst pasūtījumam, rakstiet saziņas formā un pievienojiet aprakstu. Pircējam ir tiesības iesniegt prasījumu divu gadu laikā no preces saņemšanas. Neatbilstību novēršam ar preces nomaiņu vai naudas atmaksu.',
          'Krāsas uz ekrāna un uz metāla var nedaudz atšķirties. Ja fotogrāfijas izšķirtspēja ir zema, vietne par to brīdina pirms pasūtījuma.',
          'Ja strīdu neizdodas atrisināt, pircējs var vērsties Patērētāju tiesību aizsardzības centrā (www.ptac.gov.lv).',
        ],
      },
      {
        h: '7. Fotogrāfijas',
        p: [
          'Pircējs apliecina, ka viņam ir tiesības izmantot iesniegto fotogrāfiju. Fotogrāfija tiek izmantota tikai pasūtījuma izpildei.',
        ],
      },
    ],
  },
  ru: {
    title: 'Условия покупки',
    updated: 'Действуют с 15 декабря 2026 года.',
    contact: 'Форма связи',
    privacy: 'Политика конфиденциальности',
    sections: [
      {
        h: '1. Продавец',
        seller: true,
        p: ['Интернет-магазин MetālaBilde, www.metalabilde.lv. Для связи используйте форму на сайте.'],
      },
      {
        h: '2. Товар и цена',
        p: [
          'Товар: печать фотографии на алюминиевой панели 30 × 40 см, по выбору с LED-подсветкой. Каждое изделие изготавливается по фотографии покупателя.',
          'Цены на сайте указаны в евро и являются окончательными. Стоимость доставки показывается до оплаты.',
        ],
      },
      {
        h: '3. Заказ и оплата',
        p: [
          'Заказ оформляется на сайте. Оплата: банковской картой на защищённой странице Stripe. Договор заключён в момент получения оплаты.',
          'После оплаты на email приходит подтверждение и счёт.',
        ],
      },
      {
        h: '4. Изготовление и доставка',
        p: [
          'Срок изготовления: 3–5 рабочих дней после оплаты. Доставка по Латвии, Литве и Эстонии: пакомат Omniva. В Латвии возможен бесплатный самовывоз. Доставка в другие страны Европы: курьер.',
          'После отправки покупатель получает письмо с номером отправления.',
        ],
      },
      {
        h: '5. Право отказа',
        p: [
          'Товар изготавливается по указаниям покупателя и является персонализированным. Согласно пункту 22 правил Кабинета министров № 255, право отказа в течение 14 дней на такой товар не распространяется.',
          'Если заказ нужно отменить, сразу напишите через форму связи. До начала изготовления заказ отменяется, оплата возвращается.',
        ],
      },
      {
        h: '6. Несоответствие товара',
        p: [
          'Если товар повреждён при доставке или не соответствует заказу, напишите через форму связи и добавьте описание. Покупатель вправе предъявить требование в течение двух лет с момента получения товара. Несоответствие устраняется заменой товара или возвратом денег.',
          'Цвета на экране и на металле могут немного отличаться. Если разрешение фотографии низкое, сайт предупреждает об этом до заказа.',
          'Если спор не удаётся решить, покупатель может обратиться в Центр защиты прав потребителей (www.ptac.gov.lv).',
        ],
      },
      {
        h: '7. Фотографии',
        p: [
          'Покупатель подтверждает, что имеет право использовать загруженную фотографию. Фотография используется только для выполнения заказа.',
        ],
      },
    ],
  },
  en: {
    title: 'Terms of purchase',
    updated: 'Effective from 15 December 2026.',
    contact: 'Contact form',
    privacy: 'Privacy policy',
    sections: [
      {
        h: '1. Seller',
        seller: true,
        p: ['Online shop MetālaBilde, www.metalabilde.lv. To get in touch, use the contact form on the site.'],
      },
      {
        h: '2. Product and price',
        p: [
          'The product is a photo print on a 30 × 40 cm aluminium panel, optionally with LED backlight. Each item is made from the photo supplied by the buyer.',
          'Prices on the site are in euros and are final. The delivery cost is shown before payment.',
        ],
      },
      {
        h: '3. Order and payment',
        p: [
          'Orders are placed on the site. Payment is made by card on a secure Stripe page. The contract is concluded when the payment is received.',
          'After payment a confirmation and an invoice are sent by email.',
        ],
      },
      {
        h: '4. Production and delivery',
        p: [
          'Production time: 3–5 working days after payment. Delivery in Latvia, Lithuania and Estonia: Omniva parcel locker. Free pickup is available in Latvia. Delivery to other European countries: courier.',
          'After dispatch the buyer receives an email with the tracking number.',
        ],
      },
      {
        h: '5. Right of withdrawal',
        p: [
          'The product is made to the buyer’s specifications and is personalised. Under clause 22 of Cabinet of Ministers Regulation No. 255, the 14-day right of withdrawal does not apply to such goods.',
          'If an order has to be cancelled, write through the contact form at once. Until production starts the order is cancelled and the payment is refunded.',
        ],
      },
      {
        h: '6. Non-conforming goods',
        p: [
          'If the product is damaged in delivery or does not match the order, write through the contact form and add a description. The buyer may make a claim within two years of receiving the product. Non-conformity is remedied by replacement or refund.',
          'Colours on screen and on metal may differ slightly. If the photo resolution is low, the site warns about it before the order.',
          'If a dispute cannot be settled, the buyer may contact the Consumer Rights Protection Centre (www.ptac.gov.lv).',
        ],
      },
      {
        h: '7. Photos',
        p: [
          'The buyer confirms that they have the right to use the uploaded photo. The photo is used only to fulfil the order.',
        ],
      },
    ],
  },
};

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: `${DOCS[locale].title} | MetālaBilde`,
    alternates: {
      canonical: `/${locale}/terms`,
      languages: Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], `/${l}/terms`])),
    },
  };
}

export default async function TermsPage({ params }: { params: Params }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const doc = DOCS[locale];
  return (
    <main className="section page">
      <div className="wrap narrow legal">
        <h1 className="sectionTitle">{doc.title}</h1>
        <p className="muted">{doc.updated}</p>
        {doc.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.seller && <SellerInfo />}
            {s.p?.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
        <p>
          <Link className="btn btnGhost" href={`/${locale}#contact`}>
            {doc.contact}
          </Link>{' '}
          <Link className="btn btnGhost" href={`/${locale}/privacy`}>
            {doc.privacy}
          </Link>
        </p>
      </div>
    </main>
  );
}
