'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  COUNTRIES,
  CreatedOrder,
  LOCKER_COUNTRIES,
  upload,
} from '../lib/api';
import { heicToJpeg, isHeic, isIos } from '../lib/heic';
import { errorText, logEvent, logOnce } from '../lib/log';
import { HandVideo } from './HandVideo';
import { MAX_PICTURES, cart as cartStore, useCart } from '../lib/cart';
import {
  CENTER,
  PictureEditor,
  aspectOf,
  type Orientation,
} from './PictureEditor';
import { CLIPS } from './ScenePreview';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { View, cropFor } from './Cropper';
import { GoogleSignIn } from './GoogleSignIn';
import { LockerPicker } from './LockerPicker';
import { SmallPhotoExplainer } from './SmallPhotoExplainer';

type Rejection =
  { kind: 'small'; file: File } | { kind: 'type' } | { kind: 'big' };

interface Photo {
  file: File;
  url: string;
  natural: { w: number; h: number };
}

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
// The type alone is not enough: Windows does not know it and greys the files out.
const ACCEPT_HEIC = [...ACCEPT, 'image/heic', 'image/heif', '.heic', '.heif'];
/** Example shown before a photo is chosen: a print from the workshop, cut to the panel. */
const DEMO_CROP = { x: 0, y: 0, w: 1, h: 1 };

/** A stand-in picture for the example clip: the words "your photo here" on a plain panel. */
function demoPicture(text: string) {
  const lines = text
    .split('\n')
    .map((line, i) => `<text x="300" y="${330 + i * 112}">${line}</text>`)
    .join('');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#e58a5f"/><stop offset="1" stop-color="#b9532f"/></linearGradient></defs>' +
    '<rect width="600" height="800" fill="url(#g)"/>' +
    '<g fill="#fff" font-family="-apple-system,Helvetica Neue,Arial,sans-serif" font-weight="800" ' +
    `font-size="104" text-anchor="middle" letter-spacing="-2">${lines}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function readImageSize(url: string) {
  return new Promise<{ w: number; h: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error('unreadable'));
    img.src = url;
  });
}

/**
 * The order form. On the home page it is the builder: photo, previews, cart.
 * On the checkout page it is the cart with delivery, contacts and payment.
 */
export function OrderBuilder({
  stage = 'build',
}: {
  stage?: 'build' | 'checkout';
}) {
  const router = useRouter();
  const { t, locale, money, countryName } = useI18n();
  const { config, user, token } = useSession();
  const inputRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const [photo, setPhoto] = useState<Photo | null>(null);
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [converting, setConverting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const pickId = useRef(0);
  const [orientation, setOrientation] = useState<Orientation>('PORTRAIT');
  const [led, setLed] = useState(false);
  // First the picture is built, with no prices in sight; delivery and payment come after.
  // Finished pictures wait in the cart, which outlives a reload of the page.
  const { items: cart, loaded } = useCart();
  const goTo = (next: 'build' | 'checkout') =>
    router.push(next === 'build' ? `/${locale}/constructor` : `/${locale}/checkout`);
  const [view, setView] = useState<View>(CENTER);

  const [country, setCountry] = useState('LV');
  const [locker, setLocker] = useState('');
  const [wantsPickup, setWantsPickup] = useState(false);
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [postcode, setPostcode] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  // Payment links made before the result page existed come back to the home page.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kind = params.has('paid')
      ? 'paid'
      : params.has('unpaid')
        ? 'unpaid'
        : '';
    const id = params.get(kind);
    if (kind && id) {
      router.replace(
        `/${locale}/checkout/success?${kind}=${encodeURIComponent(id)}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prefill contacts from the Google account, without overwriting typed text.
  useEffect(() => {
    if (!user) return;
    setEmail((v) => v || user.email);
    setName((v) => v || user.name || '');
  }, [user]);

  // A photo that went to the cart is still shown there, so its link is kept.
  const keptUrls = useRef(new Set<string>());
  useEffect(
    () => () => {
      if (photo && !keptUrls.current.has(photo.url))
        URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  const isPickup = country === 'LV' && wantsPickup;
  const isLocker = !isPickup && LOCKER_COUNTRIES.includes(country);
  const pricing = config.pricing;
  const shippingCents = isPickup
    ? 0
    : isLocker
      ? pricing.shipping[country as 'LV' | 'LT' | 'EE']
      : pricing.shipping.OTHER;
  const ledPrintCents = pricing.ledPrintCents ?? 7500;
  // The picture being built now.
  const printCents = led ? ledPrintCents : pricing.printCents;
  const ledCount = cart.filter((i) => i.led).length;
  const cartCents =
    cart.length * pricing.printCents +
    ledCount * (ledPrintCents - pricing.printCents);
  const totalCents = cartCents + shippingCents;

  const countries = useMemo(
    () =>
      COUNTRIES.map((code) => ({ code, label: countryName(code) })).sort(
        (a, b) => {
          const la = LOCKER_COUNTRIES.indexOf(a.code);
          const lb = LOCKER_COUNTRIES.indexOf(b.code);
          if (la !== -1 || lb !== -1)
            return (la === -1 ? 9 : la) - (lb === -1 ? 9 : lb);
          return a.label.localeCompare(b.label, locale);
        },
      ),
    [countryName, locale],
  );

  const crop = photo
    ? cropFor(view, photo.natural, aspectOf(orientation))
    : null;

  async function pick(picked: File | undefined) {
    if (!picked) return;
    const id = ++pickId.current;
    let file = picked;
    const mb = Math.round((picked.size / 1024 / 1024) * 100) / 100;
    const reject = (reason: string) =>
      logEvent('photo_rejected', {
        reason,
        type: picked.type || 'unknown',
        mb,
      });
    setError('');
    setConverting(false);
    if (
      file.size <= config.maxPhotoBytes &&
      (await isHeic(file).catch(() => false))
    ) {
      setPhoto(null);
      setRejection(null);
      setConverting(true);
      // On failure the HEIC itself goes on and is refused as an unsupported type.
      const started = Date.now();
      file = await heicToJpeg(file).catch((e) => {
        logEvent('heic_failed', { mb, text: errorText(e) });
        return picked;
      });
      if (file !== picked) {
        logEvent('heic_converted', {
          mb,
          jpegMb: Math.round((file.size / 1024 / 1024) * 100) / 100,
          ms: Date.now() - started,
        });
      }
      if (id !== pickId.current) return;
      setConverting(false);
    }
    if (id !== pickId.current) return;
    if (!ACCEPT.includes(file.type)) {
      setPhoto(null);
      setRejection({ kind: 'type' });
      reject('type');
      return;
    }
    if (file.size > config.maxPhotoBytes) {
      setPhoto(null);
      setRejection({ kind: 'big' });
      reject('big');
      return;
    }
    if (file.size < config.minPhotoBytes) {
      setPhoto(null);
      setRejection({ kind: 'small', file });
      reject('small');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const natural = await readImageSize(url);
      setRejection(null);
      setOrientation(natural.w > natural.h ? 'LANDSCAPE' : 'PORTRAIT');
      setView(CENTER);
      setPhoto({ file, url, natural });
      logEvent('photo_ready', {
        type: picked.type || 'unknown',
        mb,
        size: `${natural.w}x${natural.h}`,
      });
    } catch {
      URL.revokeObjectURL(url);
      setPhoto(null);
      setRejection({ kind: 'type' });
      reject('unreadable');
    }
  }

  // Steps of the form, once per visit and without what was typed.
  useEffect(() => {
    if (locker) logOnce('locker_chosen');
  }, [locker]);
  useEffect(() => {
    if (city || street || postcode) logOnce('address_started');
  }, [city, street, postcode]);
  // Typed by the visitor: contacts filled in from the account do not count.
  const contactTyped = useRef(false);
  const typed = () => {
    contactTyped.current = true;
    logOnce('contact_started');
  };
  useEffect(() => {
    if (!contactTyped.current) return;
    if (
      name.trim().length > 1 &&
      email.includes('@') &&
      phone.trim().length > 4
    )
      logOnce('contact_filled');
  }, [name, email, phone]);

  const openPicker = () => {
    const input = inputRef.current;
    if (!input) return;
    logOnce('pick_click');
    // An iPhone that is not offered HEIC hands over a full-size JPEG by itself.
    input.accept = (isIos() ? ACCEPT : ACCEPT_HEIC).join(',');
    input.click();
  };

  const addToCart = () => {
    if (!photo || !crop) return;
    keptUrls.current.add(photo.url);
    cartStore.add({
      file: photo.file,
      url: photo.url,
      natural: photo.natural,
      view,
      crop,
      orientation,
      led,
    });
    logEvent('cart_add', { led, count: cart.length + 1 });
    // The photo now belongs to the cart; the builder is free for the next one.
    setPhoto(null);
    setLed(false);
    setView(CENTER);
    cartStore.show(true);
  };
  const removeFromCart = (id: string) => {
    logEvent('cart_remove', { count: cart.length - 1 });
    cartStore.remove(id);
  };

  async function submit() {
    setError('');
    // What stopped the order, without the values themselves.
    const blocked = (what: string, text: string) => {
      logEvent('submit_blocked', { what });
      setError(text);
    };
    if (!cart.length) return blocked('photo', t.errPhoto);
    if (isLocker && !locker.trim()) return blocked('locker', t.errLocker);
    if (
      !isLocker &&
      !isPickup &&
      (!city.trim() || !street.trim() || !postcode.trim())
    ) {
      return blocked('address', t.errAddress);
    }
    if (name.trim().length < 2 || !email.trim() || phone.trim().length < 5) {
      return blocked('contact', t.errContact);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      return blocked('email', t.errEmail);

    const form = new FormData();
    form.append(
      'data',
      JSON.stringify({
        customerName: name,
        email: email.trim(),
        phone,
        locale,
        items: cart.map((i) => ({
          orientation: i.orientation,
          led: i.led,
          crop: i.crop,
        })),
        country,
        ...(isPickup
          ? { pickup: true }
          : isLocker
            ? { lockerName: locker }
            : { city, street, postcode }),
      }),
    );
    for (const item of cart) form.append('photo', item.file);
    const bytes = cart.reduce((sum, i) => sum + i.file.size, 0);

    setProgress(0);
    const started = Date.now();
    logEvent('order_submit', {
      mb: Math.round((bytes / 1024 / 1024) * 100) / 100,
      country,
      pickup: isPickup,
      pictures: cart.length,
      led: ledCount,
    });
    try {
      const order = await upload<CreatedOrder>('/orders', form, {
        token,
        onProgress: setProgress,
      });
      logEvent('order_sent', { code: order.code, ms: Date.now() - started });
      // The order is saved, so its pictures leave the cart.
      await cartStore.clear();
      setPhoto(null);
      // Keep the button busy until the browser leaves for the payment or result page.
      if (order.checkoutUrl) window.location.assign(order.checkoutUrl);
      else
        router.push(
          `/${locale}/checkout/success?order=${encodeURIComponent(order.id)}`,
        );
    } catch (e) {
      const err = e as ApiError;
      logEvent('order_failed', {
        code: err.code ?? errorText(e),
        status: err.status ?? 0,
        ms: Date.now() - started,
      });
      if (err.code === 'NETWORK') setError(t.errNetwork);
      else if (err.code === 'RATE_LIMITED') setError(t.errRate);
      else if (err.code === 'PHOTO_UNSUPPORTED') setError(t.badType);
      else if (err.status === 413) setError(t.tooBig);
      else setError(t.errGeneric);
      setProgress(null);
    }
  }

  const busy = progress !== null;

  if (stage === 'checkout' && !cart.length && !busy) {
    return (
      <>
        <h1 className="sectionTitle orderHead">{t.orderTitle}</h1>
        <div className="orderCard" ref={topRef}>
          {loaded && (
            <div className="drawerEmpty">
              <p>{t.cartEmpty}</p>
              <Link className="btn" href={`/${locale}/constructor`}>
                {t.uploadCta}
              </Link>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {stage === 'checkout' && (
        <h1 className="sectionTitle orderHead">{t.orderTitle}</h1>
      )}
      {stage === 'build' && !photo && (
        <h2 className="sectionTitle orderHead">{t.startTitle}</h2>
      )}
      <div className="orderCard" ref={topRef}>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT.join(',')}
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className={stage === 'build' ? 'buildStage' : 'orderGrid'}>
          {/* ── Step 1: photo ─────────────────────────────────────────── */}
          {stage === 'build' && (
            <div className="step">
              {rejection?.kind === 'small' && (
                <SmallPhotoExplainer
                  file={rejection.file}
                  minBytes={config.minPhotoBytes}
                  onPickAnother={openPicker}
                />
              )}

              {rejection && rejection.kind !== 'small' && (
                <div className="explainer" role="alert">
                  <h3>
                    {rejection.kind === 'type' ? t.badTypeTitle : t.tooBigTitle}
                  </h3>
                  <p>{rejection.kind === 'type' ? t.badType : t.tooBig}</p>
                  <button type="button" className="btn" onClick={openPicker}>
                    {t.changePhoto}
                  </button>
                </div>
              )}

              {converting && (
                <div className="dropzone converting" role="status">
                  <span className="dropIcon" aria-hidden />
                  <b>{t.converting}</b>
                  <small>{t.convertingHint}</small>
                </div>
              )}

              {!photo && !rejection && !converting && (
                <div className="start">
                  {CLIPS.PORTRAIT && (
                    <div className="startDemo" aria-hidden>
                      <HandVideo
                        clip={CLIPS.PORTRAIT}
                        photo={demoPicture(t.demoText)}
                        crop={DEMO_CROP}
                      />
                    </div>
                  )}
                  <div className="startCopy">
                    <button
                      type="button"
                      className={`dropzone compact ${dragOver ? 'over' : ''}`}
                      onClick={openPicker}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        pick(e.dataTransfer.files?.[0]);
                      }}
                    >
                      <span className="dropIcon" aria-hidden>
                        ＋
                      </span>
                      <b>{t.uploadCta}</b>
                      <small>{t.uploadHint}</small>
                    </button>
                    <div className="srcTips">
                      <div className="srcTip good">
                        <span className="srcPic" aria-hidden />
                        <span className="srcMark" aria-hidden>
                          ✓
                        </span>
                        <b>{t.tipGoodTitle}</b>
                        <small>{t.tipGoodText}</small>
                      </div>
                      <div className="srcTip bad">
                        <span className="srcPic" aria-hidden />
                        <span className="srcMark" aria-hidden>
                          ✕
                        </span>
                        <b>{t.tipBadTitle}</b>
                        <small>{t.tipBadText}</small>
                      </div>
                    </div>
                    <details className="why">
                      <summary>{t.uploadWhy}</summary>
                      <p>{t.smallExplain1}</p>
                      <p>{t.smallExplain2}</p>
                    </details>
                  </div>
                </div>
              )}

              {photo && (
                <PictureEditor
                  key={photo.url}
                  photo={photo}
                  value={{ view, orientation, led }}
                  onChange={(v) => {
                    if (v.led !== led) logEvent('led', { on: v.led });
                    setView(v.view);
                    setOrientation(v.orientation);
                    setLed(v.led);
                  }}
                  title={t.buildTitle}
                  headAction={
                    <button type="button" className="link" onClick={openPicker}>
                      {t.changePhoto}
                    </button>
                  }
                >
                  <div className="builderBuy">
                    <div className="builderPrice">
                      <span>{led ? t.sumPrintLed : t.sumPrint}</span>
                      <b>{money(printCents)}</b>
                    </div>
                    <button
                      type="button"
                      className="btn btnBlock"
                      onClick={addToCart}
                    >
                      {t.addToCart}
                    </button>
                  </div>
                </PictureEditor>
              )}
            </div>
          )}

          {/* ── Steps 2 & 3: delivery and contacts ────────────────────── */}
          {stage === 'checkout' && (
            <>
              <div className="step">
                <h3 className="stepTitle">{t.cartTitle}</h3>
                <ul className="cartList">
                  {cart.map((item) => (
                    <li key={item.id} className="recap">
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
                      <span className="recapText">
                        <b>
                          <Link href={`/${locale}/constructor/${item.id}`}>
                            {item.led ? t.sumPrintLed : t.sumPrint}
                          </Link>
                        </b>
                        <small>
                          {item.orientation === 'PORTRAIT'
                            ? t.portrait
                            : t.landscape}{' '}
                          ·{' '}
                          {money(item.led ? ledPrintCents : pricing.printCents)}
                        </small>
                      </span>
                      <button
                        type="button"
                        className="link"
                        onClick={() => removeFromCart(item.id)}
                      >
                        {t.cartRemove}
                      </button>
                    </li>
                  ))}
                </ul>
                {cart.length < MAX_PICTURES && (
                  <button
                    type="button"
                    className="cartAdd"
                    onClick={() => goTo('build')}
                  >
                    <span aria-hidden>＋</span>
                    {t.cartAdd}
                  </button>
                )}
                <h3 className="stepTitle">
                  <span className="stepNum">2</span>
                  {t.step2}
                </h3>
                <label className="field">
                  <span>{t.country}</span>
                  <select
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setLocker('');
                      logEvent('country', { country: e.target.value });
                    }}
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                {country === 'LV' ? (
                  <div className="formatRow" role="group" aria-label={t.step2}>
                    {([false, true] as const).map((own) => (
                      <button
                        key={String(own)}
                        type="button"
                        className={`format plain ${wantsPickup === own ? 'active' : ''}`}
                        aria-pressed={wantsPickup === own}
                        onClick={() => {
                          setWantsPickup(own);
                          logEvent('delivery', { pickup: own });
                        }}
                      >
                        {own ? t.shipPickup : t.shipLocker}
                        <small>
                          {own ? t.free : money(pricing.shipping.LV)}
                        </small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="shipMethod">
                    {isLocker ? t.shipLocker : t.shipAddress} ·{' '}
                    <b>{money(shippingCents)}</b>
                  </p>
                )}

                {isPickup ? (
                  <p className="tip">
                    {config.pickupAddress ? (
                      <>
                        {t.pickupAt}: <b>{config.pickupAddress}</b>
                      </>
                    ) : (
                      t.pickupLater
                    )}{' '}
                    {t.pickupReady}
                  </p>
                ) : isLocker ? (
                  <LockerPicker
                    country={country}
                    value={locker}
                    onChange={setLocker}
                  />
                ) : (
                  <>
                    <label className="field">
                      <span>{t.city}</span>
                      <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        autoComplete="address-level2"
                        maxLength={120}
                      />
                    </label>
                    <label className="field">
                      <span>{t.street}</span>
                      <input
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        autoComplete="street-address"
                        maxLength={200}
                      />
                    </label>
                    <label className="field">
                      <span>{t.postcode}</span>
                      <input
                        value={postcode}
                        onChange={(e) => setPostcode(e.target.value)}
                        autoComplete="postal-code"
                        maxLength={20}
                      />
                    </label>
                  </>
                )}
              </div>
              <div className="step">
                <h3 className="stepTitle">
                  <span className="stepNum">3</span>
                  {t.step3}
                </h3>
                {user ? (
                  <p className="tip">
                    {t.signedInAs} <b>{user.email}</b>
                  </p>
                ) : (
                  <div className="signInHint">
                    <GoogleSignIn locale={locale} />
                    <span>{t.signInHint}</span>
                  </div>
                )}
                <label className="field">
                  <span>{t.name}</span>
                  <input
                    value={name}
                    onChange={(e) => (typed(), setName(e.target.value))}
                    autoComplete="name"
                    maxLength={120}
                  />
                </label>
                <div className="fieldRow">
                  <label className="field">
                    <span>{t.email}</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => (typed(), setEmail(e.target.value))}
                      autoComplete="email"
                      maxLength={200}
                    />
                  </label>
                  <label className="field">
                    <span>{t.phone}</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => (typed(), setPhone(e.target.value))}
                      autoComplete="tel"
                      maxLength={30}
                      placeholder="+371"
                    />
                  </label>
                </div>

                <div className="summary">
                  <div>
                    <span>
                      {t.sumPrint}
                      {cart.length > 1 && ` × ${cart.length}`}
                    </span>
                    <span>{money(cart.length * pricing.printCents)}</span>
                  </div>
                  {ledCount > 0 && (
                    <div>
                      <span>
                        {t.ledOn}
                        {ledCount > 1 && ` × ${ledCount}`}
                      </span>
                      <span>
                        {money(ledCount * (ledPrintCents - pricing.printCents))}
                      </span>
                    </div>
                  )}
                  <div>
                    <span>{isPickup ? t.shipPickup : t.sumShipping}</span>
                    <span>{isPickup ? t.free : money(shippingCents)}</span>
                  </div>
                  <div className="total">
                    <span>{t.sumTotal}</span>
                    <span>{money(totalCents)}</span>
                  </div>
                </div>

                {error && (
                  <p className="formError" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  className="btn btnBlock"
                  onClick={submit}
                  disabled={busy}
                >
                  {busy
                    ? `${t.submitting} ${Math.round((progress ?? 0) * 100)}%`
                    : t.submit}
                </button>
                {busy && (
                  <div className="progress" aria-hidden>
                    <div style={{ width: `${(progress ?? 0) * 100}%` }} />
                  </div>
                )}
                <p className="payNote">{t.payNote}</p>
                <p className="consent">{t.consent}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
