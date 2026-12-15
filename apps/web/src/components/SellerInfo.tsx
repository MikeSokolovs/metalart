'use client';

import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';

/** The seller's legal details, as set in the admin panel. */
export function SellerInfo({ inline = false }: { inline?: boolean }) {
  const { t } = useI18n();
  const seller = useSession().config.seller;
  if (!seller?.name) return null;
  const parts = [
    seller.name,
    seller.regNo && `${t.sellerRegNo} ${seller.regNo}`,
    seller.vatNo && `${t.sellerVatNo} ${seller.vatNo}`,
    seller.address,
  ].filter(Boolean) as string[];
  if (inline) return <span className="sellerInline">{parts.join(' · ')}</span>;
  return (
    <ul className="sellerList">
      {parts.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  );
}
