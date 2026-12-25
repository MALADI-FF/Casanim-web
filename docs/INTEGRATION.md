# CASANIM shared application architecture

The customer website, Super Admin dashboard and Partner dashboard are modules of one Next.js application. They share the same Supabase project, Auth sessions, PostgreSQL database, environment and deployment.

## Route groups

```
src/app/(customer)/**       Public discovery, booking and customer account
src/app/(admin)/admin/**    Super Admin dashboard
src/app/(partner)/partner/** Partner operations dashboard
src/app/auth/callback/**    Shared Supabase Auth callback
src/middleware.ts           Shared session refresh and role route guards
src/lib/**                  Shared Supabase clients, role resolution and session
src/modules/customer/**     Customer components, actions, data, i18n and styles
src/modules/admin/**        Admin components, actions and styles
src/modules/partner/**      Partner components, actions, context and styles
```

There is no top-level `src/app/layout.tsx`. Each route group owns a root layout. This is supported by the Next.js App Router and allows customer/admin/partner shells to remain visually isolated.

## Authentication and roles

The source of truth is `public.profiles.role`, not user-editable metadata:

- `customer` → `/account`
- `partner_manager` → `/partner`
- `partner_staff` → `/partner`
- `super_admin` → `/admin`

`getSessionUser()` verifies the Supabase user, then loads the active profile role. Middleware refreshes the session and reads the profile role for the first route guard. Pages and server actions repeat the server-side role check. Supabase RLS is the final data-access authority.

Only customer registration is public. Partner memberships and facility access are provisioned by CASANIM; users cannot assign themselves partner access or elevate their role.

## Shared Supabase infrastructure

- Reuse `src/lib/supabase/{server,client,middleware}.ts`. Do not create a second Auth client or separate project.
- Use only the publishable/anon key in the app. Never expose a service-role key in browser code or `NEXT_PUBLIC_*` variables.
- Partner queries must remain scoped through the logged-in user's partner memberships and facility access. RLS must enforce the same scope.
- Sensitive partner actions (booking confirmation and check-in) call existing permission-checked database RPCs.
- Admin actions require `super_admin` and rely on the database admin RLS policies.

## Module conventions

- Customer styles use `cz-*` and are imported only by the customer root layout.
- Admin styles use `ca-*`; partner styles use `cp-*`. Keep the module shells isolated.
- Reuse the shared server Supabase client; do not add duplicate clients.
- Do not show simulated data or success messages in production.
- Any new write operation must have a matching server-side role check and database RLS/RPC enforcement.

## Verification and outstanding work

GitHub Actions runs lint, TypeScript, Vitest and the production build. Run `npm run check` locally before merging.

The first admin/partner dashboard pass is in place, but the following are not yet complete:
- Customer Supabase repository methods are still a `NOT_CONNECTED` stub and must be mapped to the live schema.
- Partner staff invitation and permission editing, facility/pitch editing, and availability management need secure workflows.
- Partner application approval still needs a complete account-provisioning and invitation flow.
- Payment provider/webhook, refund/payout automation, scheduled booking lifecycle, notification jobs, SMS OTP and AI support are not connected.
- The live Supabase schema has no tracked migrations yet; create a reproducible migration baseline before production.

## Super Admin dashboard

`src/app/(admin)/admin/**` and `src/modules/admin/**` implement the full dashboard. Authorisation, the admin migration and the section list are described in [ADMIN_DASHBOARD.md](ADMIN_DASHBOARD.md). The migration `supabase/migrations/20261224090000_admin_dashboard_rpcs.sql` must be applied (via your normal Supabase migration process) before administrative actions work.
