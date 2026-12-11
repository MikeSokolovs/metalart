'use client';

import { ReactNode, createContext, useContext, useMemo } from 'react';
import { DICTS, Dict, INTL, Locale } from './dict';

export type { Locale } from './dict';
export { LOCALES } from './dict';

interface I18n {
  locale: Locale;
  t: Dict;
  money(cents: number): string;
  countryName(code: string): string;
  date(iso: string): string;
  /** Prefixes an in-site path with the current language: href('/orders') -> '/ru/orders'. */
  href(path?: string): string;
}

const I18nContext = createContext<I18n | null>(null);

/**
 * The language comes from the URL (/lv, /ru, /en), so the server renders the
 * right copy and search engines index every language separately.
 */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    const intl = INTL[locale];
    const regions = new Intl.DisplayNames([intl], { type: 'region' });
    return {
      locale,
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
      href: (path = '') => `/${locale}${path}`,
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
