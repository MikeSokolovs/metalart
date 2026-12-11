'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GoogleSignIn } from '../../../components/GoogleSignIn';
import { CustomerOrder, api } from '../../../lib/api';
import { useI18n } from '../../../lib/i18n';
import { useSession } from '../../../lib/session';

export default function MyOrdersPage() {
  const { t, locale, money, date, href } = useI18n();
  const { user, token, ready } = useSession();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);

  useEffect(() => {
    if (!token) {
      setOrders(null);
      return;
    }
    api<CustomerOrder[]>('/orders/mine', { token })
      .then(setOrders)
      .catch(() => setOrders([]));
  }, [token]);

  return (
    <main className="section page">
      <div className="wrap narrow">
        <h1 className="sectionTitle">{t.ordersTitle}</h1>

        {ready && !user && (
          <div className="card center">
            <p>{t.ordersSignIn}</p>
            <GoogleSignIn locale={locale} size="large" />
          </div>
        )}

        {user && orders?.length === 0 && (
          <div className="card center">
            <p>{t.ordersEmpty}</p>
            <Link className="btn" href={href('#order')}>
              {t.ordersNew}
            </Link>
          </div>
        )}

        <ul className="orderList">
          {orders?.map((o) => (
            <li key={o.id} className="card orderItem">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={o.previewUrl} alt="" />
              <div>
                <div className="orderHead">
                  <b>{o.code}</b>
                  <span className={`badge s-${o.status}`}>{t[`status_${o.status}`]}</span>
                </div>
                <p>
                  {date(o.createdAt)} · {o.orientation === 'PORTRAIT' ? '30 × 40' : '40 × 30'} cm ·{' '}
                  <b>{money(o.totalCents)}</b>
                </p>
                <p className="muted">
                  {o.paymentStatus === 'PAID'
                    ? t.paid
                    : o.paymentStatus === 'REFUNDED'
                      ? t.refunded
                      : t.unpaid}
                  {o.trackingNumber && ` · ${t.tracking}: ${o.trackingNumber}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
