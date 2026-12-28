'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  COUNTRIES,
  CreatedOrder,
  CustomerOrder,
  LOCKER_COUNTRIES,
  api,
  upload,
} from '../lib/api';
import { heicToJpeg, isHeic, isIos } from '../lib/heic';
import { errorText, logEvent, logOnce } from '../lib/log';
import { ScenePreview } from './ScenePreview';
import { track } from './Analytics';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { Cropper, MAX_ZOOM, View, cropFor } from './Cropper';
import { GoogleSignIn } from './GoogleSignIn';
import { LockerPicker } from './LockerPicker';
import { SmallPhotoExplainer } from './SmallPhotoExplainer';

type Orientation = 'PORTRAIT' | 'LANDSCAPE';
type Rejection = { kind: 'small'; file: File } | { kind: 'type' } | { kind: 'big' };

interface Photo {
  file: File;
  url: string;
  natural: { w: number; h: number };
}

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
// The type alone is not enough: Windows does not know it and greys the files out.
const ACCEPT_HEIC = [...ACCEPT, 'image/heic', 'image/heif', '.heic', '.heif'];
const CENTER: View = { cx: 0.5, cy: 0.5, zoom: 1 };
const aspectOf = (o: Orientation) => (o === 'PORTRAIT' ? 3 / 4 : 4 / 3);

function readImageSize(url: string) {
  return new Promise<{ w: number; h: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error('unreadable'));
    img.src = url;
  });
}

export function OrderBuilder() {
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
  const [done, setDone] = useState<CustomerOrder | null>(null);
  const [paying, setPaying] = useState(false);

  // Back from the Stripe page: show the order with its real payment state.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('paid') ?? params.get('unpaid');
    if (!id) return;
    api<CustomerOrder>(`/orders/${encodeURIComponent(id)}/payment`)
      .then((order) => {
        setDone(order);
        logEvent(params.has('paid') ? 'back_paid' : 'back_unpaid', {
          code: order.code,
          payment: order.paymentStatus,
        });
        if (params.has('paid') && order.paymentStatus === 'PAID') {
          track('purchase', {
            transaction_id: order.code,
            value: order.totalCents / 100,
            currency: 'EUR',
          });
        }
        window.history.replaceState(null, '', `${window.location.pathname}#order`);
        topRef.current?.scrollIntoView({ block: 'start' });
      })
      .catch(() => undefined);
  }, []);

  async function pay(orderId: string) {
    setError('');
    setPaying(true);
    try {
      const { url } = await api<{ url: string }>(`/orders/${orderId}/checkout`, {
        method: 'POST',
      });
      window.location.assign(url);
    } catch {
      setError(t.errPay);
      setPaying(false);
    }
  }

  // Prefill contacts from the Google account, without overwriting typed text.
  useEffect(() => {
    if (!user) return;
    setEmail((v) => v || user.email);
    setName((v) => v || user.name || '');
  }, [user]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const isPickup = country === 'LV' && wantsPickup;
  const isLocker = !isPickup && LOCKER_COUNTRIES.includes(country);
  const pricing = config.pricing;
  const shippingCents = isPickup
    ? 0
    : isLocker
      ? pricing.shipping[country as 'LV' | 'LT' | 'EE']
      : pricing.shipping.OTHER;
  const ledPrintCents = pricing.ledPrintCents ?? 7500;
  const printCents = led ? ledPrintCents : pricing.printCents;
  const totalCents = printCents + shippingCents;

  const countries = useMemo(
    () =>
      COUNTRIES.map((code) => ({ code, label: countryName(code) })).sort((a, b) => {
        const la = LOCKER_COUNTRIES.indexOf(a.code);
        const lb = LOCKER_COUNTRIES.indexOf(b.code);
        if (la !== -1 || lb !== -1) return (la === -1 ? 9 : la) - (lb === -1 ? 9 : lb);
        return a.label.localeCompare(b.label, locale);
      }),
    [countryName, locale],
  );

  const crop = photo ? cropFor(view, photo.natural, aspectOf(orientation)) : null;
  const quality = useMemo(() => {
    if (!photo || !crop) return null;
    const short = Math.min(crop.w * photo.natural.w, crop.h * photo.natural.h);
    const dpi = short / (30 / 2.54);
    return dpi >= 170 ? 'great' : dpi >= 120 ? 'ok' : 'low';
  }, [photo, crop]);

  async function pick(picked: File | undefined) {
    if (!picked) return;
    const id = ++pickId.current;
    let file = picked;
    const mb = Math.round((picked.size / 1024 / 1024) * 100) / 100;
    const reject = (reason: string) =>
      logEvent('photo_rejected', { reason, type: picked.type || 'unknown', mb });
    setError('');
    setConverting(false);
    if (file.size <= config.maxPhotoBytes && (await isHeic(file).catch(() => false))) {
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
      logEvent('photo_ready', { type: picked.type || 'unknown', mb, size: `${natural.w}x${natural.h}` });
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
    if (name.trim().length > 1 && email.includes('@') && phone.trim().length > 4) logOnce('contact_filled');
  }, [name, email, phone]);

  const openPicker = () => {
    const input = inputRef.current;
    if (!input) return;
    logOnce('pick_click');
    // An iPhone that is not offered HEIC hands over a full-size JPEG by itself.
    input.accept = (isIos() ? ACCEPT : ACCEPT_HEIC).join(',');
    input.click();
  };

  async function submit() {
    setError('');
    // What stopped the order, without the values themselves.
    const blocked = (what: string, text: string) => {
      logEvent('submit_blocked', { what });
      setError(text);
    };
    if (!photo || !crop) return blocked('photo', t.errPhoto);
    if (isLocker && !locker.trim()) return blocked('locker', t.errLocker);
    if (!isLocker && !isPickup && (!city.trim() || !street.trim() || !postcode.trim())) {
      return blocked('address', t.errAddress);
    }
    if (name.trim().length < 2 || !email.trim() || phone.trim().length < 5) {
      return blocked('contact', t.errContact);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return blocked('email', t.errEmail);

    const form = new FormData();
    form.append(
      'data',
      JSON.stringify({
        customerName: name,
        email: email.trim(),
        phone,
        locale,
        orientation,
        led,
        crop,
        country,
        ...(isPickup
          ? { pickup: true }
          : isLocker
            ? { lockerName: locker }
            : { city, street, postcode }),
      }),
    );
    form.append('photo', photo.file);

    setProgress(0);
    const started = Date.now();
    logEvent('order_submit', { mb: Math.round((photo.file.size / 1024 / 1024) * 100) / 100, country, pickup: isPickup, led });
    try {
      const order = await upload<CreatedOrder>('/orders', form, {
        token,
        onProgress: setProgress,
      });
      logEvent('order_sent', { code: order.code, ms: Date.now() - started });
      if (order.checkoutUrl) {
        // Keep the button busy until the browser leaves for the payment page.
        window.location.assign(order.checkoutUrl);
        return;
      }
      setProgress(null);
      setDone(order);
      setPhoto(null);
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      const err = e as ApiError;
      logEvent('order_failed', {
        code: err.code ?? errorText(e),
        status: err.status ?? 0,
        ms: Date.now() - started,
      });
      if (err.code === 'PHOTO_TOO_SMALL') {
        setRejection({ kind: 'small', file: photo.file });
        setPhoto(null);
      } else if (err.code === 'NETWORK') setError(t.errNetwork);
      else if (err.code === 'RATE_LIMITED') setError(t.errRate);
      else if (err.code === 'PHOTO_UNSUPPORTED') setError(t.badType);
      else if (err.status === 413) setError(t.tooBig);
      else setError(t.errGeneric);
      setProgress(null);
    }
  }

  if (done) {
    const paid = done.paymentStatus === 'PAID';
    return (
      <div className="orderCard done" ref={topRef}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="donePreview" src={done.previewUrl} alt="" />
        <div>
          {paid && (
            <div className="doneCheck" aria-hidden>
              ✓
            </div>
          )}
          <h3>{paid ? t.paidTitle : t.doneTitle}</h3>
          <p>{paid ? t.paidText : t.doneText}</p>
          <p className="doneNumber">
            {t.doneNumber}: <b>{done.code}</b> · {t.sumTotal}:{' '}
            <b>{money(done.totalCents)}</b>
          </p>
          {done.invoiceUrl && (
            <p>
              <a className="invoiceLink" href={done.invoiceUrl} target="_blank" rel="noreferrer">
                {t.invoice}
              </a>
            </p>
          )}
          {error && <p className="formError">{error}</p>}
          <div className="doneActions">
            {done.paymentStatus === 'UNPAID' && done.status !== 'CANCELLED' && (
              <button type="button" className="btn" onClick={() => pay(done.id)} disabled={paying}>
                {t.payNow} {money(done.totalCents)}
              </button>
            )}
            <button
              type="button"
              className="btn btnGhost"
              onClick={() => {
                setError('');
                setDone(null);
              }}
            >
              {t.doneAgain}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const busy = progress !== null;

  return (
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
      <div className="orderGrid">
        {/* ── Step 1: photo ─────────────────────────────────────────── */}
        <div className="step">
          <h3 className="stepTitle">
            <span className="stepNum">1</span>
            {t.step1}
          </h3>

          {rejection?.kind === 'small' && (
            <SmallPhotoExplainer
              file={rejection.file}
              minBytes={config.minPhotoBytes}
              onPickAnother={openPicker}
            />
          )}

          {rejection && rejection.kind !== 'small' && (
            <div className="explainer" role="alert">
              <h3>{rejection.kind === 'type' ? t.badTypeTitle : t.tooBigTitle}</h3>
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
            <>
              <button
                type="button"
                className={`dropzone ${dragOver ? 'over' : ''}`}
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
              <p className="tip">{t.uploadTip}</p>
              <details className="why">
                <summary>{t.uploadWhy}</summary>
                <p>{t.smallExplain1}</p>
                <p>{t.smallExplain2}</p>
              </details>
            </>
          )}

          {photo && (
            <>
              <ScenePreview
                src={photo.url}
                crop={crop}
                orientation={orientation}
                led={led}
                main={
                  <div className={`cropWrap ${orientation === 'PORTRAIT' ? 'portrait' : ''}`}>
                    <Cropper
                      src={photo.url}
                      natural={photo.natural}
                      aspect={aspectOf(orientation)}
                      view={view}
                      onChange={setView}
                    />
                  </div>
                }
                mainHint={t.cropHint}
                mainLabel={t.vizPhoto}
                hint={t.vizHint}
                ledNote={t.vizLedNote}
                videoLabel={t.vizVideo}
                prevLabel={t.vizPrev}
                nextLabel={t.vizNext}
              />

              <div className="formatRow" role="group" aria-label={t.orientation}>
                {(['PORTRAIT', 'LANDSCAPE'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={`format ${orientation === o ? 'active' : ''}`}
                    aria-pressed={orientation === o}
                    onClick={() => {
                      setOrientation(o);
                      setView(CENTER);
                    }}
                  >
                    <span className={`shape ${o === 'PORTRAIT' ? 'p' : 'l'}`} aria-hidden />
                    {o === 'PORTRAIT' ? t.portrait : t.landscape}
                    <small>{o === 'PORTRAIT' ? '30 × 40' : '40 × 30'} cm</small>
                  </button>
                ))}
              </div>

              <label className="zoomRow">
                <span>{t.zoom}</span>
                <input
                  type="range"
                  min={1}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={view.zoom}
                  onChange={(e) => setView({ ...view, zoom: Number(e.target.value) })}
                />
                <button type="button" className="link" onClick={() => setView(CENTER)}>
                  {t.resetCrop}
                </button>
              </label>

              {quality && (
                <div className={`quality ${quality}`}>
                  <b>
                    {quality === 'great'
                      ? t.qualityGreat
                      : quality === 'ok'
                        ? t.qualityOk
                        : t.qualityLow}
                  </b>
                  {quality === 'low' && <span>{t.qualityLowHint}</span>}
                </div>
              )}

              <button type="button" className="link" onClick={openPicker}>
                {t.changePhoto}
              </button>
            </>
          )}
        </div>

        {/* ── Steps 2 & 3: delivery and contacts ────────────────────── */}
        <div className="step">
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
                  <small>{own ? t.free : money(pricing.shipping.LV)}</small>
                </button>
              ))}
            </div>
          ) : (
            <p className="shipMethod">
              {isLocker ? t.shipLocker : t.shipAddress} · <b>{money(shippingCents)}</b>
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
            <LockerPicker country={country} value={locker} onChange={setLocker} />
          ) : (
            <>
              <label className="field">
                <span>{t.city}</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" maxLength={120} />
              </label>
              <label className="field">
                <span>{t.street}</span>
                <input value={street} onChange={(e) => setStreet(e.target.value)} autoComplete="street-address" maxLength={200} />
              </label>
              <label className="field">
                <span>{t.postcode}</span>
                <input value={postcode} onChange={(e) => setPostcode(e.target.value)} autoComplete="postal-code" maxLength={20} />
              </label>
            </>
          )}

          <h3 className="stepTitle second">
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
            <input value={name} onChange={(e) => (typed(), setName(e.target.value))} autoComplete="name" maxLength={120} />
          </label>
          <div className="fieldRow">
            <label className="field">
              <span>{t.email}</span>
              <input type="email" value={email} onChange={(e) => (typed(), setEmail(e.target.value))} autoComplete="email" maxLength={200} />
            </label>
            <label className="field">
              <span>{t.phone}</span>
              <input type="tel" value={phone} onChange={(e) => (typed(), setPhone(e.target.value))} autoComplete="tel" maxLength={30} placeholder="+371" />
            </label>
          </div>

          <div className="ledBlock">
            <span className="ledLabel">{t.ledLabel}</span>
            <div className="formatRow" role="group" aria-label={t.ledLabel}>
              {([false, true] as const).map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  className={`format ${led === on ? 'active' : ''}`}
                  aria-pressed={led === on}
                  onClick={() => {
                    setLed(on);
                    logEvent('led', { on });
                  }}
                >
                  <span className={`shape p ${on ? 'glow' : ''}`} aria-hidden />
                  {on ? t.ledOn : t.ledOff}
                  <small>
                    {money(on ? ledPrintCents : pricing.printCents)}
                    {on ? ` · ${t.ledOnNote}` : ''}
                  </small>
                </button>
              ))}
            </div>
          </div>

          <div className="summary">
            <div>
              <span>{led ? t.sumPrintLed : t.sumPrint}</span>
              <span>{money(printCents)}</span>
            </div>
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

          <button type="button" className="btn btnBlock" onClick={submit} disabled={busy}>
            {busy ? `${t.submitting} ${Math.round((progress ?? 0) * 100)}%` : t.submit}
          </button>
          {busy && (
            <div className="progress" aria-hidden>
              <div style={{ width: `${(progress ?? 0) * 100}%` }} />
            </div>
          )}
          <p className="payNote">{t.payNote}</p>
          <p className="consent">{t.consent}</p>
        </div>
      </div>
    </div>
  );
}
