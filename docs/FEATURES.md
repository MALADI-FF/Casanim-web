# Implemented features and open items

## Implemented

**Public site**
- Homepage: hero and search bar, featured pitches, how it works, why CASANIM, trust section, review previews, FAQ, footer.
- `/pitches`: search by facility, pitch, neighbourhood, location, date and time; price, availability, rating and amenity filters; sort by distance, price or rating; geolocation with manual fallback; future-city support in config; unapproved facilities never shown; no category selector (5v5 fixed).
- `/pitches/[slug]`: gallery, amenities, dimensions, hours, pricing, availability calendar, booking rules, cancellation policy, ratings and reviews, badges, favourite, availability alert, waitlist for full slots.
- Support page (AI-first chat with ticket escalation through an integration interface), cancellation policy page, 403 and 404 pages, error boundary.

**Booking**
- Browse without an account. Sign-in and phone OTP verification are required before booking.
- Fixed 1-hour slots, card or pay-at-facility, configurable fee, price breakdown, terms acceptance.
- Online bookings are never confirmed until the payment provider verifies payment.
- Pay-at-facility starts as Pending confirmation (30-minute window, 15-minute reminder, expiry).
- Confirmation page with reference, details, QR and manual code.

**Account** (`/account/*`)
- Overview, bookings (upcoming, history, cancelled) and booking detail, payments and receipts, notifications with bell, favourites, alerts and waitlist, reviews, profile, security, penalties.
- Nine booking statuses, with payment status kept separate.
- Cancellation with refund preview, modification requests, facility-proposed changes (accept or decline), appeals.
- Three-strike reliability rules, debts payable by card, admin notes never exposed.
- Reviews: two ratings, comment, optional photos, editable, one per pitch.

**Platform**
- Arabic, French and English with real RTL, saved preference, MAD/DH only.
- Responsive from mobile to desktop.
- Server-side route guards and server-side checks in actions. Only customer registration is public.
- Typed repository layer. Demo data only in non-production demo mode; production returns "not connected".
- Tests for booking rules and utilities, lint, typecheck, build scripts.

## Unfinished or waiting on others

- **Database:** the Supabase repository is a stub returning NOT_CONNECTED. It needs the approved schema (contract in `BACKEND_INTERFACES.md`).
- **Payments:** no payment provider integration. Card payments and debt payments are simulated in demo mode only.
- **Notifications and reminders:** server jobs (24h/1h reminders, confirmation window expiry, waitlist and alert matching) are not built.
- **Review photo upload:** needs a Storage bucket.
- **AI support:** no model backend; interface only.
- **Phone OTP:** needs an SMS provider configured in Supabase Auth.
- **Not browser-tested:** language switcher click, waitlist and alert forms, review submit, support chat, change requests, appeals, debt payment.
- **To confirm:** `app_metadata.role` claim name, QR payload format.
- **Admin and partner dashboards:** out of scope, built separately.
