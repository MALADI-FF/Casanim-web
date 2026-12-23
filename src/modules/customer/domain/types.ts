import type { Locale } from "@/lib/i18n/config";

/**
 * Customer-facing domain model.
 *
 * IMPORTANT: this is a *frontend contract*, not a database schema. The final Supabase schema
 * has not been approved. When it is, only the mapping layer in
 * `data/supabase/` should need to change (see docs/BACKEND_INTERFACES.md).
 */

export type LocaleText = Record<Locale, string>;

/* ------------------------------------------------------------------ catalog */

export type ApprovalStatus = "approved" | "pending" | "rejected" | "suspended";

export type BadgeId =
  | "verified_facility"
  | "photos_verified"
  | "inspected"
  | "pay_at_facility"
  | "online_payment"
  | "free_cancellation";

export type AmenityId =
  | "changing_rooms"
  | "showers"
  | "parking"
  | "floodlights"
  | "cafe"
  | "water"
  | "wifi"
  | "lockers"
  | "first_aid"
  | "bibs"
  | "ball";

export interface FacilitySummary {
  id: string;
  slug: string;
  name: string;
  approvalStatus: ApprovalStatus;
  cityId: string;
  neighbourhoodId: string;
  address: string;
  latitude: number;
  longitude: number;
  ratingAverage: number | null;
  ratingCount: number;
  badges: BadgeId[];
  /** Public phone shown on the pitch page; never an internal contact. */
  publicPhone: string | null;
  description: LocaleText;
}

export interface OpeningHoursDay {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  closed: boolean;
  open: string; // HH:mm
  close: string; // HH:mm
}

export interface PitchImage {
  url: string;
  alt: string;
}

export interface Pitch {
  id: string;
  slug: string;
  name: string;
  facility: FacilitySummary;
  images: PitchImage[];
  amenities: AmenityId[];
  dimensions: { lengthM: number; widthM: number };
  surface: LocaleText;
  openingHours: OpeningHoursDay[];
  /** Price for one hour, in MAD. */
  pricePerHour: number;
  ratingAverage: number | null;
  ratingCount: number;
  description: LocaleText;
  bookingRules: {
    minNoticeMinutes: number;
    maxAdvanceDays: number;
    notes: LocaleText[];
  };
}

export interface PitchSummary {
  pitch: Pitch;
  distanceKm: number | null;
  /** Number of bookable slots on the searched date (or today). `null` = unknown. */
  availableSlotCount: number | null;
  nextSlots: string[];
  /** True when the searched date+time is available (only set when a time was requested). */
  matchesRequestedTime: boolean | null;
  searchedDate: string;
}

export type SlotStatus = "available" | "full" | "past" | "unavailable";

export interface Slot {
  date: string; // YYYY-MM-DD (facility local date)
  start: string; // HH:mm
  end: string; // HH:mm — always start + 60 min at launch
  status: SlotStatus;
  price: number;
}

export interface DayAvailability {
  date: string;
  closed: boolean;
  slots: Slot[];
}

export interface Review {
  id: string;
  authorName: string;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  facilityName: string;
  pitchRating: number;
  facilityRating: number;
  comment: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
  neighbourhoodId?: string;
}

export interface PublicStats {
  facilities: number;
  pitches: number;
  completedBookings: number;
}

export type FeeMode = "none" | "fixed" | "percentage";

/** Monetisation is not final: fees are data-driven, never hardcoded. */
export interface FeeConfig {
  mode: FeeMode;
  /** MAD for `fixed`, percent (e.g. 5 = 5%) for `percentage`. */
  value: number;
  appliesTo: PaymentMethod[];
}

export interface PriceBreakdown {
  pitchPrice: number;
  casanimFee: number;
  total: number;
  currency: "MAD";
}

/* ----------------------------------------------------------------- bookings */

export type BookingStatus =
  | "pending_confirmation"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "no_show"
  | "under_review"
  | "cancelled"
  | "rejected"
  | "expired";

export type PaymentMethod = "online_card" | "pay_at_facility";

/** Payment status is deliberately independent from booking status. */
export type PaymentStatus =
  | "not_started"
  | "processing"
  | "paid"
  | "failed"
  | "due_at_facility"
  | "paid_at_facility"
  | "refund_pending"
  | "refunded";

export type ModificationStatus = "pending" | "accepted" | "declined" | "expired";

export interface ModificationRequest {
  id: string;
  proposedBy: "customer" | "facility";
  newDate: string;
  newStart: string;
  newEnd: string;
  status: ModificationStatus;
  createdAt: string;
}

export type AppealStatus = "open" | "in_review" | "resolved" | "rejected";

export interface Appeal {
  id: string;
  message: string;
  status: AppealStatus;
  createdAt: string;
  /** Public outcome message only. Internal notes are never part of this contract. */
  publicOutcome: string | null;
}

export interface Booking {
  id: string;
  reference: string;
  /** Manual reservation code, also encoded in the QR. */
  code: string;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  facilityName: string;
  cityId: string;
  neighbourhoodId: string;
  address: string;
  latitude: number;
  longitude: number;
  date: string;
  start: string;
  end: string;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  price: PriceBreakdown;
  createdAt: string;
  /** Pay-at-facility: instant by which the partner must confirm. */
  confirmBy: string | null;
  checkedInAt: string | null;
  cancelledAt: string | null;
  cancelledBy: "customer" | "facility" | "system" | null;
  refundAmount: number | null;
  modification: ModificationRequest | null;
  appeal: Appeal | null;
  reviewId: string | null;
  /** Customer-visible status explanation (e.g. rejection reason). Never internal notes. */
  publicNote: string | null;
}

export interface PaymentRecord {
  id: string;
  kind: "booking" | "refund" | "penalty";
  bookingReference: string | null;
  debtId: string | null;
  method: PaymentMethod | "online_card";
  amount: number;
  status: "paid" | "pending" | "failed" | "refunded";
  createdAt: string;
  receiptNumber: string | null;
  description: string;
}

/* ------------------------------------------------------------ notifications */

export type NotificationType =
  | "booking_update"
  | "payment_update"
  | "refund_update"
  | "modification_request"
  | "reminder_24h"
  | "reminder_1h"
  | "review_invitation"
  | "appeal_update"
  | "availability_alert"
  | "waitlist_open"
  | "reliability_warning"
  | "announcement";

export interface AppNotification {
  id: string;
  type: NotificationType;
  /** Values interpolated into the localised template for this type. */
  params: Record<string, string | number>;
  /** Only for announcements, authored by CASANIM in all languages. */
  message?: { title: LocaleText; body: LocaleText };
  createdAt: string;
  readAt: string | null;
  href: string | null;
}

/* ------------------------------------------------------ favourites & alerts */

export type FavouriteKind = "pitch" | "slot" | "interval";

export interface Favourite {
  id: string;
  kind: FavouriteKind;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  facilityName: string;
  /** 0 = Sunday … 6 = Saturday; for slot/interval favourites. */
  weekday: number | null;
  start: string | null;
  end: string | null;
  createdAt: string;
}

export interface AvailabilityAlert {
  id: string;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  /** Specific date, or null for any date matching weekday. */
  date: string | null;
  weekday: number | null;
  from: string;
  to: string;
  active: boolean;
  createdAt: string;
}

export type WaitlistStatus = "waiting" | "notified" | "expired" | "left";

export interface WaitlistEntry {
  id: string;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  facilityName: string;
  date: string;
  start: string;
  end: string;
  status: WaitlistStatus;
  /** Start of slot + 15 minutes. */
  expiresAt: string;
  createdAt: string;
}

/* ---------------------------------------------------------------- reliability */

export interface Incident {
  id: string;
  kind: "no_show" | "late_cancellation";
  bookingReference: string;
  occurredAt: string;
  /** True when we are still waiting for the customer's explanation. */
  reasonRequested: boolean;
  customerReason: string | null;
  /** Whether this incident currently counts toward the active strikes. */
  active: boolean;
}

export interface Debt {
  id: string;
  /** Localised explanation shown to the customer. */
  reason: LocaleText;
  amount: number;
  status: "unpaid" | "processing" | "paid";
  createdAt: string;
  paidAt: string | null;
  bookingReference: string | null;
}

export interface ReliabilityState {
  activeStrikes: number;
  consecutiveSuccessfulBookings: number;
  incidents: Incident[];
  debts: Debt[];
  /** True while an unpaid debt blocks new bookings. */
  bookingRestricted: boolean;
}

/* --------------------------------------------------------------------- reviews */

export interface ReviewableBooking {
  bookingReference: string;
  pitchId: string;
  pitchSlug: string;
  pitchName: string;
  facilityName: string;
  date: string;
  /** Existing review of this pitch by this customer (one review per pitch). */
  existingReviewId: string | null;
}

/* --------------------------------------------------------------------- support */

export interface SupportMessage {
  id: string;
  role: "customer" | "assistant" | "agent" | "system";
  text: string;
  createdAt: string;
}

export interface SupportThread {
  id: string;
  bookingReference: string | null;
  status: "open" | "escalated" | "closed";
  ticketReference: string | null;
  messages: SupportMessage[];
  /** `connected` = a real AI backend answers. `demo` = scripted dev responder. `none` = not connected. */
  assistantMode: "connected" | "demo" | "none";
}

export interface SupportTicket {
  id: string;
  reference: string;
  subject: string;
  status: "open" | "pending" | "resolved";
  createdAt: string;
  bookingReference: string | null;
}
