# Super Admin dashboard (`/admin`)

Part of the same Next.js app, Supabase project, Auth session, `profiles.role` system and deployment as the public site. No second project, login or deployment.

## Access control (three layers)

1. `src/middleware.ts`: anonymous → `/login?next=…`; any role other than `super_admin` → HTTP 403.
2. `src/app/(admin)/admin/layout.tsx` calls `requireSuperAdmin()` on every request, and the single server action `submitAdminAction` calls it again before each write.
3. Database: every write goes through a `SECURITY DEFINER` function that starts with `private.admin_guard()` (`private.is_admin()` = active `super_admin` profile). Reads use the administrator's own session, so existing RLS policies apply.

No service-role key exists anywhere in the app. The browser only receives the publishable key.

## Why a migration is required

Verified against the live schema: the `authenticated` role has **only `SELECT`** on most tables (facilities, pitches, pitch_photos, reviews, disputes, support_tickets/messages, partner_*, profiles, platform_settings, audit_logs, bookings…). RLS policies exist for admins, but without table privileges an admin cannot write, and `audit_logs`/`support_messages` cannot even be inserted. Rather than widening table grants, the migration adds audited functions.

`supabase/migrations/20261224090000_admin_dashboard_rpcs.sql` (**not applied to your database by me**):

| Function | Purpose |
| --- | --- |
| `admin_set_facility_status` / `admin_update_facility` | approve, reject, suspend, reactivate; edit details |
| `admin_set_pitch_status` / `admin_set_pitch_category` / `admin_review_pitch_photo` | publish/unpublish, 5v5/7v7/9v9/11v11, photo approval |
| `admin_set_partner_status` / `admin_review_partner_application` | partner accounts; application decisions (decision only, no account provisioning) |
| `admin_set_account_status` / `admin_clear_incident` | suspend or reactivate customers (never self or other super_admins); clear an incident after an appeal |
| `admin_add_booking_note` / `admin_flag_booking_review` / `admin_resolve_booking_review` / `admin_cancel_booking` | booking handling inside the existing lifecycle. Paid or authorised online bookings are refused with `refund_required`; payment rows are never touched |
| `admin_set_review_status` / `admin_update_dispute` | review moderation; dispute decisions (customer notified on close) |
| `admin_assign_ticket` / `admin_set_ticket_status` / `admin_reply_ticket` | support handling; reply notifies the requester |
| `admin_set_setting` | validated edits to `platform_settings` |

All functions: `search_path=''`, `EXECUTE` revoked from `PUBLIC`/`anon`, granted to `authenticated`, one `audit_logs` row each (before/after). The migration changes **no tables, columns, table grants, policies or data**.

Until it is applied, the dashboard reads everything but every action shows: "The admin database functions are not installed yet…". Nothing pretends to succeed.

## Sections

Overview · Facilities (+detail) · Pitches (+detail, photo queue) · Pricing / Availability / Performance (read-only oversight) · Partners (accounts + applications, +detail with staff, permissions, performance, ledger) · Customers (+detail with reliability and debts) · Bookings (+detail with event history) · Finance · Reviews · Disputes · Support (+conversation) · Notifications (action centre + delivery log) · Settings · Audit log (+by administrator).

## Data honesty

- All figures are live queries; empty database = zeros and empty states.
- Finance separates **recorded** values (payments, refunds, ledger, settlements) from the one **estimated** value (commission, labelled, shown only when `monetization_model = commission`). Online payments cannot be verified until a provider is connected, and the UI says so.

## Not built / limitations

- Partner account provisioning after an approved application (user invite, membership, facility access) is still a manual CASANIM process.
- Payment provider, webhooks, refund and payout execution, scheduled lifecycle jobs (expiry, reminders, no-show), SMS OTP and AI support are not connected.
- Overview/Finance totals aggregate in the app (capped at 5,000 rows per query; the UI warns if capped). Move to SQL views/RPCs at scale.
- Disputes have no payment-specific category, so "payment disputes" shows all open disputes.
- Not-found pages inside `/admin` render the "Record not found" screen with HTTP 200 (the loading skeleton streams first).
- `admin.css` still imports Google Fonts at runtime.

## Testing performed

See the pull request description. Unit tests: `src/modules/admin/__tests__`.
