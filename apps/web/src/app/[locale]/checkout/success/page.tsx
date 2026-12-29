'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { track } from '../../../../components/Analytics';
import { CustomerOrder, api } from '../../../../lib/api';
import { useI18n } from '../../../../lib/i18n';
import { logEvent } from '../../../../lib/log';

/**
 * The result of an order: paid, or saved and waiting for payment.
 * The address carries the order id as `paid` or `unpaid` (back from the
 * payment page) or as `order` (payment was not started).
 */
export default function OrderResultPage() {
  const { t, locale, money } = useI18n();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kind = (['paid', 'unpaid', 'order'] as const).find((k) =>
      params.has(k),
    );
    const id = kind && params.get(kind);
    if (!kind || !id) return setMissing(true);
    api<CustomerOrder>(`/orders/${encodeURIComponent(id)}/payment`)
      .then((found) => {
        setOrder(found);
        if (kind === 'order') return;
        logEvent(kind === 'paid' ? 'back_paid' : 'back_unpaid', {
          code: found.code,
          payment: found.paymentStatus,
        });
        // A reload of this page must not count the purchase twice.
        const key = `purchase:${found.code}`;
        if (
          kind === 'paid' &&
          found.paymentStatus === 'PAID' &&
          !sessionStorage.getItem(key)
        ) {
          sessionStorage.setItem(key, '1');
          track('purchase', {
            transaction_id: found.code,
            value: found.totalCents / 100,
            currency: 'EUR',
          });
        }
      })
      .catch(() => setMissing(true));
  }, []);

  async function pay(orderId: string) {
    setError('');
    setPaying(true);
    try {
      const { url } = await api<{ url: string }>(
        `/orders/${orderId}/checkout`,
        { method: 'POST' },
      );
      window.location.assign(url);
    } catch {
      setError(t.errPay);
      setPaying(false);
    }
  }

  const paid = order?.paymentStatus === 'PAID';
  return (
    <main className="section sectionTint cartPage">
      <div className="wrap">
        {order ? (
          <div className="orderCard done">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="donePreview" src={order.previewUrl} alt="" />
            <div>
              {paid && (
                <div className="doneCheck" aria-hidden>
                  ✓
                </div>
              )}
              <h1>{paid ? t.paidTitle : t.doneTitle}</h1>
              <p>{paid ? t.paidText : t.doneText}</p>
              <p className="doneNumber">
                {t.doneNumber}: <b>{order.code}</b> · {t.sumTotal}:{' '}
                <b>{money(order.totalCents)}</b>
              </p>
              {order.invoiceUrl && (
                <p>
                  <a
                    className="invoiceLink"
                    href={order.invoiceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t.invoice}
                  </a>
                </p>
              )}
              {error && <p className="formError">{error}</p>}
              <div className="doneActions">
                {order.paymentStatus === 'UNPAID' &&
                  order.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => pay(order.id)}
                      disabled={paying}
                    >
                      {t.payNow} {money(order.totalCents)}
                    </button>
                  )}
                <Link className="btn btnGhost" href={`/${locale}/constructor`}>
                  {t.doneAgain}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          missing && (
            <div className="orderCard">
              <div className="drawerEmpty">
                <p>{t.orderMissing}</p>
                <Link className="btn" href={`/${locale}`}>
                  {t.back}
                </Link>
              </div>
            </div>
          )
        )}
      </div>
    </main>
  );
}
