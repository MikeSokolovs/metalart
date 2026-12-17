# MetālaBilde

Photo prints on aluminium (30 × 40 cm): storefront, admin panel and API in one Nx monorepo.

| App | Path | Stack | Local URL |
| --- | --- | --- | --- |
| Storefront | `apps/web` | Next.js | http://localhost:3000 |
| Admin panel | `apps/admin` | Next.js | http://localhost:3001 |
| API | `apps/api` | NestJS, Prisma, PostgreSQL, sharp | http://localhost:4000/api |

## How it works

- A customer uploads a photo (JPG/HEIC/PNG/WebP, **at least 1 MB**; HEIC is converted to JPG in the browser), positions it in a 3:4 or 4:3 frame,
  chooses delivery (Omniva parcel locker in LV/LT/EE, courier elsewhere in Europe) and leaves contacts.
  Files under 1 MB are rejected in the browser and again on the server, with a plain-language
  explanation of why they would print blurry.
- The API stores the original, the crop rectangle and a preview. The admin panel shows every order,
  lets you download the original or a print-ready crop, and change status, payment state,
  tracking number and prices.
- Sign-in is Google only. Admins are `ADMIN_EMAILS` plus those added in the admin panel (Users). Customers may sign in (optional) to see "My orders"; the admin panel
  requires a Google account listed in `ADMIN_EMAILS`.
- Payment: Stripe Checkout. `POST /orders` returns `checkoutUrl`; the order turns `PAID` from the
  `POST /api/stripe/webhook` event or when the customer returns (`GET /orders/:id/payment`).
  Without `STRIPE_SECRET_KEY` orders stay `UNPAID` and are paid by invoice.
- Mail: Amazon SES (`apps/api/src/mail`). The customer gets "paid" and "shipped" letters in the
  order's language; `ORDER_NOTIFY_EMAILS` (default `ADMIN_EMAILS`) always hear about each paid order,
  other admins when ticked in the admin panel (Users); the same variable gets the contact form messages (`POST /api/contact`, reply goes to the visitor).

## Local development

```bash
npm install
cp apps/api/.env.example apps/api/.env   # set DATABASE_URL, DEV_LOGIN=true for login without Google
npm run db:migrate
npm run dev:api
npm run dev:web
npm run dev:admin
```

With `DEV_LOGIN=true` (ignored in production) and no `GOOGLE_CLIENT_ID`, a "Dev login" button
replaces the Google button.

## Environment variables

API (`apps/api/.env.example`): `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS`,
`SITE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SES_REGION`, `SES_ACCESS_KEY_ID`,
`SES_SECRET_ACCESS_KEY`, `MAIL_FROM`, `ORDER_NOTIFY_EMAILS`, `ADMIN_URL`,
`CORS_ORIGINS`, `UPLOAD_DIR`, `PUBLIC_API_URL`.

Web and admin: `NEXT_PUBLIC_API_URL` (needed at build time).

## Google sign-in setup

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → Web application.
2. Add the storefront and admin URLs to **Authorized JavaScript origins**.
3. Put the client ID into the API's `GOOGLE_CLIENT_ID` variable. No client secret is needed.

## Deployment (Railway)

Three services built from this repository with `apps/<app>/Dockerfile` (set through the
`RAILWAY_DOCKERFILE_PATH` variable), plus PostgreSQL and a volume mounted at the API's `UPLOAD_DIR`.
The API runs `prisma migrate deploy` on start.
