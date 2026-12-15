import type { MetadataRoute } from 'next';
import { HREFLANG, LOCALES, SITE_URL } from '../lib/dict';

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], `${SITE_URL}/${l}`]));
  return [
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}/${locale}`,
      changeFrequency: 'weekly' as const,
      priority: locale === 'lv' ? 1 : 0.9,
      alternates: { languages },
    })),
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}/${locale}/terms`,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
    ...LOCALES.map((locale) => ({
      url: `${SITE_URL}/${locale}/privacy`,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
  ];
}
