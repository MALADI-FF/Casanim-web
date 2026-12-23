import type { AmenityId } from "../domain/types";
import type {
  AppNotification,
  Appeal,
  AvailabilityAlert,
  Booking,
  DayAvailability,
  FeeConfig,
  Favourite,
  FavouriteKind,
  ModificationRequest,
  PaymentMethod,
  PaymentRecord,
  Pitch,
  PitchSummary,
  PublicStats,
  ReliabilityState,
  Review,
  ReviewableBooking,
  SupportThread,
  SupportTicket,
  WaitlistEntry,
} from "../domain/types";
import type { Result } from "./result";

/* ------------------------------------------------------------------- inputs */

export type PitchSort = "distance" | "price" | "rating";

export interface PitchSearchParams {
  q?: string;
  cityId: string;
  neighbourhoodId?: string;
  /** YYYY-MM-DD, facility-local. Defaults to today. */
  date?: string;
  /** HH:mm start time to match. */
  time?: string;
  priceMin?: number;
  priceMax?: number;
  availableOnly?: boolean;
  ratingMin?: number;
  amenities?: AmenityId[];
  sort: PitchSort;
  origin?: { latitude: number; longitude: number };
  page: number;
  pageSize: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateBookingInput {
  pitchId: string;
  date: string;
  start: string;
  paymentMethod: PaymentMethod;
  acceptedCancellationTerms: boolean;
}

export interface CreateBookingOutput {
  booking: Booking;
  /** Online payment: where to send the customer to pay. Confirmation only comes from the provider. */
  next: { type: "none" } | { type: "redirect"; url: string };
  /** True when no real payment provider was involved (development demo only). */
  simulated: boolean;
}

export interface UpsertReviewInput {
  bookingReference: string;
  /** Public display name (first name) shown next to the review. */
  authorName: string;
  pitchRating: number;
  facilityRating: number;
  comment: string;
  /** Data/storage URLs of already-uploaded photos. */
  photos: string[];
}

export interface AddFavouriteInput {
  kind: FavouriteKind;
  pitchId: string;
  weekday?: number | null;
  start?: string | null;
  end?: string | null;
}

export interface CreateAlertInput {
  pitchId: string;
  date?: string | null;
  weekday?: number | null;
  from: string;
  to: string;
}

/* --------------------------------------------------------------- repository */

/** Read-only public catalogue. Never returns unapproved facilities. */
export interface CatalogRepository {
  searchPitches(params: PitchSearchParams): Promise<Result<Paged<PitchSummary>>>;
  getFeaturedPitches(limit: number, date: string): Promise<Result<PitchSummary[]>>;
  getPitchBySlug(slug: string): Promise<Result<Pitch | null>>;
  getAvailability(pitchId: string, fromDate: string, days: number): Promise<Result<DayAvailability[]>>;
  getPitchReviews(pitchId: string, limit: number): Promise<Result<Review[]>>;
  getRecentReviews(limit: number): Promise<Result<Review[]>>;
  getPublicStats(): Promise<Result<PublicStats | null>>;
  getFeeConfig(): Promise<Result<FeeConfig>>;
}

/** Everything scoped to the signed-in customer. Real implementation relies on Supabase RLS. */
export interface CustomerRepository {
  /* bookings */
  listBookings(userId: string): Promise<Result<Booking[]>>;
  getBooking(userId: string, reference: string): Promise<Result<Booking | null>>;
  createBooking(userId: string, input: CreateBookingInput): Promise<Result<CreateBookingOutput>>;
  cancelBooking(userId: string, reference: string): Promise<Result<Booking>>;
  requestModification(
    userId: string,
    reference: string,
    input: { date: string; start: string },
  ): Promise<Result<ModificationRequest>>;
  respondToModification(userId: string, reference: string, accept: boolean): Promise<Result<Booking>>;
  openAppeal(userId: string, reference: string, message: string): Promise<Result<Appeal>>;

  /* payments */
  listPayments(userId: string): Promise<Result<PaymentRecord[]>>;
  getPayment(userId: string, id: string): Promise<Result<PaymentRecord | null>>;

  /* notifications */
  listNotifications(userId: string, limit?: number): Promise<Result<AppNotification[]>>;
  markNotificationsRead(userId: string, ids: string[] | "all"): Promise<Result<true>>;

  /* favourites, alerts, waitlist */
  listFavourites(userId: string): Promise<Result<Favourite[]>>;
  addFavourite(userId: string, input: AddFavouriteInput): Promise<Result<Favourite>>;
  removeFavourite(userId: string, id: string): Promise<Result<true>>;
  listAlerts(userId: string): Promise<Result<AvailabilityAlert[]>>;
  createAlert(userId: string, input: CreateAlertInput): Promise<Result<AvailabilityAlert>>;
  setAlertActive(userId: string, id: string, active: boolean): Promise<Result<AvailabilityAlert>>;
  deleteAlert(userId: string, id: string): Promise<Result<true>>;
  listWaitlist(userId: string): Promise<Result<WaitlistEntry[]>>;
  joinWaitlist(
    userId: string,
    input: { pitchId: string; date: string; start: string },
  ): Promise<Result<WaitlistEntry>>;
  leaveWaitlist(userId: string, id: string): Promise<Result<true>>;

  /* reviews */
  listMyReviews(userId: string): Promise<Result<Review[]>>;
  listReviewableBookings(userId: string): Promise<Result<ReviewableBooking[]>>;
  upsertReview(userId: string, input: UpsertReviewInput): Promise<Result<Review>>;

  /* reliability */
  getReliability(userId: string): Promise<Result<ReliabilityState>>;
  submitIncidentReason(userId: string, incidentId: string, reason: string): Promise<Result<true>>;
  /** Starts an online card payment for a debt. Returns where to send the customer. */
  startDebtPayment(
    userId: string,
    debtId: string,
  ): Promise<Result<{ next: { type: "redirect"; url: string } | { type: "none" }; simulated: boolean }>>;

  /* support */
  getSupportThread(userId: string, bookingReference: string | null): Promise<Result<SupportThread>>;
  sendSupportMessage(
    userId: string,
    input: { threadId: string; text: string },
  ): Promise<Result<SupportThread>>;
  escalateToTicket(userId: string, threadId: string): Promise<Result<SupportTicket>>;
  listTickets(userId: string): Promise<Result<SupportTicket[]>>;
}

export interface CasanimRepository extends CatalogRepository, CustomerRepository {}
