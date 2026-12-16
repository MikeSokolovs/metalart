'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';

interface AdminRow {
  email: string;
  name: string | null;
  signedIn: boolean;
  fixed: boolean;
  notifyOrders: boolean;
  notifyFixed: boolean;
  addedBy: string | null;
  createdAt: string | null;
}

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  createdAt: string;
  orders: number;
  isAdmin: boolean;
}

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

export default function UsersPage() {
  const { token, user } = useSession();
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [users, setUsers] = useState<{ total: number; items: UserRow[] } | null>(null);
  const [always, setAlways] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadUsers = useCallback(
    (q: string) =>
      api<{ total: number; items: UserRow[] }>(`/admin/users?q=${encodeURIComponent(q)}`, { token })
        .then(setUsers)
        .catch((e: Error) => setError(e.message)),
    [token],
  );

  useEffect(() => {
    api<AdminRow[]>('/admin/admins', { token })
      .then(setAdmins)
      .catch((e: Error) => setError(e.message));
    api<{ always: string[] }>('/admin/order-notify', { token })
      .then((r) => setAlways(r.always))
      .catch((e: Error) => setError(e.message));
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(() => loadUsers(query), 250);
    return () => clearTimeout(timer);
  }, [query, loadUsers]);

  async function change(run: () => Promise<AdminRow[]>) {
    setError('');
    setBusy(true);
    try {
      setAdmins(await run());
      await loadUsers(query);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value) return;
    void change(async () => {
      const list = await api<AdminRow[]>('/admin/admins', { token, body: { email: value } });
      setEmail('');
      return list;
    });
  }

  const grant = (value: string) =>
    change(() => api<AdminRow[]>('/admin/admins', { token, body: { email: value } }));

  const notify = (value: string, on: boolean) =>
    change(() =>
      api<AdminRow[]>(`/admin/admins/${encodeURIComponent(value)}`, {
        token,
        method: 'PATCH',
        body: { notifyOrders: on },
      }),
    );

  const revoke = (value: string) => {
    if (!window.confirm(`Снять доступ администратора у ${value}?`)) return;
    void change(() =>
      api<AdminRow[]>(`/admin/admins/${encodeURIComponent(value)}`, { token, method: 'DELETE' }),
    );
  };

  return (
    <>
      <div className="pageHead">
        <h1>Пользователи</h1>
      </div>
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h2 className="cardTitle">Администраторы</h2>
        <p className="muted">
          Администратор входит через Google под указанным email, видит и обрабатывает заказы, меняет
          цены и управляет этим списком. Новому администратору уходит письмо со ссылкой на админку.
        </p>
        <div className="tableCard">
          <table className="table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Имя</th>
                <th>Добавлен</th>
                <th>Письма о заказах</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {admins?.map((a) => (
                <tr key={a.email}>
                  <td>
                    <b>{a.email}</b>
                    {a.email === user?.email && <span className="muted small"> · это ты</span>}
                  </td>
                  <td>{a.name ?? <span className="muted">ещё не входил</span>}</td>
                  <td className="muted small">
                    {a.fixed
                      ? 'в настройках сервера'
                      : `${a.createdAt ? date(a.createdAt) : ''}${a.addedBy ? ` · ${a.addedBy}` : ''}`}
                  </td>
                  <td>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={a.notifyOrders}
                        disabled={busy || a.notifyFixed}
                        onChange={(e) => void notify(a.email, e.target.checked)}
                        aria-label={`Письма о заказах для ${a.email}`}
                      />
                      <span className="muted small">
                        {a.notifyFixed ? 'всегда' : a.notifyOrders ? 'получает' : 'не получает'}
                      </span>
                    </label>
                  </td>
                  <td className="right">
                    {!a.fixed && a.email !== user?.email && (
                      <button type="button" className="btn ghost small" disabled={busy} onClick={() => revoke(a.email)}>
                        Снять доступ
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small notifyNote">
          Письмо приходит, когда заказ оплачен.
          {always.length > 0 &&
            ` Независимо от галочек его всегда получает ${always.join(', ')}: адрес задан в настройках сервера, туда же приходят вопросы с сайта.`}
        </p>
        <form className="addAdmin" onSubmit={add}>
          <label className="field">
            <span>Email нового администратора (аккаунт Google)</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </label>
          <button type="submit" className="btn" disabled={busy || !email.trim()}>
            Добавить
          </button>
        </form>
      </section>

      <div className="pageHead sub">
        <h2>Клиенты с аккаунтом{users ? ` · ${users.total}` : ''}</h2>
        <input
          className="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по имени или email"
        />
      </div>
      <div className="card tableCard">
        <table className="table">
          <thead>
            <tr>
              <th>Пользователь</th>
              <th>Регистрация</th>
              <th className="right">Заказов</th>
              <th>Роль</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users?.items.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.name ?? 'Без имени'}
                  <div className="muted small">{u.email}</div>
                </td>
                <td className="muted small">{date(u.createdAt)}</td>
                <td className="right">{u.orders}</td>
                <td>{u.isAdmin ? <span className="badge s-SHIPPED">Админ</span> : <span className="muted">Клиент</span>}</td>
                <td className="right">
                  {!u.isAdmin && (
                    <button type="button" className="btn ghost small" disabled={busy} onClick={() => grant(u.email)}>
                      Сделать админом
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {users && users.items.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  Никого не найдено.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
