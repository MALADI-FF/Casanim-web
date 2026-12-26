# CASANIM — customer website and booking experience

The customer-facing module of the shared CASANIM Next.js application: discovery, pitch details, booking, and the customer account. The Super Admin dashboard (`/admin`) lives in the same app (see [`docs/ADMIN_DASHBOARD.md`](docs/ADMIN_DASHBOARD.md)); the partner module (`/partner`) is built separately and is not part of this code. See [`docs/INTEGRATION.md`](docs/INTEGRATION.md) for merge instructions and [`docs/BACKEND_INTERFACES.md`](docs/BACKEND_INTERFACES.md) for what the database layer must provide.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript (strict) · `@supabase/ssr` · plain CSS with design tokens (`cz-` prefix, logical properties for RTL) · Vitest · ESLint.

## Setup

```bash
npm install
cp .env.example .env.local     # fill in the placeholders
npm run dev                    # http://localhost:3000
```

### Data modes

| `CASANIM_DATA_MODE` | Behaviour |
| --- | --- |
| `supabase` (default) | Production behaviour. Auth uses Supabase. Data screens show an explicit **"not connected"** state until the approved schema is wired in (`src/modules/customer/data/supabase/repository.ts`). No fake data, and no success is ever reported for an operation that did not happen. |
| `demo` | **Local development only.** Seeded in-memory catalogue and a demo login picker (customer, unverified phone, restricted, partner, admin). Payments and notifications are simulated and labelled as such. The app throws a configuration error if demo mode is requested while `NODE_ENV=production`. |

To try everything without Supabase: `CASANIM_DATA_MODE=demo npm run dev`. The demo phone code is `123456`.

### Environment variables

See `.env.example`. Only the Supabase **publishable/anon** key is used. The service-role key must never be added to this module.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (booking rules, price breakdown, cancellation, URL parsing, redirects, roles) |
| `npm run check` | lint + typecheck + tests + production build |
| `npm run demo:images` | Regenerates the SVG placeholder pitch images in `public/demo` |

## Routes

Public: `/`, `/pitches`, `/pitches/[slug]`, `/login`, `/register`, `/support`, `/legal/cancellation`, `/forbidden`.
Needs a signed-in customer: `/pitches/[slug]/book`, `/account`, `/account/{bookings,payments,notifications,favourites,reviews,penalties,profile,security}`, `/account/bookings/[reference]`, `/account/payments/[id]`.

## Security model

- `src/middleware.ts` refreshes the session and guards routes. `/admin` is admin-only, `/partner` is partner or admin, `/account` is customer-only. Anonymous visitors are sent to `/login?next=…`. A signed-in customer requesting `/admin` or `/partner` gets an HTTP **403**. Partners and admins who open `/account` or sign in are sent to their own dashboard.
- Pages under `/account` and the booking page call `requireCustomer()` again on the server. Every server action goes through `withCustomer()`. No decision relies on client-side role checks.
- Roles come from the protected `profiles.role` column (`customer` | `partner_manager` | `partner_staff` | `super_admin`; anything else is treated as `customer`). `/admin` additionally re-checks `super_admin` on the server in the layout and in every server action, and all admin writes go through audited database functions (see `docs/ADMIN_DASHBOARD.md`; the migration must be applied first).
- Only customer registration is public. There is no partner registration.
- Redirect targets (`next`) are restricted to same-site relative paths.

## Localisation

Arabic, French and English with real RTL (`dir="rtl"`, logical CSS properties). The choice is stored in the `casanim_locale` cookie. Messages live in `src/modules/customer/i18n/catalogs`, where each key holds all three languages, so a missing translation is a compile error. Currency is MAD (`DH`) only.

## Payments, notifications, AI support

None of these backends exist yet, and none are faked in production. Each has a typed seam in the repository (`createBooking` → `next.redirect`, `startDebtPayment`, `getSupportThread.assistantMode`, `listNotifications`). See `docs/BACKEND_INTERFACES.md`.
