'use client';

import { ReactNode } from 'react';
import type { Locale } from '../lib/dict';
import { I18nProvider } from '../lib/i18n';
import { Analytics } from './Analytics';
import { SiteLog } from './SiteLog';
import { SessionProvider } from '../lib/session';

export function Providers({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <I18nProvider locale={locale}>
      <SessionProvider>{children}</SessionProvider>
      <Analytics />
      <SiteLog />
    </I18nProvider>
  );
}
