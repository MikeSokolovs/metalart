'use client';

import { cart, useCart } from '../lib/cart';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LOCALES, useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { GoogleSignIn } from './GoogleSignIn';
import { Logo } from './Logo';

export function Header() {
  const { t, locale, href } = useI18n();
  const { user, ready, logout } = useSession();
  const count = useCart().items.length;
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The account menu closes on a click outside it, on Escape, and after a choice.
  const accountRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => accountRef.current?.removeAttribute('open');
    const onPointer = (e: PointerEvent) => {
      const el = accountRef.current;
      if (el?.open && !el.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  const closeAccount = () => accountRef.current?.removeAttribute('open');

  // Lock page scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  // Same page in another language: swap the first path segment.
  const inLocale = (l: string) => pathname.replace(/^\/[a-z]{2}(?=\/|$)/, `/${l}`);

  const links = [
    [href('#how'), t.navHow],
    [href('#gallery'), t.navGallery],
    [href('#delivery'), t.navDelivery],
    [href('#faq'), t.navFaq],
  ] as const;

  const langSwitch = (
    <div className="lang" role="group" aria-label="Language">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={inLocale(l)}
          hrefLang={l}
          className={l === locale ? 'active' : ''}
          aria-current={l === locale ? 'true' : undefined}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <header className={`header ${scrolled ? 'scrolled' : ''}`}>
        <div className="headerBar">
          <Link href={href()} aria-label="MetālaBilde" onClick={() => setOpen(false)}>
            <Logo />
          </Link>
          <nav className="nav" aria-label="Main">
            {links.map(([to, label]) => (
              <Link key={to} href={to}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="headerRight">
            {langSwitch}
            <div className="deskOnly headerAccount">
              {ready &&
                (user ? (
                  <details className="account" ref={accountRef}>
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
                      <Link href={href('/orders')} onClick={closeAccount}>
                        {t.myOrders}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          closeAccount();
                          logout();
                        }}
                      >
                        {t.logout}
                      </button>
                    </div>
                  </details>
                ) : (
                  <GoogleSignIn locale={locale} />
                ))}
            </div>
            <Link className="btn btnSmall deskOnly" href={href('#order')}>
              {t.navOrder}
            </Link>
            <button
              type="button"
              className="cartBtn"
              aria-label={t.cartTitle}
              onClick={() => {
                setOpen(false);
                cart.show(true);
              }}
            >
              <i aria-hidden />
              {count > 0 && <span>{count}</span>}
            </button>
            <button
              type="button"
              className={`burger ${open ? 'open' : ''}`}
              aria-label={open ? t.close : t.menu}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`sheet ${open ? 'open' : ''}`} aria-hidden={!open}>
        <nav className="sheetNav" aria-label="Mobile">
          {links.map(([to, label], i) => (
            <Link key={to} href={to} onClick={() => setOpen(false)} style={{ transitionDelay: `${60 + i * 40}ms` }}>
              {label}
            </Link>
          ))}
          {user && (
            <Link href={href('/orders')} onClick={() => setOpen(false)} style={{ transitionDelay: '220ms' }}>
              {t.myOrders}
            </Link>
          )}
        </nav>
        <div className="sheetFoot">
          {ready &&
            (user ? (
              <button type="button" className="btn btnGhost" onClick={logout}>
                {t.logout} · {user.email}
              </button>
            ) : (
              open && <GoogleSignIn locale={locale} size="large" />
            ))}
          <Link className="btn btnLarge" href={href('#order')} onClick={() => setOpen(false)}>
            {t.heroCta}
          </Link>
        </div>
      </div>
    </>
  );
}
