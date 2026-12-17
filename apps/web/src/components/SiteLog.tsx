'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { logEvent, watchErrors } from '../lib/log';

/** Page openings and uncaught errors for the server log. */
export function SiteLog() {
  const path = usePathname();

  useEffect(watchErrors, []);

  useEffect(() => {
    logEvent('open', {
      path,
      width: window.innerWidth,
      browser: navigator.userAgent,
      // The site only: the full address may carry a search query.
      from: document.referrer ? new URL(document.referrer).host : undefined,
    });
  }, [path]);

  return null;
}
