'use client';

import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type Locale = 'lv' | 'ru' | 'en';
export const LOCALES: Locale[] = ['lv', 'ru', 'en'];

const ru = {
  navGallery: 'Галерея',
  navOrder: 'Заказать',
  navDelivery: 'Доставка',
  navFaq: 'Вопросы',
  myOrders: 'Мои заказы',
  logout: 'Выйти',

  eyebrow: 'Твоё фото · на алюминии',
  heroTitle1: 'Твоя фотография.',
  heroTitle2: 'На металле.',
  heroText:
    'Печатаем любимые снимки на алюминиевой панели 30 × 40 см. Насыщенные цвета, глубокий блеск и готовое крепление — остаётся только повесить.',
  heroCta: 'Создать картину',
  heroSecondary: 'Посмотреть примеры',
  heroFrom: 'Картина 30 × 40 см',
  usp1: 'Не выцветает',
  usp1Text: 'Краска запекается в металле',
  usp2: 'Готова к стене',
  usp2Text: 'Крепление уже сзади',
  usp3: 'Сделано в Латвии',
  usp3Text: 'Отправляем через Omniva',

  galleryTitle: 'Как выглядит картина',
  gallerySub: 'Спереди, в горизонтальном формате и сзади — с креплением.',
  galleryPortrait: 'Вертикальная картина',
  galleryLandscape: 'Горизонтальная картина',
  galleryBack: 'Задняя сторона · крепление',

  orderTitle: 'Создай свою картину',
  orderSub: 'Три шага: загрузи фото, выбери доставку, оставь контакты.',
  step1: 'Фото',
  step2: 'Доставка',
  step3: 'Контакты',

  uploadCta: 'Нажми или перетащи фото сюда',
  uploadHint: 'JPG, PNG или WebP · не меньше 2 МБ',
  uploadWhy: 'Почему не меньше 2 МБ?',
  uploadTip:
    'Бери оригинал из галереи телефона или с камеры. Фото из WhatsApp, Viber, Telegram и соцсетей сжаты — на картине они будут размытыми.',
  changePhoto: 'Выбрать другое фото',
  cropHint: 'Двигай фото пальцем или мышкой. Ползунок — приближение.',
  orientation: 'Формат',
  portrait: 'Вертикально',
  landscape: 'Горизонтально',
  zoom: 'Приближение',
  resetCrop: 'Сбросить',
  qualityGreat: 'Качество печати: отличное',
  qualityOk: 'Качество печати: хорошее',
  qualityLow: 'Качество печати: низкое — картина будет немного размытой',
  qualityLowHint:
    'Уменьши приближение или выбери фото покрупнее. Заказать всё равно можно, но резкость будет хуже.',

  badTypeTitle: 'Этот файл не подходит',
  badType: 'Нужна фотография в формате JPG, PNG или WebP. Попробуй выбрать другой файл.',
  tooBigTitle: 'Файл слишком большой',
  tooBig: 'Максимальный размер файла — 40 МБ.',

  smallTitle: 'Это фото слишком маленькое для печати',
  smallYours: 'Твой файл',
  smallNeed: 'Нужно минимум',
  smallOnPhone: 'На экране телефона',
  smallOnPhoneNote: 'выглядит нормально',
  smallOnPrint: 'На картине 30 × 40 см',
  smallOnPrintNote: 'увеличенный кусочек — мутно',
  smallExplainTitle: 'Почему так?',
  smallExplain1:
    'Фотография — это мозаика из крошечных точек. Размер файла показывает, сколько в ней точек: маленький файл — мало точек.',
  smallExplain2:
    'На телефоне фото маленькое, и точек хватает. Но картина в несколько раз больше экрана. Точки приходится растягивать — и изображение становится мутным, «мыльным», с квадратиками.',
  smallExplain3: 'Мы не хотим, чтобы ты получил плохую картину, поэтому такие файлы не принимаем.',
  smallHowTitle: 'Где взять хорошее фото',
  smallGood1: 'Оригинал из галереи телефона или с фотоаппарата',
  smallGood2: 'Фото, отправленное «как файл» или «как документ»',
  smallGood3: 'Фото из облака: Google Фото, iCloud — скачай оригинал',
  smallBad1: 'Картинка, сохранённая из WhatsApp, Viber, Telegram',
  smallBad2: 'Скриншот экрана',
  smallBad3: 'Фото из Instagram, Facebook и других соцсетей',
  smallAction: 'Выбрать другое фото',
  megabytes: 'МБ',

  country: 'Страна',
  lockerSearch: 'Пакомат Omniva',
  lockerPlaceholder: 'Начни вводить город или адрес…',
  lockerNone: 'Ничего не найдено',
  lockerManual: 'Название или адрес пакомата',
  lockerChosen: 'Выбран пакомат',
  lockerChange: 'Изменить',
  city: 'Город',
  street: 'Улица, дом, квартира',
  postcode: 'Почтовый индекс',
  shipLocker: 'Omniva пакомат',
  shipAddress: 'Курьер по адресу',

  name: 'Имя и фамилия',
  email: 'Email',
  phone: 'Телефон',
  signInHint: 'Войди через Google — заполним контакты и сохраним заказ в «Мои заказы».',
  signedInAs: 'Ты вошёл как',

  sumPrint: 'Картина 30 × 40 см',
  sumShipping: 'Доставка',
  sumTotal: 'Итого',
  submit: 'Оформить заказ',
  submitting: 'Отправляем фото…',
  payNote:
    'Онлайн-оплата скоро появится. Сейчас после заказа мы пришлём счёт на email — картину начинаем делать после оплаты.',
  consent: 'Оформляя заказ, ты соглашаешься на обработку данных для его выполнения.',

  errPhoto: 'Сначала загрузи фото.',
  errLocker: 'Выбери пакомат Omniva.',
  errAddress: 'Заполни город, улицу и индекс.',
  errContact: 'Заполни имя, email и телефон.',
  errEmail: 'Проверь email — кажется, в нём ошибка.',
  errNetwork: 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.',
  errRate: 'Слишком много заказов подряд. Попробуй чуть позже.',
  errGeneric: 'Что-то пошло не так. Попробуй ещё раз.',

  doneTitle: 'Заказ принят!',
  doneText: 'Спасибо! Мы проверим фото и пришлём счёт на',
  doneNumber: 'Номер заказа',
  doneAgain: 'Заказать ещё одну',

  deliveryTitle: 'Доставка',
  deliveryText:
    'Каждую картину упаковываем в защитную коробку и отправляем через Omniva. Изготовление занимает 3–5 рабочих дней.',
  deliveryBaltic: 'Страны Балтии',
  deliveryBalticText: 'В пакомат Omniva',
  deliveryOther: 'Остальная Европа',
  deliveryOtherText: 'Курьером по адресу',

  faqTitle: 'Частые вопросы',
  faq1q: 'Как сделать заказ?',
  faq1a: 'Загрузи фото, выбери вертикальный или горизонтальный формат, подвинь кадр как нравится, выбери доставку и оставь контакты.',
  faq2q: 'Какое фото подойдёт?',
  faq2a: 'JPG, PNG или WebP, файл не меньше 2 МБ. Лучше всего — оригинал с телефона или камеры, а не пересланный через мессенджер.',
  faq3q: 'Какой размер картины?',
  faq3a: '30 × 40 см вертикально или 40 × 30 см горизонтально. Сзади уже есть крепление.',
  faq4q: 'Как оплатить?',
  faq4a: 'После заказа мы пришлём счёт на email. Онлайн-оплата картой появится совсем скоро.',
  faq5q: 'Картина боится влаги и солнца?',
  faq5a: 'Нет. Изображение запечено в покрытии алюминия: не выцветает, не боится влаги, протирается влажной тканью.',

  footerMade: 'Сделано в Латвии',

  ordersTitle: 'Мои заказы',
  ordersEmpty: 'Пока нет заказов.',
  ordersSignIn: 'Войди через Google, чтобы увидеть свои заказы.',
  ordersNew: 'Создать картину',
  tracking: 'Трек-номер',
  paid: 'Оплачен',
  unpaid: 'Ждёт оплаты',
  refunded: 'Возврат',
  status_NEW: 'Принят',
  status_IN_PRODUCTION: 'В производстве',
  status_SHIPPED: 'Отправлен',
  status_COMPLETED: 'Выполнен',
  status_CANCELLED: 'Отменён',
};

export type Dict = typeof ru;

const lv: Dict = {
  navGallery: 'Galerija',
  navOrder: 'Pasūtīt',
  navDelivery: 'Piegāde',
  navFaq: 'Jautājumi',
  myOrders: 'Mani pasūtījumi',
  logout: 'Iziet',

  eyebrow: 'Tava foto · uz alumīnija',
  heroTitle1: 'Tava fotogrāfija.',
  heroTitle2: 'Uz metāla.',
  heroText:
    'Drukājam tavas mīļākās bildes uz 30 × 40 cm alumīnija paneļa. Piesātinātas krāsas, dziļš spīdums un gatavs stiprinājums — atliek tikai piekārt.',
  heroCta: 'Izveidot gleznu',
  heroSecondary: 'Skatīt piemērus',
  heroFrom: 'Glezna 30 × 40 cm',
  usp1: 'Neizbalē',
  usp1Text: 'Krāsa iecepta metālā',
  usp2: 'Gatava sienai',
  usp2Text: 'Stiprinājums jau aizmugurē',
  usp3: 'Ražots Latvijā',
  usp3Text: 'Sūtām ar Omniva',

  galleryTitle: 'Kā izskatās glezna',
  gallerySub: 'No priekšpuses, horizontālā formātā un no aizmugures — ar stiprinājumu.',
  galleryPortrait: 'Vertikāla glezna',
  galleryLandscape: 'Horizontāla glezna',
  galleryBack: 'Aizmugure · stiprinājums',

  orderTitle: 'Izveido savu gleznu',
  orderSub: 'Trīs soļi: augšupielādē foto, izvēlies piegādi, atstāj kontaktus.',
  step1: 'Foto',
  step2: 'Piegāde',
  step3: 'Kontakti',

  uploadCta: 'Nospied vai ievelc foto šeit',
  uploadHint: 'JPG, PNG vai WebP · vismaz 2 MB',
  uploadWhy: 'Kāpēc vismaz 2 MB?',
  uploadTip:
    'Izmanto oriģinālu no telefona galerijas vai fotokameras. Bildes no WhatsApp, Viber, Telegram un sociālajiem tīkliem ir saspiestas — uz gleznas tās būs izplūdušas.',
  changePhoto: 'Izvēlēties citu foto',
  cropHint: 'Pārvieto foto ar pirkstu vai peli. Slīdnis — tuvināšana.',
  orientation: 'Formāts',
  portrait: 'Vertikāli',
  landscape: 'Horizontāli',
  zoom: 'Tuvinājums',
  resetCrop: 'Atiestatīt',
  qualityGreat: 'Drukas kvalitāte: lieliska',
  qualityOk: 'Drukas kvalitāte: laba',
  qualityLow: 'Drukas kvalitāte: zema — glezna būs nedaudz izplūdusi',
  qualityLowHint:
    'Samazini tuvinājumu vai izvēlies lielāku foto. Pasūtīt tāpat var, bet asums būs sliktāks.',

  badTypeTitle: 'Šis fails neder',
  badType: 'Nepieciešama fotogrāfija JPG, PNG vai WebP formātā. Pamēģini izvēlēties citu failu.',
  tooBigTitle: 'Fails ir pārāk liels',
  tooBig: 'Maksimālais faila izmērs — 40 MB.',

  smallTitle: 'Šī bilde ir pārāk maza drukai',
  smallYours: 'Tavs fails',
  smallNeed: 'Vajag vismaz',
  smallOnPhone: 'Telefona ekrānā',
  smallOnPhoneNote: 'izskatās labi',
  smallOnPrint: 'Uz gleznas 30 × 40 cm',
  smallOnPrintNote: 'palielināts gabaliņš — izplūdis',
  smallExplainTitle: 'Kāpēc tā?',
  smallExplain1:
    'Fotogrāfija ir mozaīka no sīkiem punktiņiem. Faila izmērs parāda, cik punktiņu tajā ir: mazs fails — maz punktiņu.',
  smallExplain2:
    'Telefonā bilde ir maza, un punktiņu pietiek. Bet glezna ir vairākas reizes lielāka par ekrānu. Punktiņi jāizstiepj — un attēls kļūst miglains, «ziepjains», ar kvadrātiņiem.',
  smallExplain3: 'Mēs negribam, lai tu saņemtu sliktu gleznu, tāpēc šādus failus nepieņemam.',
  smallHowTitle: 'Kur ņemt labu foto',
  smallGood1: 'Oriģināls no telefona galerijas vai fotoaparāta',
  smallGood2: 'Foto, kas nosūtīts «kā fails» vai «kā dokuments»',
  smallGood3: 'Foto no mākoņa: Google Photos, iCloud — lejupielādē oriģinālu',
  smallBad1: 'Bilde, kas saglabāta no WhatsApp, Viber, Telegram',
  smallBad2: 'Ekrānuzņēmums',
  smallBad3: 'Foto no Instagram, Facebook un citiem tīkliem',
  smallAction: 'Izvēlēties citu foto',
  megabytes: 'MB',

  country: 'Valsts',
  lockerSearch: 'Omniva pakomāts',
  lockerPlaceholder: 'Sāc rakstīt pilsētu vai adresi…',
  lockerNone: 'Nekas nav atrasts',
  lockerManual: 'Pakomāta nosaukums vai adrese',
  lockerChosen: 'Izvēlēts pakomāts',
  lockerChange: 'Mainīt',
  city: 'Pilsēta',
  street: 'Iela, māja, dzīvoklis',
  postcode: 'Pasta indekss',
  shipLocker: 'Omniva pakomāts',
  shipAddress: 'Kurjers uz adresi',

  name: 'Vārds un uzvārds',
  email: 'E-pasts',
  phone: 'Tālrunis',
  signInHint: 'Ienāc ar Google — aizpildīsim kontaktus un saglabāsim pasūtījumu sadaļā «Mani pasūtījumi».',
  signedInAs: 'Tu esi ienācis kā',

  sumPrint: 'Glezna 30 × 40 cm',
  sumShipping: 'Piegāde',
  sumTotal: 'Kopā',
  submit: 'Noformēt pasūtījumu',
  submitting: 'Sūtām foto…',
  payNote:
    'Tiešsaistes apmaksa būs pieejama drīzumā. Pagaidām pēc pasūtījuma nosūtīsim rēķinu uz e-pastu — gleznu sākam gatavot pēc apmaksas.',
  consent: 'Noformējot pasūtījumu, tu piekrīti datu apstrādei tā izpildei.',

  errPhoto: 'Vispirms augšupielādē foto.',
  errLocker: 'Izvēlies Omniva pakomātu.',
  errAddress: 'Aizpildi pilsētu, ielu un indeksu.',
  errContact: 'Aizpildi vārdu, e-pastu un tālruni.',
  errEmail: 'Pārbaudi e-pastu — šķiet, tajā ir kļūda.',
  errNetwork: 'Nav savienojuma ar serveri. Pārbaudi internetu un mēģini vēlreiz.',
  errRate: 'Pārāk daudz pasūtījumu pēc kārtas. Pamēģini nedaudz vēlāk.',
  errGeneric: 'Kaut kas nogāja greizi. Mēģini vēlreiz.',

  doneTitle: 'Pasūtījums pieņemts!',
  doneText: 'Paldies! Pārbaudīsim foto un nosūtīsim rēķinu uz',
  doneNumber: 'Pasūtījuma numurs',
  doneAgain: 'Pasūtīt vēl vienu',

  deliveryTitle: 'Piegāde',
  deliveryText:
    'Katru gleznu iepakojam aizsargkastē un nosūtām ar Omniva. Izgatavošana aizņem 3–5 darba dienas.',
  deliveryBaltic: 'Baltijas valstis',
  deliveryBalticText: 'Uz Omniva pakomātu',
  deliveryOther: 'Pārējā Eiropa',
  deliveryOtherText: 'Ar kurjeru uz adresi',

  faqTitle: 'Biežāk uzdotie jautājumi',
  faq1q: 'Kā pasūtīt?',
  faq1a: 'Augšupielādē foto, izvēlies vertikālu vai horizontālu formātu, pabīdi kadru pēc patikas, izvēlies piegādi un atstāj kontaktus.',
  faq2q: 'Kāds foto derēs?',
  faq2a: 'JPG, PNG vai WebP, fails vismaz 2 MB. Vislabāk — oriģināls no telefona vai kameras, nevis pārsūtīts caur saziņas lietotni.',
  faq3q: 'Kāds ir gleznas izmērs?',
  faq3a: '30 × 40 cm vertikāli vai 40 × 30 cm horizontāli. Aizmugurē jau ir stiprinājums.',
  faq4q: 'Kā samaksāt?',
  faq4a: 'Pēc pasūtījuma nosūtīsim rēķinu uz e-pastu. Tiešsaistes apmaksa ar karti būs pieejama pavisam drīz.',
  faq5q: 'Vai glezna baidās no mitruma un saules?',
  faq5a: 'Nē. Attēls ir iecepts alumīnija pārklājumā: neizbalē, nebaidās no mitruma, to var noslaucīt ar mitru drānu.',

  footerMade: 'Ražots Latvijā',

  ordersTitle: 'Mani pasūtījumi',
  ordersEmpty: 'Pasūtījumu vēl nav.',
  ordersSignIn: 'Ienāc ar Google, lai redzētu savus pasūtījumus.',
  ordersNew: 'Izveidot gleznu',
  tracking: 'Sūtījuma numurs',
  paid: 'Apmaksāts',
  unpaid: 'Gaida apmaksu',
  refunded: 'Atmaksāts',
  status_NEW: 'Pieņemts',
  status_IN_PRODUCTION: 'Ražošanā',
  status_SHIPPED: 'Nosūtīts',
  status_COMPLETED: 'Izpildīts',
  status_CANCELLED: 'Atcelts',
};

const en: Dict = {
  navGallery: 'Gallery',
  navOrder: 'Order',
  navDelivery: 'Delivery',
  navFaq: 'FAQ',
  myOrders: 'My orders',
  logout: 'Sign out',

  eyebrow: 'Your photo · on aluminium',
  heroTitle1: 'Your photograph.',
  heroTitle2: 'On metal.',
  heroText:
    'We print your favourite shots on a 30 × 40 cm aluminium panel. Rich colour, deep gloss and a mount already fitted — just hang it.',
  heroCta: 'Create your print',
  heroSecondary: 'See examples',
  heroFrom: '30 × 40 cm print',
  usp1: 'Never fades',
  usp1Text: 'Ink is baked into the metal',
  usp2: 'Ready to hang',
  usp2Text: 'Mount fitted on the back',
  usp3: 'Made in Latvia',
  usp3Text: 'Shipped with Omniva',

  galleryTitle: 'What the print looks like',
  gallerySub: 'From the front, in landscape format and from the back with its mount.',
  galleryPortrait: 'Portrait print',
  galleryLandscape: 'Landscape print',
  galleryBack: 'Back · mounting',

  orderTitle: 'Create your print',
  orderSub: 'Three steps: upload a photo, choose delivery, leave your contacts.',
  step1: 'Photo',
  step2: 'Delivery',
  step3: 'Contacts',

  uploadCta: 'Tap or drop a photo here',
  uploadHint: 'JPG, PNG or WebP · at least 2 MB',
  uploadWhy: 'Why at least 2 MB?',
  uploadTip:
    'Use the original from your phone gallery or camera. Photos saved from WhatsApp, Viber, Telegram or social networks are compressed and will print blurry.',
  changePhoto: 'Choose another photo',
  cropHint: 'Drag the photo with a finger or mouse. Use the slider to zoom.',
  orientation: 'Format',
  portrait: 'Portrait',
  landscape: 'Landscape',
  zoom: 'Zoom',
  resetCrop: 'Reset',
  qualityGreat: 'Print quality: excellent',
  qualityOk: 'Print quality: good',
  qualityLow: 'Print quality: low — the print will look a little soft',
  qualityLowHint:
    'Zoom out or pick a larger photo. You can still order, but it will be less sharp.',

  badTypeTitle: 'This file will not work',
  badType: 'We need a photo in JPG, PNG or WebP format. Please choose another file.',
  tooBigTitle: 'The file is too large',
  tooBig: 'The maximum file size is 40 MB.',

  smallTitle: 'This photo is too small to print',
  smallYours: 'Your file',
  smallNeed: 'Needed at least',
  smallOnPhone: 'On a phone screen',
  smallOnPhoneNote: 'looks fine',
  smallOnPrint: 'On a 30 × 40 cm print',
  smallOnPrintNote: 'enlarged piece — blurry',
  smallExplainTitle: 'Why is that?',
  smallExplain1:
    'A photo is a mosaic of tiny dots. The file size tells how many dots it has: a small file means few dots.',
  smallExplain2:
    'On a phone the picture is small, so there are enough dots. But the print is several times bigger than the screen. The dots get stretched and the picture turns soft, smeared and blocky.',
  smallExplain3: 'We do not want you to receive a bad print, so we do not accept such files.',
  smallHowTitle: 'Where to get a good photo',
  smallGood1: 'The original from your phone gallery or camera',
  smallGood2: 'A photo sent "as a file" or "as a document"',
  smallGood3: 'A photo from the cloud: Google Photos, iCloud — download the original',
  smallBad1: 'A picture saved from WhatsApp, Viber or Telegram',
  smallBad2: 'A screenshot',
  smallBad3: 'A photo from Instagram, Facebook or other social networks',
  smallAction: 'Choose another photo',
  megabytes: 'MB',

  country: 'Country',
  lockerSearch: 'Omniva parcel locker',
  lockerPlaceholder: 'Start typing a city or address…',
  lockerNone: 'Nothing found',
  lockerManual: 'Parcel locker name or address',
  lockerChosen: 'Selected locker',
  lockerChange: 'Change',
  city: 'City',
  street: 'Street, house, flat',
  postcode: 'Postcode',
  shipLocker: 'Omniva parcel locker',
  shipAddress: 'Courier to address',

  name: 'Full name',
  email: 'Email',
  phone: 'Phone',
  signInHint: 'Sign in with Google to fill in your contacts and keep the order under "My orders".',
  signedInAs: 'Signed in as',

  sumPrint: '30 × 40 cm print',
  sumShipping: 'Delivery',
  sumTotal: 'Total',
  submit: 'Place order',
  submitting: 'Uploading your photo…',
  payNote:
    'Online payment is coming soon. For now we will e-mail you an invoice after the order — production starts once it is paid.',
  consent: 'By placing the order you agree to your data being processed to fulfil it.',

  errPhoto: 'Upload a photo first.',
  errLocker: 'Choose an Omniva parcel locker.',
  errAddress: 'Fill in the city, street and postcode.',
  errContact: 'Fill in your name, email and phone.',
  errEmail: 'Check the email — it looks mistyped.',
  errNetwork: 'Cannot reach the server. Check your connection and try again.',
  errRate: 'Too many orders in a row. Please try a bit later.',
  errGeneric: 'Something went wrong. Please try again.',

  doneTitle: 'Order received!',
  doneText: 'Thank you! We will check the photo and send an invoice to',
  doneNumber: 'Order number',
  doneAgain: 'Order another one',

  deliveryTitle: 'Delivery',
  deliveryText:
    'Every print is packed in a protective box and shipped with Omniva. Production takes 3–5 working days.',
  deliveryBaltic: 'Baltic states',
  deliveryBalticText: 'To an Omniva parcel locker',
  deliveryOther: 'Rest of Europe',
  deliveryOtherText: 'Courier to your address',

  faqTitle: 'Frequently asked questions',
  faq1q: 'How do I order?',
  faq1a: 'Upload a photo, choose portrait or landscape, position the frame the way you like, choose delivery and leave your contacts.',
  faq2q: 'What photo will work?',
  faq2a: 'JPG, PNG or WebP, at least 2 MB. Best of all is the original from your phone or camera, not one forwarded through a messenger.',
  faq3q: 'What size is the print?',
  faq3a: '30 × 40 cm portrait or 40 × 30 cm landscape. A mount is already fitted on the back.',
  faq4q: 'How do I pay?',
  faq4a: 'After the order we e-mail you an invoice. Online card payment is coming very soon.',
  faq5q: 'Is the print afraid of moisture and sunlight?',
  faq5a: 'No. The image is baked into the aluminium coating: it does not fade, resists moisture and can be wiped with a damp cloth.',

  footerMade: 'Made in Latvia',

  ordersTitle: 'My orders',
  ordersEmpty: 'No orders yet.',
  ordersSignIn: 'Sign in with Google to see your orders.',
  ordersNew: 'Create a print',
  tracking: 'Tracking number',
  paid: 'Paid',
  unpaid: 'Awaiting payment',
  refunded: 'Refunded',
  status_NEW: 'Received',
  status_IN_PRODUCTION: 'In production',
  status_SHIPPED: 'Shipped',
  status_COMPLETED: 'Completed',
  status_CANCELLED: 'Cancelled',
};

const DICTS: Record<Locale, Dict> = { lv, ru, en };
const INTL: Record<Locale, string> = { lv: 'lv-LV', ru: 'ru-RU', en: 'en-GB' };
const STORAGE_KEY = 'metalart_locale';

interface I18n {
  locale: Locale;
  setLocale(l: Locale): void;
  t: Dict;
  money(cents: number): string;
  countryName(code: string): string;
  date(iso: string): string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Latvian is rendered on the server; the saved or browser language is
  // applied right after hydration.
  const [locale, setLocaleState] = useState<Locale>('lv');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
    const browser = navigator.language.slice(0, 2) as Locale;
    const next = saved && LOCALES.includes(saved)
      ? saved
      : LOCALES.includes(browser)
        ? browser
        : 'lv';
    setLocaleState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18n>(() => {
    const intl = INTL[locale];
    const regions = new Intl.DisplayNames([intl], { type: 'region' });
    return {
      locale,
      setLocale: (l) => {
        window.localStorage.setItem(STORAGE_KEY, l);
        setLocaleState(l);
      },
      t: DICTS[locale],
      money: (cents) =>
        new Intl.NumberFormat(intl, {
          style: 'currency',
          currency: 'EUR',
          minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
        }).format(cents / 100),
      countryName: (code) => regions.of(code) ?? code,
      date: (iso) =>
        new Intl.DateTimeFormat(intl, { dateStyle: 'medium' }).format(new Date(iso)),
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
