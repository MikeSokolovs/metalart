'use client';

import { useEffect, useState } from 'react';
import { Pricing, api } from '../../lib/api';
import { useSession } from '../../lib/session';

const FIELDS = [
  ['print', 'Картина 30 × 40 см'],
  ['led', 'Картина 30 × 40 см с LED-подсветкой'],
  ['LV', 'Доставка: Латвия (пакомат)'],
  ['LT', 'Доставка: Литва (пакомат)'],
  ['EE', 'Доставка: Эстония (пакомат)'],
  ['OTHER', 'Доставка: остальная Европа (курьер)'],
] as const;

type Key = (typeof FIELDS)[number][0];

const toEuros = (cents: number) => (cents / 100).toFixed(2);

const SELLER_FIELDS = [
  ['name', 'Имя и фамилия или название'],
  ['regNo', 'Регистрационный номер налогоплательщика'],
  ['address', 'Адрес'],
  ['vatNo', 'Номер плательщика НДС (пусто, если не плательщик)'],
  ['iban', 'Счёт IBAN (необязательно)'],
] as const;

type Seller = Record<(typeof SELLER_FIELDS)[number][0], string>;

function SellerCard() {
  const { token } = useSession();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    api<Seller>('/admin/settings/seller', { token })
      .then(setSeller)
      .catch((e: Error) => setError(e.message));
  }, [token]);

  async function save() {
    if (!seller) return;
    setError('');
    setState('saving');
    try {
      setSeller(await api<Seller>('/admin/settings/seller', { method: 'PUT', token, body: seller }));
      setState('saved');
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  }

  return (
    <section className="card narrow sellerCard">
      <h2 className="cardTitle">Реквизиты продавца</h2>
      <p className="muted">
        Печатаются в счёте, который клиент получает после оплаты. Изменения применяются к счетам,
        открытым после сохранения.
      </p>
      {seller &&
        SELLER_FIELDS.map(([key, label]) => (
          <label key={key} className="field">
            <span>{label}</span>
            <input
              value={seller[key]}
              onChange={(e) => {
                setSeller({ ...seller, [key]: e.target.value });
                setState('idle');
              }}
            />
          </label>
        ))}
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={save} disabled={!seller || state === 'saving'}>
          {state === 'saving' ? 'Сохраняем…' : 'Сохранить'}
        </button>
        {state === 'saved' && <span className="ok">Сохранено</span>}
      </div>
    </section>
  );
}

function PickupCard() {
  const { token } = useSession();
  const [address, setAddress] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ pickupAddress: string }>('/config')
      .then((c) => setAddress(c.pickupAddress))
      .catch((e: Error) => setError(e.message));
  }, []);

  async function save() {
    setError('');
    setState('saving');
    try {
      const saved = await api<{ address: string }>('/admin/settings/pickup', {
        method: 'PUT',
        token,
        body: { address },
      });
      setAddress(saved.address);
      setState('saved');
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  }

  return (
    <section className="card narrow sellerCard">
      <h2 className="cardTitle">Самовывоз</h2>
      <p className="muted">
        Адрес и время выдачи видны на сайте и в письмах клиенту. Если поле пустое, клиент увидит,
        что место и время согласуете по телефону или email.
      </p>
      {address !== null && (
        <label className="field">
          <span>Адрес и время выдачи</span>
          <input
            value={address}
            maxLength={300}
            onChange={(e) => {
              setAddress(e.target.value);
              setState('idle');
            }}
          />
        </label>
      )}
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button
          type="button"
          className="btn"
          onClick={save}
          disabled={address === null || state === 'saving'}
        >
          {state === 'saving' ? 'Сохраняем…' : 'Сохранить'}
        </button>
        {state === 'saved' && <span className="ok">Сохранено</span>}
      </div>
    </section>
  );
}

export default function SettingsPage() {
  const { token, config } = useSession();
  const [values, setValues] = useState<Record<Key, string> | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ pricing: Pricing }>('/config')
      .then(({ pricing: p }) =>
        setValues({
          print: toEuros(p.printCents),
          led: toEuros(p.ledPrintCents ?? 7500),
          LV: toEuros(p.shipping.LV),
          LT: toEuros(p.shipping.LT),
          EE: toEuros(p.shipping.EE),
          OTHER: toEuros(p.shipping.OTHER),
        }),
      )
      .catch((e: Error) => setError(e.message));
  }, [config]);

  async function save() {
    if (!values) return;
    const cents = {} as Record<Key, number>;
    for (const [key, label] of FIELDS) {
      const n = Math.round(Number(values[key].replace(',', '.')) * 100);
      if (!Number.isFinite(n) || n < 0) {
        setError(`Проверь цену: «${label}»`);
        return;
      }
      cents[key] = n;
    }
    setError('');
    setState('saving');
    try {
      await api('/admin/settings/pricing', {
        method: 'PUT',
        token,
        body: {
          printCents: cents.print,
          ledPrintCents: cents.led,
          shipping: { LV: cents.LV, LT: cents.LT, EE: cents.EE, OTHER: cents.OTHER },
        },
      });
      setState('saved');
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  }

  return (
    <>
      <div className="pageHead">
        <h1>Цены и реквизиты</h1>
      </div>
      <section className="card narrow">
        <p className="muted">
          Цены в евро. Изменения сразу видны на сайте и применяются к новым заказам.
          Оформленные заказы не меняются.
        </p>
        {values &&
          FIELDS.map(([key, label]) => (
            <label key={key} className="field priceField">
              <span>{label}</span>
              <div className="euro">
                <input
                  inputMode="decimal"
                  value={values[key]}
                  onChange={(e) => {
                    setValues({ ...values, [key]: e.target.value });
                    setState('idle');
                  }}
                />
                <span>€</span>
              </div>
            </label>
          ))}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={save} disabled={!values || state === 'saving'}>
            {state === 'saving' ? 'Сохраняем…' : 'Сохранить'}
          </button>
          {state === 'saved' && <span className="ok">Сохранено</span>}
        </div>
      </section>
      <PickupCard />
      <SellerCard />
    </>
  );
}
