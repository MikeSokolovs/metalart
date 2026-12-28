'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  OrderList,
  OrderStatus,
  PAYMENT_LABEL,
  STATUSES,
  STATUS_LABEL,
  statusLabel,
  api,
  countryName,
  dateTime,
  money,
} from '../lib/api';
import { useSession } from '../lib/session';

export default function OrdersPage() {
  const { token } = useSession();
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrderList | null>(null);
  const [error, setError] = useState('');

  // Debounce typing so every keystroke is not a request.
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set('status', status);
    if (query) params.set('q', query);
    api<OrderList>(`/admin/orders?${params}`, { token })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError('');
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [token, status, query, page]);

  const all = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <div className="pageHead">
        <h1>Заказы</h1>
        <input
          className="search"
          type="search"
          placeholder="Поиск: имя, email, телефон, MA-1001"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          className={status === '' ? 'active' : ''}
          onClick={() => {
            setStatus('');
            setPage(1);
          }}
        >
          Все <span>{all}</span>
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={status === s ? 'active' : ''}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
          >
            {STATUS_LABEL[s]} <span>{data?.counts[s] ?? 0}</span>
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="card tableCard">
        <table className="table">
          <thead>
            <tr>
              <th>Фото</th>
              <th>Заказ</th>
              <th>Клиент</th>
              <th>Доставка</th>
              <th className="right">Сумма</th>
              <th>Оплата</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link href={`/orders/${o.id}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="thumb" src={o.previewUrl} alt="" loading="lazy" />
                  </Link>
                </td>
                <td>
                  <Link href={`/orders/${o.id}`} className="code">
                    {o.code}
                  </Link>
                  <div className="muted small">{dateTime(o.createdAt)}</div>
                  <div className="muted small">
                    {o.pictures.length > 1
                      ? `картин: ${o.pictures.length}`
                      : o.orientation === 'PORTRAIT'
                        ? '30 × 40 верт.'
                        : '40 × 30 гориз.'}
                    {o.pictures.some((p) => p.led) ? ' · LED' : ''}
                    {o.pictures.some((p) => p.lowResolution) && <span className="warn"> · низкое разрешение</span>}
                  </div>
                </td>
                <td>
                  {o.customerName}
                  <div className="muted small">{o.email}</div>
                  <div className="muted small">{o.phone}</div>
                </td>
                <td>
                  {countryName(o.country)}
                  <div className="muted small">
                    {o.deliveryMethod === 'PICKUP'
                      ? 'Самовывоз'
                      : o.deliveryMethod === 'OMNIVA_LOCKER'
                        ? o.lockerName
                        : [o.street, o.city, o.postcode].filter(Boolean).join(', ')}
                  </div>
                </td>
                <td className="right nowrap">
                  <b>{money(o.totalCents)}</b>
                </td>
                <td>
                  <span className={`badge pay-${o.paymentStatus}`}>
                    {PAYMENT_LABEL[o.paymentStatus]}
                  </span>
                </td>
                <td>
                  <span className={`badge s-${o.status}`}>{statusLabel(o.status, o)}</span>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  {query || status ? 'Ничего не найдено.' : 'Заказов пока нет.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="pager">
          <button type="button" className="btn ghost small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Назад
          </button>
          <span className="muted">
            {page} / {pages}
          </span>
          <button type="button" className="btn ghost small" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Вперёд →
          </button>
        </div>
      )}
    </>
  );
}
