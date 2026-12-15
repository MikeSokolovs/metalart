'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';

const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? 'G-3EFMF60YFQ';
const KEY = 'metalabilde_analytics';

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

let loaded = false;

/** Google Analytics is loaded only after the visitor agrees. */
function load() {
  if (loaded || !GA_ID) return;
  loaded = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
}

/** Sends an event if analytics is on; a no-op otherwise. */
export function track(event: string, params?: Record<string, unknown>) {
  if (typeof window !== 'undefined') window.gtag?.('event', event, params);
}

export function Analytics() {
  const { t, href } = useI18n();
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === 'yes') load();
    else if (saved !== 'no') setAsk(true);
  }, []);

  function answer(yes: boolean) {
    window.localStorage.setItem(KEY, yes ? 'yes' : 'no');
    setAsk(false);
    if (yes) load();
  }

  if (!ask) return null;
  return (
    <div className="cookieBar" role="dialog" aria-label={t.consentTitle}>
      <p>
        {t.consentText} <Link href={href('/privacy')}>{t.navPrivacy}</Link>
      </p>
      <div className="cookieBarActions">
        <button type="button" className="btn btnSmall btnGhost" onClick={() => answer(false)}>
          {t.consentNo}
        </button>
        <button type="button" className="btn btnSmall" onClick={() => answer(true)}>
          {t.consentYes}
        </button>
      </div>
    </div>
  );
}
