'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from '../lib/session';

interface GoogleId {
  initialize(opts: {
    client_id: string;
    callback: (res: { credential: string }) => void;
  }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Google script failed to load'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * The official "Sign in with Google" button. When the API runs in local dev
 * mode without a Google client ID it falls back to an e-mail prompt.
 */
export function GoogleSignIn({
  locale = 'en',
  size = 'medium',
  onError,
}: {
  locale?: string;
  size?: 'medium' | 'large';
  onError?: (message: string) => void;
}) {
  const { config, loginWithGoogle, loginDev } = useSession();
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const clientId = config.googleClientId;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !ref.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (res) => {
            loginWithGoogle(res.credential).catch((e: Error) =>
              onError?.(e.message),
            );
          },
        });
        ref.current.replaceChildren();
        window.google.accounts.id.renderButton(ref.current, {
          theme: 'filled_black',
          shape: 'pill',
          size,
          text: 'signin_with',
          locale,
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, locale, size, loginWithGoogle, onError]);

  if (clientId && !failed) return <div ref={ref} className="googleBtn" />;

  if (config.devLogin) {
    return (
      <button
        type="button"
        className="btn btnGhost btnSmall"
        onClick={() => {
          const email = window.prompt('Dev login e-mail', 'admin@metalart.test');
          if (email) loginDev(email).catch((e: Error) => onError?.(e.message));
        }}
      >
        Dev login
      </button>
    );
  }
  return null;
}
