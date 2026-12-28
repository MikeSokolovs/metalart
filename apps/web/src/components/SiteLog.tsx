'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { logEvent, logOnce, watchErrors } from '../lib/log';

/** Page openings, blocks the visitor reached, leaving and uncaught errors for the server log. */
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

  // How far the visitor got: each named block once, then one line on leaving.
  useEffect(() => {
    const opened = Date.now();
    const sec = () => Math.round((Date.now() - opened) / 1000);
    let deepest = 0;
    const onScroll = () => {
      const full = document.documentElement.scrollHeight - window.innerHeight;
      if (full > 0) deepest = Math.max(deepest, Math.min(100, Math.round((window.scrollY / full) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          seen.unobserve(e.target);
          logOnce('see', { block: e.target.id, sec: sec() }, `see:${path}:${e.target.id}`);
        }
      },
      // A block counts when it reaches the middle of the screen, not its edge.
      { rootMargin: '-45% 0px -45% 0px' },
    );
    document.querySelectorAll('section[id]').forEach((el) => seen.observe(el));

    let left = false;
    const leave = () => {
      if (left || sec() < 1) return;
      left = true;
      logEvent('leave', { path, sec: sec(), scroll: deepest });
    };
    const onHide = () => document.visibilityState === 'hidden' && leave();
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      leave();
      seen.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [path]);

  return null;
}
