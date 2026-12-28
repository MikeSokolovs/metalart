export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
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
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? `Ошибка ${res.status}`);
  }
  return body as T;
}

export interface Pricing {
  printCents: number;
  ledPrintCents: number;
  shipping: { LV: number; LT: number; EE: number; OTHER: number };
}

export interface PublicConfig {
  googleClientId: string;
  devLogin: boolean;
  pricing: Pricing;
}

export const DEFAULT_CONFIG: PublicConfig = {
  googleClientId: '',
  devLogin: false,
  pricing: { printCents: 4500, ledPrintCents: 7500, shipping: { LV: 500, LT: 800, EE: 800, OTHER: 1000 } },
};

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  isAdmin: boolean;
}

export type OrderStatus = 'NEW' | 'IN_PRODUCTION' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUNDED';

export interface OrderPicture {
  position: number;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
  priceCents: number;
  lowResolution: boolean;
  photoOriginalName: string;
  photoBytes: number;
  photoWidth: number;
  photoHeight: number;
  cropPixels: { left: number; top: number; width: number; height: number };
  previewUrl: string;
  originalUrl: string;
  printUrl: string;
}

export interface AdminOrder {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerName: string;
  email: string;
  phone: string;
  locale: string;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  photoOriginalName: string;
  photoMime: string;
  photoBytes: number;
  photoWidth: number;
  photoHeight: number;
  lowResolution: boolean;
  led: boolean;
  cropPixels: { left: number; top: number; width: number; height: number };
  country: string;
  deliveryMethod: 'OMNIVA_LOCKER' | 'ADDRESS' | 'PICKUP';
  lockerName: string | null;
  city: string | null;
  street: string | null;
  postcode: string | null;
  priceCents: number;
  shippingCents: number;
  totalCents: number;
  paidAt: string | null;
  invoiceCode: string | null;
  invoiceUrl: string | null;
  trackingNumber: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  previewUrl: string;
  originalUrl: string;
  printUrl: string;
  /** Every picture of the order, the first one included. */
  pictures: OrderPicture[];
  account?: { email: string; name: string | null } | null;
}

export interface OrderList {
  items: AdminOrder[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<OrderStatus, number>;
}

export const STATUSES: OrderStatus[] = ['NEW', 'IN_PRODUCTION', 'SHIPPED', 'COMPLETED', 'CANCELLED'];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  NEW: 'Новый',
  IN_PRODUCTION: 'В производстве',
  SHIPPED: 'Отправлен',
  COMPLETED: 'Выполнен',
  CANCELLED: 'Отменён',
};

/** A picked-up order is not shipped: the same step means it is waiting for the customer. */
export const statusLabel = (s: OrderStatus, o: Pick<AdminOrder, 'deliveryMethod'>) =>
  s === 'SHIPPED' && o.deliveryMethod === 'PICKUP' ? 'Готов к выдаче' : STATUS_LABEL[s];

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  UNPAID: 'Не оплачен',
  PAID: 'Оплачен',
  REFUNDED: 'Возврат',
};

export const money = (cents: number) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );

const regions = new Intl.DisplayNames(['ru'], { type: 'region' });
export const countryName = (code: string) => regions.of(code) ?? code;
