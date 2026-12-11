'use client';

import Link from 'next/link';
import { LOCALES, useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { GoogleSignIn } from './GoogleSignIn';
import { Logo } from './Logo';

export function Header() {
  const { t, locale, setLocale } = useI18n();
  const { user, ready, logout } = useSession();

  return (
    <header className="header">
      <div className="wrap headerRow">
        <Link href="/" aria-label="MetalArt">
          <Logo />
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href="/#gallery">{t.navGallery}</Link>
          <Link href="/#order">{t.navOrder}</Link>
          <Link href="/#delivery">{t.navDelivery}</Link>
          <Link href="/#faq">{t.navFaq}</Link>
        </nav>
        <div className="headerRight">
          <div className="lang" role="group" aria-label="Language">
            {LOCALES.map((l) => (
              <button
                key={l}
                type="button"
                className={l === locale ? 'active' : ''}
                aria-pressed={l === locale}
                onClick={() => setLocale(l)}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          {ready &&
            (user ? (
              <details className="account">
                <summary aria-label={user.email}>
                  {user.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="avatar">{user.email[0].toUpperCase()}</span>
                  )}
                </summary>
                <div className="accountMenu">
                  <div className="accountEmail">{user.email}</div>
                  <Link href="/orders">{t.myOrders}</Link>
                  <button type="button" onClick={logout}>
                    {t.logout}
                  </button>
                </div>
              </details>
            ) : (
              <GoogleSignIn locale={locale} />
            ))}
        </div>
      </div>
    </header>
  );
}
