import { resolve } from 'node:path';

const list = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

export const config = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-secret',
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  adminEmails: list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  corsOrigins: list(process.env.CORS_ORIGINS),
  uploadDir: resolve(process.env.UPLOAD_DIR ?? './data/uploads'),
  publicApiUrl: (
    process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`
  ).replace(/\/$/, ''),
  /** Storefront origin: Stripe sends the customer back here after payment. */
  siteUrl: (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  /** Online payment is off until the secret key is set. */
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  /** Order letters go through Amazon SES; off until the access key is set. */
  sesRegion: process.env.SES_REGION ?? 'eu-west-1',
  sesAccessKeyId: process.env.SES_ACCESS_KEY_ID ?? '',
  sesSecretAccessKey: process.env.SES_SECRET_ACCESS_KEY ?? '',
  mailFrom: process.env.MAIL_FROM ?? 'MetālaBilde <no-reply@metalabilde.lv>',
  /**
   * Who always gets paid-order notices and contact form messages. Defaults to the admins.
   * Other admins can subscribe to order notices in the admin panel.
   */
  notifyEmails: list(process.env.ORDER_NOTIFY_EMAILS ?? process.env.ADMIN_EMAILS),
  adminUrl: (process.env.ADMIN_URL ?? '').replace(/\/$/, ''),
  // Never honoured in production, whatever the env says.
  devLogin: !isProd && process.env.DEV_LOGIN === 'true',

  /** Photos smaller than this are rejected: too little detail for a 30x40 cm print. */
  minPhotoBytes: 1 * 1024 * 1024,
  maxPhotoBytes: 40 * 1024 * 1024,
  /** Recommended pixels on the short / long side of the printed area. */
  recommendedShortSide: 2000,
  recommendedLongSide: 3000,
};

export const isAdminEmail = (email: string) =>
  config.adminEmails.includes(email.toLowerCase());

export const isNotifyEmail = (email: string) =>
  config.notifyEmails.some((e) => e.toLowerCase() === email.toLowerCase());
