'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GoogleSignIn } from '../../../components/GoogleSignIn';
import { CustomerOrder, OrderStatus, api } from '../../../lib/api';
import { useI18n } from '../../../lib/i18n';
import { useSession } from '../../../lib/session';

export default function MyOrdersPage() {
  const { t, locale, money, date, href, countryName } = useI18n();
  const { user, token, ready, config } = useSession();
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

  const [paying, setPaying] = useState('');
  async function pay(id: string) {
    setPaying(id);
    try {
      const { url } = await api<{ url: string }>(`/orders/${id}/checkout`, { method: 'POST' });
      window.location.assign(url);
    } catch {
      setPaying('');
      window.alert(t.errPay);
    }
  }

  const STEPS = ['NEW', 'IN_PRODUCTION', 'SHIPPED', 'COMPLETED'] as const;

  return (
    <main className="section page">
      <div className="wrap ordersWrap">
        <div className="pageHead">
          <h1 className="sectionTitle">{t.ordersTitle}</h1>
          {user && (
            <Link className="btn" href={href('/constructor')}>
              {t.ordersNew}
            </Link>
          )}
        </div>

        {ready && !user && (
          <div className="card center">
            <p>{t.ordersSignIn}</p>
            <GoogleSignIn locale={locale} size="large" />
          </div>
        )}

        {user && orders?.length === 0 && (
          <div className="card center">
            <p>{t.ordersEmpty}</p>
          </div>
        )}

        <ul className="orderList">
          {orders?.map((o) => {
            const label = (st: OrderStatus) =>
              st === 'SHIPPED' && o.deliveryMethod === 'PICKUP' ? t.statusReady : t[`status_${st}`];
            const at = STEPS.indexOf(o.status as (typeof STEPS)[number]);
            return (
              <li key={o.id} className="card orderItem">
                <div className={`orderThumb ${o.orientation === 'PORTRAIT' ? 'p' : 'l'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={o.previewUrl} alt="" />
                </div>

                <div className="orderBody">
                  <div className="orderHead">
                    <b>{o.code}</b>
                    <span className={`badge s-${o.status}`}>{label(o.status)}</span>
                    <span className="orderDate">{date(o.createdAt)}</span>
                  </div>

                  {o.status !== 'CANCELLED' && (
                    <ol className="track" aria-label={label(o.status)}>
                      {STEPS.map((st, i) => (
                        <li key={st} className={i < at ? 'done' : i === at ? 'now' : ''}>
                          <i aria-hidden />
                          <span>{label(st)}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  <dl className="orderMeta">
                    <div>
                      <dt>{t.sumPrint}</dt>
                      <dd>
                        {o.orientation === 'PORTRAIT' ? t.portrait : t.landscape},{' '}
                        {o.orientation === 'PORTRAIT' ? '30 × 40' : '40 × 30'} cm
                        {o.led && <small>{t.ledOn}</small>}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.sumShipping}</dt>
                      <dd>
                        {o.deliveryMethod === 'PICKUP' ? (
                          <>
                            {t.shipPickup}
                            {config.pickupAddress && <small>{config.pickupAddress}</small>}
                          </>
                        ) : (
                          <>
                            {o.deliveryMethod === 'OMNIVA_LOCKER' ? t.shipLocker : t.shipAddress},{' '}
                            {countryName(o.country)}
                          </>
                        )}
                        {o.lockerName && <small>{o.lockerName}</small>}
                        {o.trackingNumber && (
                          <small>
                            {t.tracking}:{' '}
                            <a
                              href={`https://parcelsapp.com/en/tracking/${encodeURIComponent(o.trackingNumber)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ textDecoration: 'underline' }}
                            >
                              <b>{o.trackingNumber}</b>
                            </a>
                          </small>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="orderSum">
                  <b>{money(o.totalCents)}</b>
                  <span className={o.paymentStatus === 'PAID' ? 'good' : 'muted'}>
                    {o.paymentStatus === 'PAID'
                      ? t.paid
                      : o.paymentStatus === 'REFUNDED'
                        ? t.refunded
                        : t.unpaid}
                  </span>
                  <small>
                    {money(o.priceCents)} + {money(o.shippingCents)}
                  </small>
                  {o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      className="btn btnSmall"
                      onClick={() => pay(o.id)}
                      disabled={paying === o.id}
                    >
                      {t.payNow}
                    </button>
                  )}
                  {o.invoiceUrl && (
                    <a className="invoiceLink" href={o.invoiceUrl} target="_blank" rel="noreferrer">
                      {t.invoice}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
