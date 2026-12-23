/**
 * Product rules agreed for the first CASANIM release.
 * These are the single source of truth for UI copy and client-side previews.
 * Authoritative enforcement happens on the server / database later.
 */
export const BOOKING_POLICY = {
  /** Every booking is exactly one hour at launch. There is no duration selector. */
  durationMinutes: 60,
  /** Fixed category at launch: displayed read-only, never selectable. */
  fixedCategory: "5v5",
  currency: "MAD",
  /** Pay-at-facility: partner has this long to confirm. */
  partnerConfirmWindowMinutes: 30,
  /** Reminder sent to the customer after this long without a partner answer. */
  customerReminderAfterMinutes: 15,
  /** Online cancellations this many hours (or more) before the start are fully refunded. */
  freeCancellationHours: 12,
  /** A waitlist opportunity expires this long after the slot's official start time. */
  waitlistGraceMinutes: 15,
  /** Reminder notifications, in hours before the start time. */
  reminderHoursBefore: [24, 1],
  /** Third incident creates a debt and restricts new bookings. */
  strikesBeforeDebt: 3,
  /** Consecutive successful bookings that reset the active strike count. */
  successfulBookingsToReset: 2,
  /** How far ahead the availability calendar looks. */
  bookingHorizonDays: 14,
  timeZone: "Africa/Casablanca",
} as const;
