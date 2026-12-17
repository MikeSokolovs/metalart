import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HREFLANG, LOCALES, Locale, isLocale } from '../../../lib/dict';

type Section = { h: string; p?: string[]; ul?: string[] };
type Doc = { title: string; updated: string; contact: string; sections: Section[] };

const DOCS: Record<Locale, Doc> = {
  lv: {
    title: 'Privātuma politika',
    updated: 'Spēkā no 2026. gada 15. decembra.',
    contact: 'Saziņas forma',
    sections: [
      {
        h: '1. Pārzinis',
        p: [
          'Personas datu pārzinis ir interneta veikals MetālaBilde (www.metalabilde.lv), Latvija. Saziņai par datu apstrādi izmantojiet saziņas formu vietnē.',
        ],
      },
      {
        h: '2. Kādus datus apstrādājam',
        ul: [
          'Pasūtījuma dati: vārds, uzvārds, e-pasts, tālrunis, piegādes adrese vai pakomāts.',
          'Augšupielādētā fotogrāfija un tās kadrējums.',
          'Google konta dati, ja piesakāties ar Google: vārds, e-pasts, profila attēls. Parolei mēs nepiekļūstam.',
          'Maksājuma statuss. Kartes datus apstrādā Stripe. Mēs tos neredzam un neglabājam.',
          'Saziņas formā ievadītie dati: vārds, e-pasts, ziņas teksts.',
          'Tehniskie žurnāli: atvērtās lapas, pārlūka veids, pasūtījuma soļi un kļūdas. Vārds un kontakti tajos netiek ierakstīti.',
        ],
      },
      {
        h: '3. Nolūki un pamats',
        ul: [
          'Pasūtījuma izpilde, izgatavošana un piegāde: līguma izpilde.',
          'Atbildes uz jautājumiem: leģitīmā interese.',
          'Vietnes darbības uzraudzība un kļūdu novēršana: leģitīmā interese.',
          'Grāmatvedība: juridisks pienākums.',
        ],
        p: ['Dati netiek izmantoti reklāmai un netiek pārdoti.'],
      },
      {
        h: '4. Datu saņēmēji',
        ul: [
          'Stripe: maksājumu apstrāde.',
          'Omniva: sūtījuma piegāde.',
          'Amazon Web Services: e-pasta paziņojumu nosūtīšana.',
          'Railway: vietnes un datubāzes mitināšana.',
          'Google: pieteikšanās ar Google kontu un apmeklējumu statistika (Google Analytics) ar jūsu piekrišanu.',
        ],
      },
      {
        h: '5. Glabāšanas termiņi',
        ul: [
          'Pasūtījuma dati un fotogrāfija: līdz 2 gadiem pēc pasūtījuma izpildes.',
          'Grāmatvedības dokumenti: likumā noteiktajā termiņā.',
          'Saziņas formas ziņas: līdz 1 gadam.',
        ],
      },
      {
        h: '6. Jūsu tiesības',
        p: [
          'Jums ir tiesības piekļūt saviem datiem, tos labot, dzēst, ierobežot apstrādi, iebilst pret apstrādi un saņemt datus pārnesamā formā. Pieprasījumu nosūtiet ar saziņas formu. Jums ir tiesības iesniegt sūdzību Datu valsts inspekcijā (www.dvi.gov.lv).',
        ],
      },
      {
        h: '7. Sīkdatnes',
        p: [
          'Darbībai vietne izmanto vietējo krātuvi: pieteikšanās sesiju un jūsu izvēli par statistiku. Ar jūsu piekrišanu apmeklējumus uzskaita Google Analytics, kas izmanto savas sīkdatnes. Piekrišanu var atsaukt, iztīrot vietnes datus pārlūkā. Reklāmas sīkdatnes netiek izmantotas. Maksājuma lapā Stripe izmanto savas sīkdatnes.',
        ],
      },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    updated: 'Действует с 15 декабря 2026 года.',
    contact: 'Форма связи',
    sections: [
      {
        h: '1. Оператор данных',
        p: [
          'Оператор персональных данных: интернет-магазин MetālaBilde (www.metalabilde.lv), Латвия. Для вопросов об обработке данных используйте форму связи на сайте.',
        ],
      },
      {
        h: '2. Какие данные обрабатываются',
        ul: [
          'Данные заказа: имя, фамилия, email, телефон, адрес доставки или пакомат.',
          'Загруженная фотография и её кадрирование.',
          'Данные аккаунта Google при входе через Google: имя, email, изображение профиля. Доступа к паролю нет.',
          'Статус оплаты. Данные карты обрабатывает Stripe. Мы их не видим и не храним.',
          'Данные формы связи: имя, email, текст сообщения.',
          'Технические журналы: открытые страницы, тип браузера, шаги заказа и ошибки. Имя и контакты в них не записываются.',
        ],
      },
      {
        h: '3. Цели и основания',
        ul: [
          'Выполнение заказа, изготовление и доставка: исполнение договора.',
          'Ответы на вопросы: законный интерес.',
          'Контроль работы сайта и устранение ошибок: законный интерес.',
          'Бухгалтерский учёт: требование закона.',
        ],
        p: ['Данные не используются для рекламы и не продаются.'],
      },
      {
        h: '4. Получатели данных',
        ul: [
          'Stripe: обработка платежей.',
          'Omniva: доставка отправления.',
          'Amazon Web Services: отправка писем.',
          'Railway: хостинг сайта и базы данных.',
          'Google: вход через аккаунт Google и статистика посещений (Google Analytics) с вашего согласия.',
        ],
      },
      {
        h: '5. Сроки хранения',
        ul: [
          'Данные заказа и фотография: до 2 лет после выполнения заказа.',
          'Бухгалтерские документы: в срок, установленный законом.',
          'Сообщения формы связи: до 1 года.',
        ],
      },
      {
        h: '6. Ваши права',
        p: [
          'Вы вправе получить доступ к своим данным, исправить их, удалить, ограничить обработку, возразить против обработки и получить данные в переносимом формате. Запрос отправляется через форму связи. Вы вправе подать жалобу в Государственную инспекцию данных Латвии (www.dvi.gov.lv).',
        ],
      },
      {
        h: '7. Файлы cookie',
        p: [
          'Для работы сайт использует локальное хранилище: сессию входа и ваш выбор о статистике. С вашего согласия посещения считает Google Analytics, который использует собственные cookie. Согласие отзывается очисткой данных сайта в браузере. Рекламные cookie не используются. На странице оплаты Stripe использует собственные cookie.',
        ],
      },
    ],
  },
  en: {
    title: 'Privacy policy',
    updated: 'Effective from 15 December 2026.',
    contact: 'Contact form',
    sections: [
      {
        h: '1. Controller',
        p: [
          'The controller of personal data is the online shop MetālaBilde (www.metalabilde.lv), Latvia. For questions about data processing, use the contact form on the site.',
        ],
      },
      {
        h: '2. Data we process',
        ul: [
          'Order data: name, surname, email, phone, delivery address or parcel locker.',
          'The uploaded photo and its crop.',
          'Google account data when you sign in with Google: name, email, profile picture. We have no access to the password.',
          'Payment status. Card data is processed by Stripe. We do not see or store it.',
          'Contact form data: name, email, message text.',
          'Technical logs: pages opened, browser type, order steps and errors. Names and contact details are not recorded in them.',
        ],
      },
      {
        h: '3. Purposes and legal basis',
        ul: [
          'Order fulfilment, production and delivery: performance of a contract.',
          'Answers to questions: legitimate interest.',
          'Monitoring the site and fixing errors: legitimate interest.',
          'Accounting: legal obligation.',
        ],
        p: ['Data is not used for advertising and is not sold.'],
      },
      {
        h: '4. Recipients',
        ul: [
          'Stripe: payment processing.',
          'Omniva: parcel delivery.',
          'Amazon Web Services: sending email notices.',
          'Railway: hosting of the site and database.',
          'Google: sign-in with a Google account and visit statistics (Google Analytics) with your consent.',
        ],
      },
      {
        h: '5. Retention',
        ul: [
          'Order data and the photo: up to 2 years after the order is completed.',
          'Accounting documents: for the period required by law.',
          'Contact form messages: up to 1 year.',
        ],
      },
      {
        h: '6. Your rights',
        p: [
          'You may access your data, correct it, erase it, restrict processing, object to processing and receive the data in a portable format. Send the request through the contact form. You may lodge a complaint with the Data State Inspectorate of Latvia (www.dvi.gov.lv).',
        ],
      },
      {
        h: '7. Cookies',
        p: [
          'For operation the site uses local storage: the sign-in session and your choice about statistics. With your consent visits are counted by Google Analytics, which uses its own cookies. Consent is withdrawn by clearing the site data in the browser. No advertising cookies are used. On the payment page Stripe uses its own cookies.',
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
      canonical: `/${locale}/privacy`,
      languages: Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], `/${l}/privacy`])),
    },
  };
}

export default async function PrivacyPage({ params }: { params: Params }) {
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
            {s.ul && (
              <ul>
                {s.ul.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            )}
            {s.p?.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
        <p>
          <Link className="btn btnGhost" href={`/${locale}#contact`}>
            {doc.contact}
          </Link>
        </p>
      </div>
    </main>
  );
}
