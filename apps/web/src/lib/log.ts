import { API_URL } from './api';

/** Lives in memory only: a new page load is a new visit, nobody is tracked between them. */
const visit = Math.random().toString(36).slice(2, 8).padEnd(6, '0');

type Data = Record<string, string | number | boolean | undefined>;

/** Reports a step or a failure to the API log. Never send names, contacts or file names. */
export function logEvent(event: string, data: Data = {}) {
  if (typeof window === 'undefined') return;
  fetch(`${API_URL}/api/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visit, event, data }),
    // Lets the last event leave while the browser goes to the payment page.
    keepalive: true,
  }).catch(() => undefined);
}

const sent = new Set<string>();

/** For steps that matter once per visit: the first field filled, a block first seen. */
export function logOnce(event: string, data: Data = {}, key = event) {
  if (sent.has(key)) return;
  sent.add(key);
  logEvent(event, data);
}

export const errorText = (e: unknown) =>
  (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300);

let errorsLeft = 5;

/** Uncaught errors of the page; a few per visit are enough to see the problem. */
export function watchErrors() {
  const report = (text: string, where: string) => {
    if (errorsLeft-- > 0) logEvent('js_error', { text: text.slice(0, 300), where });
  };
  const onError = (e: ErrorEvent) =>
    report(e.message, `${e.filename.split('/').pop() ?? ''}:${e.lineno}:${e.colno}`);
  const onRejection = (e: PromiseRejectionEvent) => report(errorText(e.reason), 'promise');
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
