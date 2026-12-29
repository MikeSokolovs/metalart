'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { MAX_PICTURES, cart, useCart } from '../lib/cart';
import { useI18n } from '../lib/i18n';
import { logEvent } from '../lib/log';
import { useSession } from '../lib/session';

/** The cart as a panel that slides in from the right, over the page. */
export function CartDrawer() {
  const { t, locale, money } = useI18n();
  const { config } = useSession();
  const { items, open } = useCart();
  const router = useRouter();
  const pricing = config.pricing;
  const ledCents = pricing.ledPrintCents ?? 7500;
  const sum = items.reduce(
    (total, i) => total + (i.led ? ledCents : pricing.printCents),
    0,
  );

  useEffect(() => {
    if (!open) return;
    logEvent('cart_open', { count: items.length });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cart.show(false);
    window.addEventListener('keydown', onKey);
    // The page under the panel does not scroll.
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // "Add a picture" leads to the builder on the home page, "checkout" to its own page.
  const toForm = (stage: 'build' | 'checkout') => {
    cart.show(false);
    router.push(stage === 'build' ? `/${locale}/constructor` : `/${locale}/checkout`);
  };

  return (
    <div className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
      <button
        type="button"
        className="drawerShade"
        aria-label={t.close}
        tabIndex={-1}
        onClick={() => cart.show(false)}
      />
      <aside
        className="drawerPanel"
        role="dialog"
        aria-label={t.cartTitle}
        aria-modal="true"
      >
        <div className="drawerHead">
          <h2>
            {t.cartTitle}
            {items.length > 0 && <span>{items.length}</span>}
          </h2>
          <button
            type="button"
            className="drawerClose"
            aria-label={t.close}
            onClick={() => cart.show(false)}
          />
        </div>

        {items.length === 0 ? (
          <div className="drawerEmpty">
            <p>{t.cartEmpty}</p>
            <button
              type="button"
              className="btn"
              onClick={() => toForm('build')}
            >
              {t.uploadCta}
            </button>
          </div>
        ) : (
          <>
            <ul className="drawerList">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    className="drawerOpen"
                    href={`/${locale}/constructor/${item.id}`}
                    aria-label={t.cartEdit}
                    onClick={() => cart.show(false)}
                  >
                    <span
                      className="vizFlat"
                      style={{
                        aspectRatio:
                          item.orientation === 'PORTRAIT' ? '3 / 4' : '4 / 3',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt=""
                        style={{
                          width: `${100 / item.crop.w}%`,
                          height: `${100 / item.crop.h}%`,
                          left: `${(-item.crop.x / item.crop.w) * 100}%`,
                          top: `${(-item.crop.y / item.crop.h) * 100}%`,
                        }}
                      />
                    </span>
                  </Link>
                  <span className="drawerText">
                    <Link
                      className="drawerTitle"
                      href={`/${locale}/constructor/${item.id}`}
                      onClick={() => cart.show(false)}
                    >
                      {item.led ? t.sumPrintLed : t.sumPrint}
                    </Link>
                    <small>
                      {item.orientation === 'PORTRAIT'
                        ? t.portrait
                        : t.landscape}
                    </small>
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        logEvent('cart_remove', { count: items.length - 1 });
                        cart.remove(item.id);
                      }}
                    >
                      {t.cartRemove}
                    </button>
                  </span>
                  <b className="drawerPrice">
                    {money(item.led ? ledCents : pricing.printCents)}
                  </b>
                </li>
              ))}
            </ul>
            {items.length < MAX_PICTURES && (
              <button
                type="button"
                className="cartAdd"
                onClick={() => toForm('build')}
              >
                <span aria-hidden>＋</span>
                {t.cartAdd}
              </button>
            )}
            <div className="drawerFoot">
              <div className="drawerSum">
                <span>{t.cartSum}</span>
                <b>{money(sum)}</b>
              </div>
              <p className="drawerNote">{t.cartShipNote}</p>
              <button
                type="button"
                className="btn btnBlock btnLarge"
                onClick={() => toForm('checkout')}
              >
                {t.toCheckout}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
