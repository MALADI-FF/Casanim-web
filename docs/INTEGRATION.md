# Integrating the customer module into the shared app

## What this module owns

```
src/app/(customer)/**            customer routes (route group, owns <html> via its own layout)
src/app/auth/callback/route.ts   Supabase auth code exchange (shared, see below)
src/middleware.ts                session refresh + route guards (shared, see below)
src/modules/customer/**          components, actions, data layer, i18n, styles, tests
src/lib/**                       shared infrastructure: supabase clients, auth/session, i18n core, data-mode config
public/demo/**, public/favicon.svg
```

It does not touch `/admin` or `/partner`. Admin and partner code should live under their own route groups and modules, for example `src/app/(admin)/admin/**` and `src/app/(partner)/partner/**`.

## Shared files to merge by hand

1. **Root layout.** This module has no top-level `app/layout.tsx`. `(customer)/layout.tsx` owns `<html>`. The other modules must also use route groups with their own root layouts (multiple root layouts). If the team prefers one shared root layout, move the `<html>` shell from `(customer)/layout.tsx` into it and keep the customer chrome in the group layout.
2. **`src/middleware.ts`.** One file per app. It refreshes the Supabase session and enforces `/admin` (admin only), `/partner` (partner or admin) and `/account` (customer only). Merge any extra rules the other modules need into `guard()`. Keep the 403 rewrite to `/forbidden` for customers.
3. **`src/lib/supabase/{server,client,middleware}.ts`.** The only Supabase clients. Admin and partner modules should reuse them. No other client or login system is needed. `/login` is shared: after sign-in, `homeForRole()` sends partners to `/partner` and admins to `/admin`.
4. **`package.json`.** Dependencies added by this module: `@supabase/ssr`, `@supabase/supabase-js`, `lucide-react`, `qrcode`, `server-only`, `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/hanken-grotesk`, `@fontsource/ibm-plex-sans-arabic`. Dev: `vitest`, `eslint`, `eslint-config-next`. Next is pinned to 15.5.x because middleware is used. The `postcss` override fixes an audit finding.
5. **Environment.** `.env.example` lists every variable. Add the Supabase redirect URL `<SITE_URL>/auth/callback`.

## Conventions the other modules can follow

- Customer styles are namespaced `cz-*` and imported only by the `(customer)` layout, so they do not leak.
- Server actions return `ActionState` via `fromResult()`. They never claim success when the repository returned an error.
- Authorisation is server-side everywhere. RLS is expected to be the final guard.
- `Result<T>` and `ErrorCode` in `data/result.ts` can be reused for admin and partner data layers.

## Verification performed

`npm run lint` (0 warnings), `npm run typecheck`, `npm test` (21 tests), `npm run build`. Route, role-guard, RTL, responsive (390 / 820 / 1280 / 1440 px) and booking-flow checks were run against a demo-mode dev server and a production start. In production mode with no schema the data screens show the "not connected" state, and demo mode is refused.

## Super Admin dashboard

`src/app/(admin)/**` and `src/modules/admin/**` implement `/admin`. It has its own root layout (route group), like `(customer)`, so there is still no top-level `app/layout.tsx`. It reuses the shared Supabase clients, `getSessionUser()`, `requireSuperAdmin()` (`src/lib/auth/session.ts`) and `logoutAction`. Authorisation, the section list and limitations are in [ADMIN_DASHBOARD.md](ADMIN_DASHBOARD.md).

`supabase/migrations/20261224090000_admin_dashboard_rpcs.sql` must be applied (through your normal Supabase migration process) before administrative actions work. It only adds functions; it changes no tables, grants, policies or data.

