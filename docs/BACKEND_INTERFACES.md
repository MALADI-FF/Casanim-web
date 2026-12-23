# Customer backend interfaces to implement against the live CASANIM schema

The customer module talks to data **only** through `CasanimRepository`
(`src/modules/customer/data/repository.ts`). The live Supabase schema already exists. This document lists what the customer schema-backed implementation (`src/modules/customer/data/supabase/repository.ts`, currently a stub returning `NOT_CONNECTED`) must provide. Do not create a parallel schema to satisfy these UI types; map them to the existing tables and secure RPCs.

All methods return `Result<T>`: `{ ok: true, data }` or `{ ok: false, error: { code, message? } }`. Error codes: `NOT_CONNECTED, UNAUTHENTICATED, FORBIDDEN, PHONE_NOT_VERIFIED, BOOKING_RESTRICTED, VALIDATION, SLOT_UNAVAILABLE, NOT_FOUND, CONFLICT, TERMS_NOT_ACCEPTED, INVALID_OTP, NOT_ELIGIBLE, RATE_LIMITED, INVALID_CREDENTIALS, CONFIGURATION, UNKNOWN`. The UI already maps each to a translated message.

Domain types live in `src/modules/customer/domain/types.ts`. They are the **customer-facing contract**, not a table design. Map them to the live CASANIM schema and use secure RPCs for state-changing operations.

## Catalogue (public, must never return unapproved facilities)

| Method | Notes |
| --- | --- |
| `searchPitches(params)` | Text over facility, pitch, neighbourhood; date/time availability; price, rating and amenity filters; sort by distance (needs `origin`), price or rating; paging. Returns pitch + facility summary, available slot count for the date, trust badges. |
| `getFeaturedPitches(limit, date)` | Homepage rail. |
| `getPitchBySlug(slug)` | `null` when missing or unapproved. |
| `getAvailability(pitchId, fromDate, days)` | Per day: `closed` flag and hourly slots with `available | full | past | unavailable` and a price. Slots are always one hour and facility-local (`Africa/Casablanca`). A closing time of `00:00` means 24:00. |
| `getPitchReviews`, `getRecentReviews` | Published reviews only. |
| `getPublicStats()` | `null` hides the stats block. The homepage never shows hardcoded numbers. |
| `getFeeConfig()` | `{ mode: none | fixed | percentage, value, appliesTo: PaymentMethod[] }`. The fee model is configuration, not code. |

## Customer data (all scoped to the signed-in user; enforce with RLS)

- **Bookings**
  - `createBooking` must atomically re-check the slot and return `SLOT_UNAVAILABLE` on a race.
  - Reject if the phone is unverified, the customer is restricted, or terms were not accepted.
  - Pay-at-facility starts as `pending_confirmation` with `confirmBy = created + 30 min`. A 15-minute reminder and 30-minute expiry are server jobs.
  - Online payments must stay unconfirmed until the **provider** verifies payment. Return `next: { type: "redirect", url }`. Never set `simulated: true` outside demo mode.
- **Cancellation:** `cancelBooking` must apply the rules in `cancellationOutcome()` (online ≥12 h full refund, <12 h none, no-show none, facility cancel full, pay-at-facility no partner commission). The server is authoritative. The UI only previews.
- **Modifications:**
  - `requestModification` must not touch the original booking.
  - `respondToModification` is only valid for a pending **facility** proposal.
  - Nothing may change a confirmed booking without explicit acceptance.
- **Lifecycle:** completion happens server-side after check-in and game end. A confirmed booking without check-in is never `completed`.
- **Appeals:** `openAppeal` links to the booking. Expose only `publicOutcome`, never admin notes.
- **Payments and receipts:** `listPayments`, `getPayment`. Payment status is separate from booking status.
- **Notifications:** `listNotifications`, `markNotificationsRead`. Types and params are in `AppNotification`. Reminders at 24 h and 1 h are server jobs.
- **Favourites, alerts, waitlist:**
  - Favourites never reserve anything.
  - A waitlist entry expires 15 minutes after the slot start and never holds the slot.
  - Matching alerts and waitlists on slot release is a server job.
- **Reviews:**
  - `upsertReview` is allowed only for a `completed` booking.
  - One review per customer per pitch (edit instead of duplicate).
  - Auto-published, later moderated.
  - Photos need Storage (bucket not defined). The action currently returns `NOT_CONNECTED` for uploads outside demo mode.
- **Reliability:**
  - `getReliability` returns active strikes, consecutive successes, incidents, debts and `bookingRestricted`.
  - Rules: third incident creates a debt and restricts booking; two consecutive successes reset active strikes; history is kept.
  - Never include admin notes.
  - `startDebtPayment` begins an online card payment for a debt.
- **Support:** `getSupportThread(userId, bookingReference|null)`, `sendSupportMessage`, `escalateToTicket`, `listTickets`. `SupportThread.assistantMode`:
  - `connected`: a real AI backend answers.
  - `demo`: development responder only.
  - `none`: the page shows "support unavailable". Plug the AI provider in behind `sendSupportMessage`.

## Auth pieces that already use Supabase directly (no schema needed)

Sign-in/up, session refresh, sign-out, password change, "sign out other devices", profile name (`user_metadata.full_name`), phone change plus SMS OTP (`updateUser` + `verifyOtp` type `phone_change`). This requires an SMS provider configured in Supabase Auth. The auth redirect URL to allow is `<SITE_URL>/auth/callback`.

## Assumptions to confirm

1. Roles come from `public.profiles.role`: `customer | partner_manager | partner_staff | super_admin`. The shared session and middleware resolve this database role; do not use user-editable metadata for authorisation.
2. QR payload: `casanim:booking:<reservation code>` (see `lib/qr.ts`). The partner check-in tool must resolve the code server-side.
3. Booking reference format `CZ-######` is display-only. Any unique reference works.
4. `phone_confirmed_at` on the Supabase user is the source of truth for "phone verified".
