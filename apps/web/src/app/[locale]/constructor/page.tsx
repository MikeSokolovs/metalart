'use client';

import Link from 'next/link';
import { OrderBuilder } from '../../../components/OrderBuilder';
import { useI18n } from '../../../lib/i18n';

/** The builder on its own page: upload a photo, look at the previews, put it in the cart. */
export default function ConstructorPage() {
  const { t, locale } = useI18n();
  return (
    <main className="section sectionTint cartPage">
      <div className="wrap">
        <Link className="backLink" href={`/${locale}`}>
          ← {t.back}
        </Link>
        <OrderBuilder />
      </div>
    </main>
  );
}
