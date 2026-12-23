/**
 * DEVELOPMENT DEMO STORE — in-memory, per server process, seeded relative to "now".
 * Never reachable in production (data/index.ts guards the mode).
 */
import {
  addDays,
  addMinutesToTime,
  computePriceBreakdown,
  confirmDeadline,
  slotInstant,
  todayInCasablanca,
} from "../../domain/booking-rules";
import type {
  AppNotification,
  AvailabilityAlert,
  Booking,
  BookingStatus,
  Debt,
  FeeConfig,
  Favourite,
  Incident,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  Pitch,
  ReliabilityState,
  Review,
  SupportThread,
  SupportTicket,
  WaitlistEntry,
} from "../../domain/types";
import { allPitches, seedReviews } from "./catalog";

export const DEMO_FEE: FeeConfig = { mode: "fixed", value: 5, appliesTo: ["online_card"] };
export const DEMO_PENALTY_AMOUNT = 150;

export interface UserData {
  bookings: Booking[];
  payments: PaymentRecord[];
  notifications: AppNotification[];
  favourites: Favourite[];
  alerts: AvailabilityAlert[];
  waitlist: WaitlistEntry[];
  reliability: ReliabilityState;
  threads: SupportThread[];
  tickets: SupportTicket[];
}

export interface DemoState {
  users: Map<string, UserData>;
  reviews: Review[];
  reviewOwners: Map<string, string>;
  seq: number;
}

const g = globalThis as unknown as { __casanimDemoState?: DemoState };

export function nextSeq(state: DemoState): number {
  state.seq += 1;
  return state.seq;
}

export function uid(state: DemoState, prefix: string): string {
  return `${prefix}-${nextSeq(state).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode(): string {
  const pick = () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  const part = () => Array.from({ length: 4 }, pick).join("");
  return `${part()}-${part()}`;
}

export function makeReference(state: DemoState): string {
  return `CZ-${100000 + nextSeq(state) * 7 + Math.floor(Math.random() * 6)}`;
}

function emptyUser(): UserData {
  return {
    bookings: [],
    payments: [],
    notifications: [],
    favourites: [],
    alerts: [],
    waitlist: [],
    reliability: {
      activeStrikes: 0,
      consecutiveSuccessfulBookings: 0,
      incidents: [],
      debts: [],
      bookingRestricted: false,
    },
    threads: [],
    tickets: [],
  };
}

export function getPitchBySlugRaw(slug: string): Pitch | undefined {
  return allPitches.find((p) => p.slug === slug);
}

function pitchBySlug(slug: string): Pitch {
  const p = getPitchBySlugRaw(slug);
  if (!p) throw new Error(`demo pitch ${slug}`);
  return p;
}

interface SeedBookingInput {
  slug: string;
  date: string;
  start: string;
  status: BookingStatus;
  method: PaymentMethod;
  payment: PaymentStatus;
  createdAt?: Date;
  patch?: Partial<Booking>;
}

function seedBooking(state: DemoState, input: SeedBookingInput): Booking {
  const pitch = pitchBySlug(input.slug);
  const createdAt = input.createdAt ?? new Date(Date.now() - 3 * 86_400_000);
  const price = computePriceBreakdown(pitch.pricePerHour, input.method, DEMO_FEE);
  return {
    id: uid(state, "bk"),
    reference: makeReference(state),
    code: makeCode(),
    pitchId: pitch.id,
    pitchSlug: pitch.slug,
    pitchName: pitch.name,
    facilityName: pitch.facility.name,
    cityId: pitch.facility.cityId,
    neighbourhoodId: pitch.facility.neighbourhoodId,
    address: pitch.facility.address,
    latitude: pitch.facility.latitude,
    longitude: pitch.facility.longitude,
    date: input.date,
    start: input.start,
    end: addMinutesToTime(input.start, 60),
    status: input.status,
    paymentMethod: input.method,
    paymentStatus: input.payment,
    price,
    createdAt: createdAt.toISOString(),
    confirmBy: input.method === "pay_at_facility" && input.status === "pending_confirmation"
      ? confirmDeadline(createdAt).toISOString()
      : null,
    checkedInAt: null,
    cancelledAt: null,
    cancelledBy: null,
    refundAmount: null,
    modification: null,
    appeal: null,
    reviewId: null,
    publicNote: null,
    ...input.patch,
  };
}

export function paymentForBooking(state: DemoState, b: Booking): PaymentRecord {
  return {
    id: uid(state, "pay"),
    kind: "booking",
    bookingReference: b.reference,
    debtId: null,
    method: b.paymentMethod,
    amount: b.price.total,
    status: "paid",
    createdAt: b.createdAt,
    receiptNumber: `CZ-R-${String(nextSeq(state)).padStart(6, "0")}`,
    description: `${b.facilityName} · ${b.pitchName}`,
  };
}

export function refundForBooking(state: DemoState, b: Booking, amount: number, status: "refunded" | "pending"): PaymentRecord {
  return {
    id: uid(state, "pay"),
    kind: "refund",
    bookingReference: b.reference,
    debtId: null,
    method: "online_card",
    amount,
    status,
    createdAt: new Date().toISOString(),
    receiptNumber: status === "refunded" ? `CZ-R-${String(nextSeq(state)).padStart(6, "0")}` : null,
    description: `${b.facilityName} · ${b.pitchName}`,
  };
}

function notif(
  state: DemoState,
  type: AppNotification["type"],
  params: AppNotification["params"],
  minutesAgo: number,
  href: string | null,
  read = false,
  message?: AppNotification["message"],
): AppNotification {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  return { id: uid(state, "nt"), type, params, message, createdAt: at, readAt: read ? at : null, href };
}

function seedCustomer(state: DemoState): UserData {
  const u = emptyUser();
  const today = todayInCasablanca();
  const now = new Date();
  const hourNow = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Casablanca", hour: "2-digit", hour12: false }).format(now),
  );

  const up1 = seedBooking(state, {
    slug: "anfa-arena-pitch-1", date: addDays(today, 1), start: "20:00",
    status: "confirmed", method: "online_card", payment: "paid",
  });
  const up2 = seedBooking(state, {
    slug: "sidi-maarouf-park-pitch-1", date: addDays(today, 3), start: "19:00",
    status: "pending_confirmation", method: "pay_at_facility", payment: "due_at_facility",
    createdAt: new Date(Date.now() - 4 * 60_000),
  });
  const up3 = seedBooking(state, {
    slug: "maarif-five-pitch-a", date: addDays(today, 5), start: "21:00",
    status: "confirmed", method: "online_card", payment: "paid",
  });
  up3.modification = {
    id: uid(state, "mod"), proposedBy: "facility", newDate: addDays(today, 5), newStart: "22:00", newEnd: "23:00",
    status: "pending", createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
  };
  const done1 = seedBooking(state, {
    slug: "corniche-foot-pitch-1", date: addDays(today, -4), start: "20:00",
    status: "completed", method: "online_card", payment: "paid",
    patch: { checkedInAt: addDays(today, -4) + "T19:55:00+01:00" },
  });
  const done2 = seedBooking(state, {
    slug: "anfa-arena-pitch-1", date: addDays(today, -12), start: "19:00",
    status: "completed", method: "online_card", payment: "paid",
    patch: { checkedInAt: addDays(today, -12) + "T18:50:00+01:00" },
  });
  const noShow = seedBooking(state, {
    slug: "californie-goal-house-pitch-1", date: addDays(today, -25), start: "20:00",
    status: "no_show", method: "online_card", payment: "paid",
  });
  const review = seedBooking(state, {
    slug: "bouskoura-green-pitch-1", date: addDays(today, -8), start: "11:00",
    status: "under_review", method: "pay_at_facility", payment: "due_at_facility",
  });
  review.appeal = {
    id: uid(state, "ap"), message: "Nous étions présents mais le terrain était fermé à notre arrivée.",
    status: "in_review", createdAt: new Date(Date.now() - 6 * 86_400_000).toISOString(), publicOutcome: null,
  };
  const cancelled = seedBooking(state, {
    slug: "anfa-arena-pitch-2", date: addDays(today, 7), start: "18:00",
    status: "cancelled", method: "online_card", payment: "refunded",
    patch: {
      cancelledAt: new Date(Date.now() - 86_400_000).toISOString(), cancelledBy: "customer", refundAmount: 325,
    },
  });
  const cancelledByFacility = seedBooking(state, {
    slug: "sidi-maarouf-park-pitch-1", date: addDays(today, -6), start: "21:00",
    status: "cancelled", method: "online_card", payment: "refunded",
    patch: {
      cancelledAt: new Date(Date.now() - 8 * 86_400_000).toISOString(), cancelledBy: "facility", refundAmount: 305,
      publicNote: "Pitch closed for maintenance.",
    },
  });
  const rejected = seedBooking(state, {
    slug: "maarif-five-pitch-a", date: addDays(today, 2), start: "22:00",
    status: "rejected", method: "pay_at_facility", payment: "not_started",
    createdAt: new Date(Date.now() - 5 * 3_600_000),
    patch: { publicNote: "The slot was no longer available." },
  });
  const expired = seedBooking(state, {
    slug: "californie-goal-house-pitch-1", date: addDays(today, 2), start: "18:00",
    status: "expired", method: "pay_at_facility", payment: "not_started",
    createdAt: new Date(Date.now() - 26 * 3_600_000),
  });

  u.bookings.push(up1, up2, up3, done1, done2, noShow, review, cancelled, cancelledByFacility, rejected, expired);

  if (hourNow >= 9 && hourNow <= 21) {
    const start = `${String(hourNow).padStart(2, "0")}:00`;
    u.bookings.push(
      seedBooking(state, {
        slug: "anfa-arena-pitch-2", date: today, start,
        status: "in_progress", method: "online_card", payment: "paid",
        patch: { checkedInAt: now.toISOString() },
      }),
    );
  }

  // Reviews: one already written (anfa pitch 1) → editable, one pending invitation (corniche).
  const myReview: Review = {
    id: uid(state, "rev"), authorName: "Yassine", pitchId: done2.pitchId, pitchSlug: done2.pitchSlug,
    pitchName: done2.pitchName, facilityName: done2.facilityName, pitchRating: 5, facilityRating: 4,
    comment: "Super terrain, éclairage parfait. Le café sur place est un vrai plus.", photos: [],
    createdAt: new Date(Date.now() - 11 * 86_400_000).toISOString(), updatedAt: new Date(Date.now() - 11 * 86_400_000).toISOString(),
    neighbourhoodId: "anfa",
  };
  done2.reviewId = myReview.id;
  state.reviews.push(myReview);
  state.reviewOwners.set(myReview.id, "demo-customer");

  // Payments
  for (const b of [up1, up3, done1, done2, noShow, cancelled, cancelledByFacility]) u.payments.push(paymentForBooking(state, b));
  u.payments.push(refundForBooking(state, cancelled, cancelled.refundAmount ?? 0, "refunded"));
  u.payments.push(refundForBooking(state, cancelledByFacility, cancelledByFacility.refundAmount ?? 0, "refunded"));
  u.payments.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Reliability: one active strike (no-show), explanation requested.
  u.reliability = {
    activeStrikes: 1,
    consecutiveSuccessfulBookings: 1,
    incidents: [
      {
        id: uid(state, "inc"), kind: "no_show", bookingReference: noShow.reference,
        occurredAt: new Date(Date.now() - 25 * 86_400_000).toISOString(), reasonRequested: true, customerReason: null, active: true,
      },
    ],
    debts: [],
    bookingRestricted: false,
  };

  // Notifications
  u.notifications = [
    notif(state, "modification_request", { pitch: up3.pitchName, facility: up3.facilityName, date: up3.date, time: "22:00" }, 90, `/account/bookings/${up3.reference}`),
    notif(state, "reminder_24h", { pitch: up1.pitchName, facility: up1.facilityName, date: up1.date, time: up1.start }, 130, `/account/bookings/${up1.reference}`),
    notif(state, "booking_update", { pitch: up2.pitchName, facility: up2.facilityName, status: "pending_confirmation" }, 4, `/account/bookings/${up2.reference}`),
    notif(state, "review_invitation", { pitch: done1.pitchName, facility: done1.facilityName }, 3 * 24 * 60, "/account/reviews"),
    notif(state, "reliability_warning", { level: 1 }, 24 * 24 * 60, "/account/penalties"),
    notif(state, "payment_update", { amount: up1.price.total, pitch: up1.pitchName }, 3 * 24 * 60 + 5, "/account/payments", true),
    notif(state, "refund_update", { amount: cancelled.refundAmount ?? 0, pitch: cancelled.pitchName }, 24 * 60, "/account/payments", true),
    notif(state, "appeal_update", { pitch: review.pitchName }, 5 * 24 * 60, `/account/bookings/${review.reference}`, true),
    notif(state, "availability_alert", { pitch: "Anfa Arena · Pitch 2", date: addDays(today, 2), time: "20:00" }, 2 * 24 * 60, "/pitches/anfa-arena-pitch-2", true),
    notif(state, "waitlist_open", { pitch: "Anfa Arena · Pitch 1", date: addDays(today, 6), time: "20:00" }, 6 * 24 * 60, "/pitches/anfa-arena-pitch-1", true),
    notif(state, "reminder_1h", { pitch: done2.pitchName, facility: done2.facilityName, time: done2.start }, 12 * 24 * 60, `/account/bookings/${done2.reference}?ticket=1`, true),
    notif(state, "announcement", {}, 8 * 24 * 60, null, true, {
      title: {
        fr: "Bienvenue sur CASANIM", ar: "مرحباً بكم في كازانيم", en: "Welcome to CASANIM",
      },
      body: {
        fr: "Tous les terrains sont vérifiés avant d'apparaître sur la plateforme.",
        ar: "يتم التحقق من جميع الملاعب قبل ظهورها على المنصة.",
        en: "Every facility is verified before it appears on the platform.",
      },
    }),
  ];

  // Favourites + alerts + waitlist
  const anfa1 = pitchBySlug("anfa-arena-pitch-1");
  const corniche = pitchBySlug("corniche-foot-pitch-1");
  const sidi = pitchBySlug("sidi-maarouf-park-pitch-1");
  const fav = (p: Pitch, kind: Favourite["kind"], weekday: number | null, start: string | null, end: string | null): Favourite => ({
    id: uid(state, "fav"), kind, pitchId: p.id, pitchSlug: p.slug, pitchName: p.name, facilityName: p.facility.name,
    weekday, start, end, createdAt: new Date().toISOString(),
  });
  u.favourites = [fav(anfa1, "pitch", null, null, null), fav(corniche, "slot", 5, "20:00", "21:00"), fav(sidi, "interval", null, "19:00", "22:00")];
  u.alerts = [
    { id: uid(state, "al"), pitchId: corniche.id, pitchSlug: corniche.slug, pitchName: corniche.name, date: null, weekday: 5, from: "19:00", to: "22:00", active: true, createdAt: new Date().toISOString() },
    { id: uid(state, "al"), pitchId: anfa1.id, pitchSlug: anfa1.slug, pitchName: anfa1.name, date: addDays(today, 4), weekday: null, from: "20:00", to: "21:00", active: false, createdAt: new Date().toISOString() },
  ];
  u.waitlist = [
    {
      id: uid(state, "wl"), pitchId: anfa1.id, pitchSlug: anfa1.slug, pitchName: anfa1.name, facilityName: anfa1.facility.name,
      date: addDays(today, 1), start: "20:00", end: "21:00", status: "waiting",
      expiresAt: new Date(slotInstant(addDays(today, 1), "20:00").getTime() + 15 * 60_000).toISOString(),
      createdAt: new Date().toISOString(),
    },
  ];
  return u;
}

function seedRestricted(state: DemoState): UserData {
  const u = emptyUser();
  const today = todayInCasablanca();
  const bks = [-30, -20, -9].map((d, i) =>
    seedBooking(state, {
      slug: "maarif-five-pitch-a", date: addDays(today, d), start: ["20:00", "21:00", "19:00"][i] ?? "20:00",
      status: "no_show", method: "online_card", payment: "paid",
    }),
  );
  u.bookings.push(...bks);
  u.payments.push(...bks.map((b) => paymentForBooking(state, b)));
  const incidents: Incident[] = bks.map((b, i) => ({
    id: uid(state, "inc"), kind: "no_show", bookingReference: b.reference,
    occurredAt: new Date(Date.now() - [30, 20, 9][i]! * 86_400_000).toISOString(),
    reasonRequested: false, customerReason: i === 0 ? "I had a family emergency." : null, active: true,
  }));
  const debt: Debt = {
    id: uid(state, "debt"),
    reason: {
      fr: "Troisième absence non justifiée : amende appliquée conformément aux conditions d'utilisation.",
      ar: "الغياب الثالث دون عذر: تم تطبيق غرامة وفق شروط الاستخدام.",
      en: "Third unexcused absence: a fine applies under the terms of use.",
    },
    amount: DEMO_PENALTY_AMOUNT, status: "unpaid", createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString(),
    paidAt: null, bookingReference: bks[2]?.reference ?? null,
  };
  u.reliability = { activeStrikes: 3, consecutiveSuccessfulBookings: 0, incidents, debts: [debt], bookingRestricted: true };
  u.notifications = [notif(state, "reliability_warning", { level: 3, amount: DEMO_PENALTY_AMOUNT }, 9 * 24 * 60, "/account/penalties")];
  return u;
}

function createState(): DemoState {
  const state: DemoState = {
    users: new Map(),
    reviews: [...seedReviews],
    reviewOwners: new Map(),
    seq: 1000,
  };
  state.users.set("demo-customer", seedCustomer(state));
  state.users.set("demo-restricted", seedRestricted(state));
  state.users.set("demo-unverified", emptyUser());
  return state;
}

export function getState(): DemoState {
  g.__casanimDemoState ??= createState();
  return g.__casanimDemoState;
}

export function getUserData(userId: string): UserData {
  const state = getState();
  let u = state.users.get(userId);
  if (!u) {
    u = emptyUser();
    state.users.set(userId, u);
  }
  return u;
}

/** Test/dev helper: wipes the in-memory state. */
export function resetDemoState(): void {
  g.__casanimDemoState = createState();
}
