'use client';

import { FormEvent, useEffect, useState } from 'react';
import { ApiError, api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';

/** Questions go to the shop's mailbox; the shop replies to the given email. */
export function ContactForm() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setEmail((v) => v || user.email);
    setName((v) => v || user.name || '');
  }, [user]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2 || message.trim().length < 5 || !email.trim()) {
      return setError(t.contactErrFields);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError(t.errEmail);
    setState('busy');
    try {
      await api('/contact', {
        body: { name, email: email.trim(), message, locale, website },
      });
      setState('done');
      setMessage('');
    } catch (err) {
      const code = (err as ApiError).code;
      setError(
        code === 'RATE_LIMITED' ? t.contactErrRate : code === 'NETWORK' ? t.errNetwork : t.contactErr,
      );
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <div className="card contactForm contactDone" role="status">
        <div className="doneCheck" aria-hidden>
          ✓
        </div>
        <p>{t.contactDone}</p>
      </div>
    );
  }

  return (
    <form className="card contactForm" onSubmit={submit} noValidate>
      <div className="fieldRow">
        <label className="field">
          <span>{t.name}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
        </label>
        <label className="field">
          <span>{t.email}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} />
        </label>
      </div>
      <label className="field">
        <span>{t.contactMessage}</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={4000} />
      </label>
      {/* Honeypot for bots: hidden from people and from assistive technology. */}
      <input
        className="hp"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
      />
      {error && (
        <p className="formError" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={state === 'busy'}>
        {state === 'busy' ? t.contactSending : t.contactSend}
      </button>
    </form>
  );
}
