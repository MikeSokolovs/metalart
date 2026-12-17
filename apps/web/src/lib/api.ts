export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

function toError(status: number, body: unknown) {
  const b = (body ?? {}) as { code?: string; message?: string | string[] };
  const message = Array.isArray(b.message) ? b.message.join(', ') : b.message;
  return new ApiError(status, b.code, message ?? `Request failed (${status})`);
}

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw toError(res.status, body);
  return body as T;
}

/** Multipart upload with progress (fetch cannot report upload progress). */
export function upload<T>(
  path: string,
  form: FormData,
  opts: { token?: string | null; onProgress?: (fraction: number) => void } = {},
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api${path}`);
    if (opts.token) xhr.setRequestHeader('Authorization', `Bearer ${opts.token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.(e.loaded / e.total);
    };
    xhr.onerror = () => reject(new ApiError(0, 'NETWORK', 'Network error'));
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else reject(toError(xhr.status, body));
    };
    xhr.send(form);
  });
}

export interface Pricing {
  printCents: number;
  ledPrintCents: number;
  shipping: { LV: number; LT: number; EE: number; OTHER: number };
}

export interface Seller {
  name: string;
  regNo: string;
  address: string;
  vatNo: string;
}

export interface PublicConfig {
  seller?: Seller;
  googleClientId: string;
  devLogin: boolean;
  pricing: Pricing;
  /** Where orders are collected; empty until set in the admin panel. */
  pickupAddress?: string;
  minPhotoBytes: number;
  maxPhotoBytes: number;
  recommendedShortSide: number;
  recommendedLongSide: number;
}

export const DEFAULT_CONFIG: PublicConfig = {
  googleClientId: '',
  devLogin: false,
  pricing: { printCents: 4500, ledPrintCents: 7500, shipping: { LV: 500, LT: 800, EE: 800, OTHER: 1000 } },
  minPhotoBytes: 1 * 1024 * 1024,
  maxPhotoBytes: 40 * 1024 * 1024,
  recommendedShortSide: 2000,
  recommendedLongSide: 3000,
};

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  isAdmin: boolean;
}

export type OrderStatus =
  | 'NEW'
  | 'IN_PRODUCTION'
  | 'SHIPPED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CustomerOrder {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  /** PDF invoice, once the order is paid. */
  invoiceUrl: string | null;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
  country: string;
  deliveryMethod: 'OMNIVA_LOCKER' | 'ADDRESS' | 'PICKUP';
  lockerName: string | null;
  priceCents: number;
  shippingCents: number;
  totalCents: number;
  trackingNumber: string | null;
  createdAt: string;
  previewUrl: string;
}

/** What POST /orders returns: the order plus a Stripe payment page, if payments are on. */
export type CreatedOrder = CustomerOrder & { checkoutUrl: string | null };

export const LOCKER_COUNTRIES = ['LV', 'LT', 'EE'];

export const COUNTRIES = [
  'LV', 'LT', 'EE', 'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'ES', 'FI',
  'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LU', 'MC', 'MD', 'ME',
  'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK', 'SM', 'TR',
  'UA', 'VA',
];
