'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AdminOrder,
  OrderStatus,
  PAYMENT_LABEL,
  PaymentStatus,
  STATUSES,
  statusLabel,
  api,
  countryName,
  dateTime,
  money,
} from '../../../lib/api';
import { useSession } from '../../../lib/session';

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useSession();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<OrderStatus>('NEW');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('UNPAID');
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const apply = (o: AdminOrder) => {
    setOrder(o);
    setStatus(o.status);
    setPaymentStatus(o.paymentStatus);
    setTracking(o.trackingNumber ?? '');
    setNote(o.adminNote ?? '');
  };

  useEffect(() => {
    api<AdminOrder>(`/admin/orders/${id}`, { token })
      .then(apply)
      .catch((e: Error) => setError(e.message));
  }, [id, token]);

  async function save() {
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      apply(
        await api<AdminOrder>(`/admin/orders/${id}`, {
          method: 'PATCH',
          token,
          body: {
            status,
            paymentStatus,
            trackingNumber: tracking.trim() || null,
            adminNote: note.trim() || null,
          },
        }),
      );
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !order) return <p className="error">{error}</p>;
  if (!order) return <p className="muted">Загрузка…</p>;

  const dirty =
    status !== order.status ||
    paymentStatus !== order.paymentStatus ||
    tracking.trim() !== (order.trackingNumber ?? '') ||
    note.trim() !== (order.adminNote ?? '');
  const many = order.pictures.length > 1;

  return (
    <>
      <Link href="/" className="back">
        ← Все заказы
      </Link>
      <div className="pageHead">
        <h1>
          {order.code}{' '}
          <span className={`badge s-${order.status}`}>{statusLabel(order.status, order)}</span>{' '}
          <span className={`badge pay-${order.paymentStatus}`}>
            {PAYMENT_LABEL[order.paymentStatus]}
          </span>
        </h1>
        <span className="muted">{dateTime(order.createdAt)}</span>
      </div>

      <div className="detail">
        <div className="pictures">
          {order.pictures.map((pic) => {
            const px = pic.cropPixels;
            const dpi = Math.round(Math.min(px.width, px.height) / (30 / 2.54));
            const mb = (pic.photoBytes / 1024 / 1024).toFixed(1);
            return (
              <section className="card" key={pic.position}>
                <h2>
                  {many
                    ? `Картина ${pic.position} из ${order.pictures.length}`
                    : 'Фото для печати'}
                </h2>
                <a href={pic.previewUrl} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="preview" src={pic.previewUrl} alt="Кадр, выбранный клиентом" />
                </a>
                <p className="muted small">
                  Так клиент скадрировал фото. Именно это попадёт на панель.
                </p>
                <div className="actions">
                  <a className="btn" href={pic.printUrl}>
                    Скачать файл для печати
                  </a>
                  <a className="btn ghost" href={pic.originalUrl}>
                    Оригинал
                  </a>
                </div>
                {pic.lowResolution && (
                  <p className="notice">
                    Низкое разрешение: в кадре {px.width} × {px.height} px (≈ {dpi} dpi). Печать
                    может выйти мягкой. Предупредите клиента.
                  </p>
                )}
                <dl className="props">
                  <dt>Формат</dt>
                  <dd>
                    {pic.orientation === 'PORTRAIT'
                      ? '30 × 40 см, вертикально'
                      : '40 × 30 см, горизонтально'}
                  </dd>
                  <dt>LED-подсветка</dt>
                  <dd>{pic.led ? <b>Да, на батарейках</b> : 'Нет'}</dd>
                  <dt>Файл</dt>
                  <dd>
                    {pic.photoOriginalName} · {mb} МБ · {pic.photoWidth} × {pic.photoHeight} px
                  </dd>
                  <dt>Кадр</dt>
                  <dd>
                    {px.width} × {px.height} px · ≈ {dpi} dpi
                  </dd>
                </dl>
              </section>
            );
          })}
        </div>

        <div className="detailSide">
          <section className="card">
            <h2>Управление</h2>
            <label className="field">
              <span>Статус заказа</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s, order)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Оплата</span>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              >
                {(Object.keys(PAYMENT_LABEL) as PaymentStatus[]).map((p) => (
                  <option key={p} value={p}>
                    {PAYMENT_LABEL[p]}
                  </option>
                ))}
              </select>
            </label>
            {order.deliveryMethod !== 'PICKUP' && (
              <label className="field">
                <span>Трек-номер Omniva</span>
                <input value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={100} />
              </label>
            )}
            <label className="field">
              <span>Заметка (видна только в админке)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={5000} />
            </label>
            {error && <p className="error">{error}</p>}
            <div className="actions">
              <button type="button" className="btn" disabled={!dirty || saving} onClick={save}>
                {saving ? 'Сохраняем…' : 'Сохранить'}
              </button>
              {saved && !dirty && <span className="ok">Сохранено</span>}
            </div>
          </section>

          <section className="card">
            <h2>Клиент</h2>
            <dl className="props">
              <dt>Имя</dt>
              <dd>{order.customerName}</dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${order.email}`}>{order.email}</a>
              </dd>
              <dt>Телефон</dt>
              <dd>
                <a href={`tel:${order.phone}`}>{order.phone}</a>
              </dd>
              <dt>Язык</dt>
              <dd>{order.locale.toUpperCase()}</dd>
              <dt>Аккаунт</dt>
              <dd>{order.account ? `Google: ${order.account.email}` : 'Гость, без входа'}</dd>
            </dl>
          </section>

          <section className="card">
            <h2>Доставка и сумма</h2>
            <dl className="props">
              <dt>Страна</dt>
              <dd>{countryName(order.country)}</dd>
              {order.deliveryMethod === 'PICKUP' ? (
                <>
                  <dt>Способ</dt>
                  <dd>
                    <b>Самовывоз</b>
                  </dd>
                </>
              ) : order.deliveryMethod === 'OMNIVA_LOCKER' ? (
                <>
                  <dt>Пакомат</dt>
                  <dd>{order.lockerName}</dd>
                </>
              ) : (
                <>
                  <dt>Адрес</dt>
                  <dd>
                    {order.street}, {order.city}, {order.postcode}
                  </dd>
                </>
              )}
              <dt>Картина</dt>
              <dd>{money(order.priceCents)}</dd>
              <dt>Доставка</dt>
              <dd>{money(order.shippingCents)}</dd>
              <dt>Итого</dt>
              <dd>
                <b>{money(order.totalCents)}</b>
              </dd>
              {order.paidAt && (
                <>
                  <dt>Оплачен</dt>
                  <dd>{dateTime(order.paidAt)}</dd>
                </>
              )}
              {order.invoiceUrl && (
                <>
                  <dt>Счёт</dt>
                  <dd>
                    <a href={order.invoiceUrl} target="_blank" rel="noreferrer">
                      {order.invoiceCode ?? 'Открыть'} (PDF)
                    </a>
                  </dd>
                </>
              )}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
