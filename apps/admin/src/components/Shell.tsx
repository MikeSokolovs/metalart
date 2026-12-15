'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { useSession } from '../lib/session';
import { GoogleSignIn } from './GoogleSignIn';

function Logo() {
  return (
    <span className="logo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.svg" alt="" width={28} height={28} />
      <span className="logoWord" aria-label="MetālaBilde">
        Metāla<b>Bilde</b>
      </span>
      <span className="logoTag">admin</span>
    </span>
  );
}

/** Gate for every admin page: sign-in screen, "no access" screen, or the app. */
export function Shell({ children }: { children: ReactNode }) {
  const { ready, user, logout } = useSession();
  const pathname = usePathname();
  const [error, setError] = useState('');

  if (!ready) return <div className="center muted">Загрузка…</div>;

  if (!user) {
    return (
      <div className="center">
        <div className="card loginCard">
          <Logo />
          <h1>Вход в админку</h1>
          <p className="muted">Войди через Google-аккаунт, которому выдан доступ.</p>
          <GoogleSignIn locale="ru" size="large" onError={setError} />
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="center">
        <div className="card loginCard">
          <Logo />
          <h1>Нет доступа</h1>
          <p className="muted">
            Аккаунт <b>{user.email}</b> не входит в список администраторов. Попроси
            действующего администратора добавить этот email в разделе «Пользователи».
          </p>
          <button type="button" className="btn ghost" onClick={logout}>
            Войти под другим аккаунтом
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="header">
        <div className="wrap headerRow">
          <Link href="/">
            <Logo />
          </Link>
          <nav className="nav">
            <Link href="/" className={pathname === '/' || pathname.startsWith('/orders') ? 'active' : ''}>
              Заказы
            </Link>
            <Link href="/users" className={pathname === '/users' ? 'active' : ''}>
              Пользователи
            </Link>
            <Link href="/settings" className={pathname === '/settings' ? 'active' : ''}>
              Цены
            </Link>
          </nav>
          <div className="who">
            <span className="muted">{user.email}</span>
            <button type="button" className="btn ghost small" onClick={logout}>
              Выйти
            </button>
          </div>
        </div>
      </header>
      <main className="wrap main">{children}</main>
    </>
  );
}
