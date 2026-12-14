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
        <h1>Цены</h1>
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
    </>
  );
}
