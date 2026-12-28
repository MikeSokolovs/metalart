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

  // Same page in another language: swap the first path segment.
  const inLocale = (l: string) =>
    pathname.replace(/^\/[a-z]{2}(?=\/|$)/, `/${l}`);

  const links = [
    [href('#how'), t.navHow],
    [href('#gallery'), t.navGallery],
    [href('#delivery'), t.navDelivery],
    [href('#faq'), t.navFaq],
  ] as const;

  // The link of the section now under the header is marked while the page scrolls.
  const [active, setActive] = useState('');
  const rowRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const spy = () => {
      const line = (document.querySelector('.header')?.clientHeight ?? 0) + 40;
      let now = '';
      document
        .querySelectorAll<HTMLElement>('main section[id]')
        .forEach((el) => {
          if (el.getBoundingClientRect().top <= line) now = el.id;
        });
      setActive(now);
    };
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', spy);
    return () => {
      window.removeEventListener('scroll', spy);
      window.removeEventListener('resize', spy);
    };
  }, [pathname]);
  const isActive = (to: string) => !!active && to.endsWith(`#${active}`);
  // On a phone the row scrolls sideways so the marked link stays in view.
  useEffect(() => {
    const row = rowRef.current;
    const link = row?.querySelector<HTMLElement>('a.active');
    if (!row || !link || !row.clientWidth) return;
    row.scrollTo({
      left: link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [active]);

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
          <Link href={href()} aria-label="MetālaBilde">
            <Logo />
          </Link>
          <nav className="nav" aria-label="Main">
            {links.map(([to, label]) => (
              <Link
                key={to}
                href={to}
                className={isActive(to) ? 'active' : undefined}
                aria-current={isActive(to) ? 'location' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="headerRight">
            {langSwitch}
            {/* Signing in on a phone is offered at checkout; the account menu shows everywhere. */}
            <div className={`headerAccount ${user ? '' : 'deskOnly'}`}>
              {ready &&
                (user ? (
                  <details className="account" ref={accountRef}>
                    <summary aria-label={user.email}>
                      {user.picture ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.picture}
                          alt=""
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="avatar">
                          {user.email[0].toUpperCase()}
                        </span>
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
            <button
              type="button"
              className="cartBtn"
              aria-label={t.cartTitle}
              onClick={() => cart.show(true)}
            >
              <i aria-hidden />
              {count > 0 && <span>{count}</span>}
            </button>
          </div>
        </div>
        {/* On a phone the sections are a row under the bar that scrolls sideways. */}
        <nav className="navRow" aria-label="Mobile" ref={rowRef}>
          {links.map(([to, label]) => (
            <Link
              key={to}
              href={to}
              className={isActive(to) ? 'active' : undefined}
              aria-current={isActive(to) ? 'location' : undefined}
            >
              {label}
            </Link>
          ))}
          {user && <Link href={href('/orders')}>{t.myOrders}</Link>}
        </nav>
      </header>
    </>
  );
}
