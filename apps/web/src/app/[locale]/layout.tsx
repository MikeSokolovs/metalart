import type { Metadata, Viewport } from 'next';
import { Geologica, Onest } from 'next/font/google';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { CartDrawer } from '../../components/CartDrawer';
import { Header } from '../../components/Header';
import { Providers } from '../../components/Providers';
import { DICTS, HREFLANG, LOCALES, SITE_URL, isLocale } from '../../lib/dict';
import '../global.css';

const display = Geologica({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--font-display',
  display: 'swap',
});
const body = Onest({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--font-body',
  display: 'swap',
});

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = DICTS[locale];
  return {
    metadataBase: new URL(SITE_URL),
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        ...Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], `/${l}`])),
        'x-default': '/lv',
      },
    },
    openGraph: {
      type: 'website',
      siteName: 'MetālaBilde',
      title: t.metaTitle,
      description: t.metaDescription,
      url: `/${locale}`,
      locale: { lv: 'lv_LV', ru: 'ru_RU', en: 'en_GB' }[locale],
      images: [{ url: '/img/unboxing.webp', width: 1600, height: 1073 }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#f4f1ea',
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Params;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale} className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Scroll-reveal styles only apply when scripts run, so content is never hidden without JS. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <Providers locale={locale}>
          <Header />
          {children}
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
