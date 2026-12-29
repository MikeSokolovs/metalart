'use client';

import Link from 'next/link';
import { OrderBuilder } from '../../../components/OrderBuilder';
import { useI18n } from '../../../lib/i18n';

/** The cart with delivery, contacts and payment. */
export default function CheckoutPage() {
  const { t, locale } = useI18n();
  return (
    <main className="section sectionTint cartPage">
      <div className="wrap">
        <Link className="backLink" href={`/${locale}/constructor`}>
          ← {t.back}
        </Link>
        <OrderBuilder stage="checkout" />
      </div>
    </main>
  );
}
