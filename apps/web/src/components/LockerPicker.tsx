'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface Locker {
  name: string;
  address: string;
  zip: string;
}

const fold = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function LockerPicker({
  country,
  value,
  onChange,
}: {
  country: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const [lockers, setLockers] = useState<Locker[] | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLockers(null);
    setQuery('');
    api<Locker[]>(`/omniva/lockers?country=${country}`)
      .then((l) => !cancelled && setLockers(l))
      .catch(() => !cancelled && setLockers([]));
    return () => {
      cancelled = true;
    };
  }, [country]);

  const matches = useMemo(() => {
    const q = fold(query.trim());
    if (!lockers || q.length < 2) return [];
    return lockers
      .filter((l) => fold(`${l.name} ${l.address}`).includes(q))
      .slice(0, 40);
  }, [lockers, query]);

  // Omniva's list is unavailable: let the customer type the locker by hand.
  if (lockers && lockers.length === 0) {
    return (
      <label className="field">
        <span>{t.lockerManual}</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={200} />
      </label>
    );
  }

  if (value) {
    return (
      <div className="field">
        <span>{t.lockerChosen}</span>
        <div className="lockerChosen">
          <b>{value}</b>
          <button type="button" className="link" onClick={() => onChange('')}>
            {t.lockerChange}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="field">
      <label htmlFor="locker-search">{t.lockerSearch}</label>
      <input
        id="locker-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.lockerPlaceholder}
        autoComplete="off"
        disabled={!lockers}
      />
      {query.trim().length >= 2 && (
        <ul className="lockerList">
          {matches.length === 0 && <li className="lockerEmpty">{t.lockerNone}</li>}
          {matches.map((l) => (
            <li key={`${l.zip}-${l.name}`}>
              <button type="button" onClick={() => onChange(`${l.name} — ${l.address}`)}>
                <b>{l.name}</b>
                <small>{l.address}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
