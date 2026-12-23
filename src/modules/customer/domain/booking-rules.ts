import { BOOKING_POLICY } from "../config/policy";
import type {
  Booking,
  BookingStatus,
  FeeConfig,
  PaymentMethod,
  PriceBreakdown,
  ReliabilityState,
} from "./types";

/* ------------------------------------------------------------------ time utils */

/** Offset of Africa/Casablanca from UTC at a given instant, in minutes (handles Ramadan shifts). */
export function casablancaOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BOOKING_POLICY.timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Converts a facility-local date + HH:mm into an absolute instant. */
export function slotInstant(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0));
  // Interpret as local Casablanca time: subtract the zone offset.
  const offset = casablancaOffsetMinutes(guess);
  return new Date(guess.getTime() - offset * 60000);
}

/** Today's calendar date in Casablanca (YYYY-MM-DD). */
export function todayInCasablanca(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: BOOKING_POLICY.timeZone }).format(now);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days, 12));
  return dt.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12)).getUTCDay();
}

export function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = (h ?? 0) * 60 + (m ?? 0) + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function isValidDate(value: string | undefined | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function isValidTime(value: string | undefined | null): value is string {
  return !!value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/* ---------------------------------------------------------------------- pricing */

/** Pure fee calculation. Which fee model applies is configuration, not code. */
export function computePriceBreakdown(
  pitchPrice: number,
  method: PaymentMethod,
  fee: FeeConfig,
): PriceBreakdown {
  let casanimFee = 0;
  if (fee.mode !== "none" && fee.appliesTo.includes(method)) {
    casanimFee = fee.mode === "fixed" ? fee.value : (pitchPrice * fee.value) / 100;
  }
  casanimFee = Math.round(casanimFee * 100) / 100;
  return {
    pitchPrice,
    casanimFee,
    total: Math.round((pitchPrice + casanimFee) * 100) / 100,
    currency: "MAD",
  };
}

/* ------------------------------------------------------------- cancellation */

export interface CancellationOutcome {
  allowed: boolean;
  /** Amount returned to the customer, MAD. */
  refundAmount: number;
  refundKind: "full" | "none" | "not_applicable";
  /** Pay-at-facility cancellations never earn the partner a commission. */
  partnerCommission: boolean;
  hoursBeforeStart: number;
}

const CANCELLABLE: BookingStatus[] = ["pending_confirmation", "confirmed"];

export function hoursUntil(start: Date, now: Date): number {
  return (start.getTime() - now.getTime()) / 3_600_000;
}

/** Applies the agreed cancellation rules. Used for preview in the UI; server stays authoritative. */
export function cancellationOutcome(
  booking: Pick<Booking, "status" | "paymentMethod" | "paymentStatus" | "date" | "start" | "price">,
  now: Date = new Date(),
): CancellationOutcome {
  const hoursBeforeStart = hoursUntil(slotInstant(booking.date, booking.start), now);
  const allowed = CANCELLABLE.includes(booking.status) && hoursBeforeStart > 0;

  if (booking.paymentMethod === "pay_at_facility") {
    return {
      allowed,
      refundAmount: 0,
      refundKind: "not_applicable",
      partnerCommission: false,
      hoursBeforeStart,
    };
  }

  const paid = booking.paymentStatus === "paid";
  if (!paid) {
    return { allowed, refundAmount: 0, refundKind: "not_applicable", partnerCommission: false, hoursBeforeStart };
  }
  const full = hoursBeforeStart >= BOOKING_POLICY.freeCancellationHours;
  return {
    allowed,
    refundAmount: full ? booking.price.total : 0,
    refundKind: full ? "full" : "none",
    partnerCommission: !full,
    hoursBeforeStart,
  };
}

export function canRequestChange(booking: Pick<Booking, "status" | "date" | "start" | "modification">, now = new Date()) {
  return (
    booking.status === "confirmed" &&
    hoursUntil(slotInstant(booking.date, booking.start), now) > 0 &&
    booking.modification?.status !== "pending"
  );
}

export function isActiveBooking(status: BookingStatus): boolean {
  return status === "pending_confirmation" || status === "confirmed" || status === "in_progress";
}

export function isReviewEligible(booking: Pick<Booking, "status" | "reviewId">): boolean {
  // Only completed games (check-in + game ended) qualify. A confirmed booking without check-in never does.
  return booking.status === "completed";
}

/* ------------------------------------------------------------------- waitlist */

export function waitlistExpiry(date: string, start: string): Date {
  return new Date(slotInstant(date, start).getTime() + BOOKING_POLICY.waitlistGraceMinutes * 60_000);
}

/* -------------------------------------------------------------- partner window */

export function confirmDeadline(createdAt: Date): Date {
  return new Date(createdAt.getTime() + BOOKING_POLICY.partnerConfirmWindowMinutes * 60_000);
}

export function reminderInstant(createdAt: Date): Date {
  return new Date(createdAt.getTime() + BOOKING_POLICY.customerReminderAfterMinutes * 60_000);
}

/* ------------------------------------------------------------- reliability UI */

export type StrikeLevel = "none" | "first" | "second" | "restricted";

export function strikeLevel(state: Pick<ReliabilityState, "activeStrikes" | "bookingRestricted">): StrikeLevel {
  if (state.bookingRestricted) return "restricted";
  if (state.activeStrikes >= 2) return "second";
  if (state.activeStrikes === 1) return "first";
  return "none";
}

/* ---------------------------------------------------------------- status meta */

export type Tone = "success" | "warning" | "danger" | "neutral" | "info";

export const BOOKING_STATUS_TONE: Record<BookingStatus, Tone> = {
  pending_confirmation: "warning",
  confirmed: "success",
  in_progress: "info",
  completed: "success",
  no_show: "danger",
  under_review: "warning",
  cancelled: "neutral",
  rejected: "danger",
  expired: "neutral",
};

export const PAYMENT_STATUS_TONE: Record<string, Tone> = {
  not_started: "neutral",
  processing: "warning",
  paid: "success",
  failed: "danger",
  due_at_facility: "warning",
  paid_at_facility: "success",
  refund_pending: "warning",
  refunded: "info",
};
