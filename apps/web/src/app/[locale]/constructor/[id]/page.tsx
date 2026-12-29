'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cropFor } from '../../../../components/Cropper';
import {
  CENTER,
  PictureEditor,
  aspectOf,
  type PictureValue,
} from '../../../../components/PictureEditor';
import { cart, useCart } from '../../../../lib/cart';
import { useI18n } from '../../../../lib/i18n';
import { logEvent } from '../../../../lib/log';
import { useSession } from '../../../../lib/session';

/** A picture from the cart, opened to look at its previews or to change it. */
export default function CartPicturePage() {
  const { t, locale, money } = useI18n();
  const { config } = useSession();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { items, loaded } = useCart();
  const item = items.find((i) => i.id === id);

  const [value, setValue] = useState<PictureValue | null>(null);
  useEffect(() => {
    if (item && !value) {
      setValue({ view: item.view ?? CENTER, orientation: item.orientation, led: item.led });
      logEvent('cart_item_open');
    }
  }, [item, value]);

  const back = () => {
    router.push(`/${locale}/constructor`);
    cart.show(true);
  };
  const pricing = config.pricing;

  return (
    <main className="section sectionTint cartPage">
      <div className="wrap">
        <Link className="backLink" href={`/${locale}/constructor`}>
          ← {t.back}
        </Link>
        <div className="orderCard">
          {item && value ? (
            <PictureEditor photo={item} value={value} onChange={setValue} title={t.buildTitle}>
              <div className="builderBuy">
                <div className="builderPrice">
                  <span>{value.led ? t.sumPrintLed : t.sumPrint}</span>
                  <b>{money(value.led ? (pricing.ledPrintCents ?? 7500) : pricing.printCents)}</b>
                </div>
                <button
                  type="button"
                  className="btn btnBlock"
                  onClick={() => {
                    cart.update(item.id, {
                      ...value,
                      crop: cropFor(value.view, item.natural, aspectOf(value.orientation)),
                    });
                    logEvent('cart_item_save', { led: value.led });
                    back();
                  }}
                >
                  {t.cartSave}
                </button>
                <button
                  type="button"
                  className="link builderRemove"
                  onClick={() => {
                    logEvent('cart_remove', { count: items.length - 1 });
                    cart.remove(item.id);
                    back();
                  }}
                >
                  {t.cartRemove}
                </button>
              </div>
            </PictureEditor>
          ) : (
            loaded && (
              <div className="drawerEmpty">
                <p>{t.cartMissing}</p>
                <Link className="btn" href={`/${locale}/constructor`}>
                  {t.uploadCta}
                </Link>
              </div>
            )
          )}
        </div>
      </div>
    </main>
  );
}
