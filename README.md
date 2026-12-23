# CASANIM — shared booking platform

One Next.js application for the public customer website, internal Super Admin dashboard and partner operations dashboard. All three experiences share one Supabase project, authentication system and database. The admin and partner modules live in separate route groups and reuse the shared Supabase clients and role guards.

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
Customer: `/pitches/[slug]/book`, `/account`, `/account/{bookings,payments,notifications,favourites,reviews,penalties,profile,security}`, `/account/bookings/[reference]`, `/account/payments/[id]`.

Super Admin: `/admin` and `/admin/{bookings,partners,facilities,pitches,pricing,availability,customers,finance,reviews,disputes,support,notifications,performance,audit-logs,settings}`.

Partner manager / staff: `/partner` and `/partner/{bookings,facilities,pitches,pricing,availability,check-in,reviews,maintenance,support}`. Finance and staff administration are restricted to partner managers.

## Security model

- `src/middleware.ts` refreshes the session and guards routes. `/admin` is Super Admin-only, `/partner` is partner manager/staff or Super Admin, `/account` is customer-only. Anonymous visitors are sent to `/login?next=…`. A signed-in customer requesting `/admin` or `/partner` gets an HTTP **403**. Partners and admins who open `/account` or sign in are sent to their own dashboard.
- Pages under `/account` and the booking page call `requireCustomer()` again on the server. Every server action goes through `withCustomer()`. No decision relies on client-side role checks.
- Roles are read from the signed-in user's `public.profiles.role` row: `customer`, `partner_manager`, `partner_staff` or `super_admin`. Unknown roles fail closed as customer. Route guards are server-side and Supabase RLS remains the data-access authority.
- Only customer registration is public. There is no partner registration.
- Redirect targets (`next`) are restricted to same-site relative paths.

## Localisation

Arabic, French and English with real RTL (`dir="rtl"`, logical CSS properties). The choice is stored in the `casanim_locale` cookie. Messages live in `src/modules/customer/i18n/catalogs`, where each key holds all three languages, so a missing translation is a compile error. Currency is MAD (`DH`) only.

## Integration status and production follow-ups

- The admin and partner dashboards currently provide database-backed overview/list screens and the initial secure moderation, dispute, support, booking-confirmation and check-in actions.
- The customer Supabase repository remains a stub. Its contract is documented in `docs/BACKEND_INTERFACES.md` and must be mapped to the existing database before real customer bookings can run.
- Payment provider/webhook, refund and payout automation, scheduled booking lifecycle, notification jobs, SMS OTP provider, AI support backend and Storage photo uploads are not connected yet.
- Partner staff invitations and permission editing, facility/pitch editing and availability management still need their dedicated secure workflows.
- The live Supabase schema currently has no tracked migration files; add a reproducible migration baseline before production deployment.
- Run `npm run check` before merging or deploying.
