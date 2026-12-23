/**
 * DEVELOPMENT DEMO REPOSITORY (in-memory). See data/index.ts for the production guard.
 * Payments are SIMULATED here and flagged as such (`simulated: true`) — nothing is ever charged.
 */
import { getLocale } from "@/lib/i18n/server";
import { haversineKm } from "@/lib/geo";
import { BOOKING_POLICY } from "../../config/policy";
import { getNeighbourhood } from "../../config/cities";
import {
  addMinutesToTime,
  cancellationOutcome,
  computePriceBreakdown,
  confirmDeadline,
  isReviewEligible,
  slotInstant,
  todayInCasablanca,
  waitlistExpiry,
  weekdayOf,
  addDays,
} from "../../domain/booking-rules";
import type {
  Booking,
  DayAvailability,
  Debt,
  Pitch,
  PitchSummary,
  Review,
  Slot,
  SupportMessage,
  SupportThread,
} from "../../domain/types";
import type { CasanimRepository, PitchSearchParams } from "../repository";
import { err, ok } from "../result";
import { allPitches } from "./catalog";
import {
  DEMO_FEE,
  DEMO_PENALTY_AMOUNT,
  getState,
  getUserData,
  makeCode,
  makeReference,
  paymentForBooking,
  refundForBooking,
  uid,
  type UserData,
} from "./store";

/* ------------------------------------------------------------- availability */

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
}

const approvedPitches = () => allPitches.filter((p) => p.facility.approvalStatus === "approved");

function toMinutes(t: string, isClose = false): number {
  const [h, m] = t.split(":").map(Number);
  const v = (h ?? 0) * 60 + (m ?? 0);
  return isClose && v === 0 ? 1440 : v;
}

function isOccupied(pitchId: string, date: string, start: string, ignoreReference?: string): boolean {
  const state = getState();
  for (const u of state.users.values()) {
    for (const b of u.bookings) {
      if (b.reference === ignoreReference) continue;
      if (
        b.pitchId === pitchId &&
        b.date === date &&
        b.start === start &&
        (b.status === "pending_confirmation" || b.status === "confirmed" || b.status === "in_progress")
      ) {
        return true;
      }
    }
  }
  return false;
}

function buildDay(pitch: Pitch, date: string, now: Date, ignoreReference?: string): DayAvailability {
  const oh = pitch.openingHours.find((d) => d.day === weekdayOf(date));
  if (!oh || oh.closed) return { date, closed: true, slots: [] };
  const open = toMinutes(oh.open);
  const close = toMinutes(oh.close, true);
  const earliest = now.getTime() + pitch.bookingRules.minNoticeMinutes * 60_000;
  const slots: Slot[] = [];
  for (let t = open; t + BOOKING_POLICY.durationMinutes <= close; t += BOOKING_POLICY.durationMinutes) {
    const start = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    const end = addMinutesToTime(start, BOOKING_POLICY.durationMinutes);
    let status: Slot["status"] = "available";
    if (slotInstant(date, start).getTime() < earliest) status = "past";
    else {
      const evening = t >= 18 * 60 && t < 23 * 60;
      const busy = hash(`${pitch.id}|${date}|${start}`) < (evening ? 42 : 22);
      if (busy || isOccupied(pitch.id, date, start, ignoreReference)) status = "full";
    }
    slots.push({ date, start, end, status, price: pitch.pricePerHour });
  }
  return { date, closed: false, slots };
}

function tickExpiry(u: UserData) {
  const now = Date.now();
  for (const b of u.bookings) {
    if (b.status === "pending_confirmation" && b.confirmBy && new Date(b.confirmBy).getTime() < now) {
      b.status = "expired";
      b.confirmBy = null;
      if (b.paymentStatus === "due_at_facility") b.paymentStatus = "not_started";
    }
  }
}

function localizedMatch(haystack: string[], needle: string): boolean {
  const n = needle.trim().toLowerCase();
  return haystack.some((h) => h.toLowerCase().includes(n));
}

function summarise(pitch: Pitch, p: PitchSearchParams, date: string): PitchSummary {
  const day = buildDay(pitch, date, new Date());
  const avail = day.slots.filter((s) => s.status === "available");
  const origin = p.origin;
  return {
    pitch,
    searchedDate: date,
    distanceKm: origin
      ? haversineKm(origin, { latitude: pitch.facility.latitude, longitude: pitch.facility.longitude })
      : null,
    availableSlotCount: day.closed ? 0 : avail.length,
    nextSlots: avail.slice(0, 4).map((s) => s.start),
    matchesRequestedTime: p.time ? avail.some((s) => s.start === p.time) : null,
  };
}

/* ---------------------------------------------------------------- support */

const ASSISTANT_TEXT = {
  cancel: {
    fr: "Annulation en ligne ≥ 12 h avant : remboursement intégral. Moins de 12 h ou absence : pas de remboursement. Annulation par le terrain : remboursement intégral. Paiement sur place : annulation sans frais pour le partenaire.",
    ar: "الإلغاء المدفوع إلكترونياً قبل 12 ساعة أو أكثر: استرداد كامل. أقل من 12 ساعة أو الغياب: بلا استرداد. إلغاء المنشأة: استرداد كامل. الدفع في المنشأة: لا عمولة للشريك.",
    en: "Online cancellation 12h or more before: full refund. Under 12h or a no-show: no refund. Facility cancellation: full refund. Pay-at-facility: no commission for the partner.",
  },
  pay: {
    fr: "Vous pouvez payer par carte en ligne ou sur place. Les réservations en ligne sont confirmées après vérification du paiement ; celles payées sur place attendent la confirmation du terrain (30 minutes).",
    ar: "يمكنك الدفع بالبطاقة عبر الإنترنت أو في المنشأة. تُؤكَّد الحجوزات الإلكترونية بعد التحقق من الدفع، أما الدفع في المنشأة فتنتظر تأكيد الملعب (30 دقيقة).",
    en: "You can pay by card online or at the facility. Online bookings are confirmed once payment is verified; pay-at-facility bookings wait for the partner's confirmation (30 minutes).",
  },
  qr: {
    fr: "Votre QR code et votre code de réservation sont dans Mon compte → Réservations → votre réservation.",
    ar: "ستجد رمز QR ورمز الحجز في حسابي ← الحجوزات ← حجزك.",
    en: "Your QR code and reservation code are in My account → Bookings → your booking.",
  },
  fallback: {
    fr: "Je suis un répondeur de démonstration (aucune IA n'est connectée). Posez une question sur les annulations, les paiements ou votre QR code, ou demandez un agent humain.",
    ar: "أنا مجيب تجريبي (لا يوجد ذكاء اصطناعي متصل). اسأل عن الإلغاء أو الدفع أو رمز QR، أو اطلب وكيلاً بشرياً.",
    en: "I'm a demo responder (no AI is connected). Ask about cancellations, payments or your QR code, or ask for a human agent.",
  },
} as const;

function demoAssistantReply(text: string, locale: "fr" | "ar" | "en"): string {
  const q = text.toLowerCase();
  if (/(cancel|annul|refund|rembours|إلغاء|استرداد)/.test(q)) return ASSISTANT_TEXT.cancel[locale];
  if (/(pay|paiement|payer|card|carte|دفع|بطاقة)/.test(q)) return ASSISTANT_TEXT.pay[locale];
  if (/(qr|code|رمز)/.test(q)) return ASSISTANT_TEXT.qr[locale];
  return ASSISTANT_TEXT.fallback[locale];
}

function findOrCreateThread(userId: string, bookingReference: string | null): SupportThread {
  const u = getUserData(userId);
  let t = u.threads.find((x) => x.bookingReference === bookingReference && x.status !== "closed");
  if (!t) {
    t = {
      id: uid(getState(), "thr"), bookingReference, status: "open", ticketReference: null, messages: [],
      assistantMode: "demo",
    };
    u.threads.push(t);
  }
  return t;
}

/* ------------------------------------------------------------- reliability */

function registerIncident(userId: string, b: Booking, kind: "no_show" | "late_cancellation") {
  const state = getState();
  const u = getUserData(userId);
  const r = u.reliability;
  r.activeStrikes += 1;
  r.consecutiveSuccessfulBookings = 0;
  r.incidents.unshift({
    id: uid(state, "inc"), kind, bookingReference: b.reference, occurredAt: new Date().toISOString(),
    reasonRequested: r.activeStrikes === 1, customerReason: null, active: true,
  });
  if (r.activeStrikes >= BOOKING_POLICY.strikesBeforeDebt) {
    const debt: Debt = {
      id: uid(state, "debt"),
      reason: {
        fr: "Troisième incident : amende appliquée conformément aux conditions d'utilisation.",
        ar: "الحادث الثالث: تم تطبيق غرامة وفق شروط الاستخدام.",
        en: "Third incident: a fine applies under the terms of use.",
      },
      amount: DEMO_PENALTY_AMOUNT, status: "unpaid", createdAt: new Date().toISOString(), paidAt: null,
      bookingReference: b.reference,
    };
    r.debts.unshift(debt);
    r.bookingRestricted = true;
  }
  u.notifications.unshift({
    id: uid(state, "nt"), type: "reliability_warning", params: { level: Math.min(r.activeStrikes, 3), amount: DEMO_PENALTY_AMOUNT },
    createdAt: new Date().toISOString(), readAt: null, href: "/account/penalties",
  });
}

/* --------------------------------------------------------------- repository */

export function createDemoRepository(): CasanimRepository {
  const notFound = (what: string) => err("NOT_FOUND", what);

  const findBooking = (userId: string, reference: string) => {
    const u = getUserData(userId);
    tickExpiry(u);
    return { u, booking: u.bookings.find((b) => b.reference === reference) };
  };

  return {
    /* ----------------------------------------------------------- catalog */
    async searchPitches(p) {
      const date = p.date ?? todayInCasablanca();
      let list = approvedPitches().filter((x) => x.facility.cityId === p.cityId);
      if (p.neighbourhoodId) list = list.filter((x) => x.facility.neighbourhoodId === p.neighbourhoodId);
      if (p.q?.trim()) {
        list = list.filter((x) => {
          const hood = getNeighbourhood(x.facility.cityId, x.facility.neighbourhoodId);
          return localizedMatch(
            [x.name, x.facility.name, x.facility.address, ...(hood ? Object.values(hood.name) : [])],
            p.q ?? "",
          );
        });
      }
      if (p.priceMin !== undefined) list = list.filter((x) => x.pricePerHour >= (p.priceMin ?? 0));
      if (p.priceMax !== undefined) list = list.filter((x) => x.pricePerHour <= (p.priceMax ?? Infinity));
      if (p.ratingMin !== undefined) list = list.filter((x) => (x.ratingAverage ?? 0) >= (p.ratingMin ?? 0));
      if (p.amenities?.length) list = list.filter((x) => p.amenities!.every((a) => x.amenities.includes(a)));

      let items = list.map((x) => summarise(x, p, date));
      if (p.time) items = items.filter((i) => i.matchesRequestedTime);
      if (p.availableOnly) items = items.filter((i) => (i.availableSlotCount ?? 0) > 0);

      items.sort((a, b) => {
        if (p.sort === "price") return a.pitch.pricePerHour - b.pitch.pricePerHour;
        if (p.sort === "distance" && a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return (b.pitch.ratingAverage ?? 0) - (a.pitch.ratingAverage ?? 0) || b.pitch.ratingCount - a.pitch.ratingCount;
      });

      const total = items.length;
      const start = (p.page - 1) * p.pageSize;
      return ok({ items: items.slice(start, start + p.pageSize), total, page: p.page, pageSize: p.pageSize });
    },

    async getFeaturedPitches(limit, date) {
      const items = approvedPitches()
        .sort((a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || b.ratingCount - a.ratingCount)
        .slice(0, limit)
        .map((x) => summarise(x, { cityId: "casablanca", sort: "rating", page: 1, pageSize: limit }, date));
      return ok(items);
    },

    async getPitchBySlug(slug) {
      const pitch = approvedPitches().find((p) => p.slug === slug);
      return ok(pitch ?? null);
    },

    async getAvailability(pitchId, fromDate, days) {
      const pitch = approvedPitches().find((p) => p.id === pitchId);
      if (!pitch) return notFound("pitch");
      const now = new Date();
      return ok(Array.from({ length: days }, (_, i) => buildDay(pitch, addDays(fromDate, i), now)));
    },

    async getPitchReviews(pitchId, limit) {
      const r = getState().reviews
        .filter((x) => x.pitchId === pitchId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
      return ok(r);
    },

    async getRecentReviews(limit) {
      const r = getState().reviews
        .filter((x) => x.pitchRating >= 4 && x.comment.length > 20)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
      return ok(r);
    },

    async getPublicStats() {
      const facilityIds = new Set(approvedPitches().map((p) => p.facility.id));
      return ok({ facilities: facilityIds.size, pitches: approvedPitches().length, completedBookings: 1240 });
    },

    async getFeeConfig() {
      return ok(DEMO_FEE);
    },

    /* ---------------------------------------------------------- bookings */
    async listBookings(userId) {
      const u = getUserData(userId);
      tickExpiry(u);
      return ok([...u.bookings].sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`)));
    },

    async getBooking(userId, reference) {
      const { booking } = findBooking(userId, reference);
      return ok(booking ?? null);
    },

    async createBooking(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      if (!input.acceptedCancellationTerms) return err("TERMS_NOT_ACCEPTED");
      if (u.reliability.bookingRestricted) return err("BOOKING_RESTRICTED");
      const pitch = approvedPitches().find((p) => p.id === input.pitchId);
      if (!pitch) return notFound("pitch");
      const day = buildDay(pitch, input.date, new Date());
      const slot = day.slots.find((s) => s.start === input.start);
      if (!slot || slot.status !== "available") return err("SLOT_UNAVAILABLE");

      const price = computePriceBreakdown(pitch.pricePerHour, input.paymentMethod, DEMO_FEE);
      const createdAt = new Date();
      const online = input.paymentMethod === "online_card";
      const booking: Booking = {
        id: uid(state, "bk"), reference: makeReference(state), code: makeCode(),
        pitchId: pitch.id, pitchSlug: pitch.slug, pitchName: pitch.name, facilityName: pitch.facility.name,
        cityId: pitch.facility.cityId, neighbourhoodId: pitch.facility.neighbourhoodId, address: pitch.facility.address,
        latitude: pitch.facility.latitude, longitude: pitch.facility.longitude,
        date: input.date, start: slot.start, end: slot.end,
        // DEMO ONLY: there is no payment provider, so "verified" payment is simulated and flagged.
        status: online ? "confirmed" : "pending_confirmation",
        paymentMethod: input.paymentMethod,
        paymentStatus: online ? "paid" : "due_at_facility",
        price, createdAt: createdAt.toISOString(),
        confirmBy: online ? null : confirmDeadline(createdAt).toISOString(),
        checkedInAt: null, cancelledAt: null, cancelledBy: null, refundAmount: null,
        modification: null, appeal: null, reviewId: null, publicNote: null,
      };
      u.bookings.unshift(booking);
      if (online) u.payments.unshift(paymentForBooking(state, booking));
      u.notifications.unshift({
        id: uid(state, "nt"), type: "booking_update",
        params: { pitch: booking.pitchName, facility: booking.facilityName, status: booking.status },
        createdAt: createdAt.toISOString(), readAt: null, href: `/account/bookings/${booking.reference}`,
      });
      return ok({ booking, next: { type: "none" }, simulated: online });
    },

    async cancelBooking(userId, reference) {
      const state = getState();
      const { u, booking } = findBooking(userId, reference);
      if (!booking) return notFound("booking");
      const outcome = cancellationOutcome(booking);
      if (!outcome.allowed) return err("CONFLICT", "not cancellable");
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      booking.cancelledBy = "customer";
      booking.confirmBy = null;
      if (booking.paymentMethod === "online_card" && booking.paymentStatus === "paid") {
        booking.refundAmount = outcome.refundAmount;
        if (outcome.refundAmount > 0) {
          booking.paymentStatus = "refund_pending";
          u.payments.unshift(refundForBooking(state, booking, outcome.refundAmount, "pending"));
          u.notifications.unshift({
            id: uid(state, "nt"), type: "refund_update", params: { amount: outcome.refundAmount, pitch: booking.pitchName },
            createdAt: new Date().toISOString(), readAt: null, href: "/account/payments",
          });
        }
      } else if (booking.paymentStatus === "due_at_facility") {
        booking.paymentStatus = "not_started";
      }
      if (outcome.hoursBeforeStart < BOOKING_POLICY.freeCancellationHours) registerIncident(userId, booking, "late_cancellation");
      return ok(booking);
    },

    async requestModification(userId, reference, input) {
      const state = getState();
      const { booking } = findBooking(userId, reference);
      if (!booking) return notFound("booking");
      if (booking.status !== "confirmed" || booking.modification?.status === "pending") return err("CONFLICT");
      const pitch = approvedPitches().find((p) => p.id === booking.pitchId);
      if (!pitch) return notFound("pitch");
      const slot = buildDay(pitch, input.date, new Date(), booking.reference).slots.find((s) => s.start === input.start);
      if (!slot || slot.status !== "available") return err("SLOT_UNAVAILABLE");
      // The original booking is untouched until the facility accepts and the change is confirmed.
      booking.modification = {
        id: uid(state, "mod"), proposedBy: "customer", newDate: input.date, newStart: slot.start, newEnd: slot.end,
        status: "pending", createdAt: new Date().toISOString(),
      };
      return ok(booking.modification);
    },

    async respondToModification(userId, reference, accept) {
      const { booking } = findBooking(userId, reference);
      if (!booking) return notFound("booking");
      const m = booking.modification;
      if (!m || m.status !== "pending" || m.proposedBy !== "facility") return err("CONFLICT");
      if (!accept) {
        m.status = "declined";
        return ok(booking);
      }
      const pitch = approvedPitches().find((p) => p.id === booking.pitchId);
      if (!pitch) return notFound("pitch");
      const slot = buildDay(pitch, m.newDate, new Date(), booking.reference).slots.find((s) => s.start === m.newStart);
      if (!slot || slot.status !== "available") return err("SLOT_UNAVAILABLE");
      booking.date = m.newDate;
      booking.start = m.newStart;
      booking.end = m.newEnd;
      m.status = "accepted";
      return ok(booking);
    },

    async openAppeal(userId, reference, message) {
      const state = getState();
      const { booking } = findBooking(userId, reference);
      if (!booking) return notFound("booking");
      if (booking.appeal) return err("CONFLICT");
      booking.appeal = {
        id: uid(state, "ap"), message, status: "open", createdAt: new Date().toISOString(), publicOutcome: null,
      };
      return ok(booking.appeal);
    },

    /* ---------------------------------------------------------- payments */
    async listPayments(userId) {
      return ok([...getUserData(userId).payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    async getPayment(userId, id) {
      return ok(getUserData(userId).payments.find((p) => p.id === id) ?? null);
    },

    /* ----------------------------------------------------- notifications */
    async listNotifications(userId, limit) {
      const all = [...getUserData(userId).notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return ok(limit ? all.slice(0, limit) : all);
    },
    async markNotificationsRead(userId, ids) {
      const now = new Date().toISOString();
      for (const n of getUserData(userId).notifications) {
        if ((ids === "all" || ids.includes(n.id)) && !n.readAt) n.readAt = now;
      }
      return ok(true as const);
    },

    /* ------------------------------------------- favourites, alerts, waitlist */
    async listFavourites(userId) {
      return ok([...getUserData(userId).favourites]);
    },
    async addFavourite(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      const pitch = approvedPitches().find((p) => p.id === input.pitchId);
      if (!pitch) return notFound("pitch");
      const existing = u.favourites.find(
        (f) => f.pitchId === input.pitchId && f.kind === input.kind && f.weekday === (input.weekday ?? null) && f.start === (input.start ?? null),
      );
      if (existing) return ok(existing);
      const fav = {
        id: uid(state, "fav"), kind: input.kind, pitchId: pitch.id, pitchSlug: pitch.slug, pitchName: pitch.name,
        facilityName: pitch.facility.name, weekday: input.weekday ?? null, start: input.start ?? null,
        end: input.end ?? null, createdAt: new Date().toISOString(),
      };
      u.favourites.unshift(fav);
      return ok(fav);
    },
    async removeFavourite(userId, id) {
      const u = getUserData(userId);
      u.favourites = u.favourites.filter((f) => f.id !== id);
      return ok(true as const);
    },
    async listAlerts(userId) {
      return ok([...getUserData(userId).alerts]);
    },
    async createAlert(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      const pitch = approvedPitches().find((p) => p.id === input.pitchId);
      if (!pitch) return notFound("pitch");
      const alert = {
        id: uid(state, "al"), pitchId: pitch.id, pitchSlug: pitch.slug, pitchName: pitch.name,
        date: input.date ?? null, weekday: input.weekday ?? null, from: input.from, to: input.to,
        active: true, createdAt: new Date().toISOString(),
      };
      u.alerts.unshift(alert);
      return ok(alert);
    },
    async setAlertActive(userId, id, active) {
      const a = getUserData(userId).alerts.find((x) => x.id === id);
      if (!a) return notFound("alert");
      a.active = active;
      return ok(a);
    },
    async deleteAlert(userId, id) {
      const u = getUserData(userId);
      u.alerts = u.alerts.filter((a) => a.id !== id);
      return ok(true as const);
    },
    async listWaitlist(userId) {
      const u = getUserData(userId);
      const now = Date.now();
      for (const w of u.waitlist) {
        if ((w.status === "waiting" || w.status === "notified") && new Date(w.expiresAt).getTime() < now) w.status = "expired";
      }
      return ok([...u.waitlist]);
    },
    async joinWaitlist(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      const pitch = approvedPitches().find((p) => p.id === input.pitchId);
      if (!pitch) return notFound("pitch");
      const slot = buildDay(pitch, input.date, new Date()).slots.find((s) => s.start === input.start);
      if (!slot || slot.status !== "full") return err("CONFLICT", "slot is not full");
      const existing = u.waitlist.find(
        (w) => w.pitchId === pitch.id && w.date === input.date && w.start === input.start && w.status === "waiting",
      );
      if (existing) return ok(existing);
      const entry = {
        id: uid(state, "wl"), pitchId: pitch.id, pitchSlug: pitch.slug, pitchName: pitch.name, facilityName: pitch.facility.name,
        date: input.date, start: slot.start, end: slot.end, status: "waiting" as const,
        expiresAt: waitlistExpiry(input.date, slot.start).toISOString(), createdAt: new Date().toISOString(),
      };
      u.waitlist.unshift(entry);
      return ok(entry);
    },
    async leaveWaitlist(userId, id) {
      const w = getUserData(userId).waitlist.find((x) => x.id === id);
      if (w) w.status = "left";
      return ok(true as const);
    },

    /* ------------------------------------------------------------ reviews */
    async listMyReviews(userId) {
      const state = getState();
      return ok(
        state.reviews
          .filter((r) => state.reviewOwners.get(r.id) === userId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
    },
    async listReviewableBookings(userId) {
      const state = getState();
      const u = getUserData(userId);
      const mine = state.reviews.filter((r) => state.reviewOwners.get(r.id) === userId);
      return ok(
        u.bookings
          .filter((b) => isReviewEligible(b))
          .map((b) => ({
            bookingReference: b.reference, pitchId: b.pitchId, pitchSlug: b.pitchSlug, pitchName: b.pitchName,
            facilityName: b.facilityName, date: b.date,
            existingReviewId: mine.find((r) => r.pitchId === b.pitchId)?.id ?? null,
          })),
      );
    },
    async upsertReview(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      const booking = u.bookings.find((b) => b.reference === input.bookingReference);
      if (!booking) return notFound("booking");
      if (!isReviewEligible(booking)) return err("NOT_ELIGIBLE");
      const existing = state.reviews.find((r) => r.pitchId === booking.pitchId && state.reviewOwners.get(r.id) === userId);
      const now = new Date().toISOString();
      if (existing) {
        Object.assign(existing, {
          pitchRating: input.pitchRating, facilityRating: input.facilityRating, comment: input.comment,
          photos: input.photos, updatedAt: now,
        });
        booking.reviewId = existing.id;
        return ok(existing);
      }
      const review: Review = {
        id: uid(state, "rev"), authorName: input.authorName, pitchId: booking.pitchId, pitchSlug: booking.pitchSlug,
        pitchName: booking.pitchName, facilityName: booking.facilityName, pitchRating: input.pitchRating,
        facilityRating: input.facilityRating, comment: input.comment, photos: input.photos, createdAt: now, updatedAt: now,
        neighbourhoodId: booking.neighbourhoodId,
      };
      state.reviews.unshift(review);
      state.reviewOwners.set(review.id, userId);
      booking.reviewId = review.id;
      return ok(review);
    },

    /* -------------------------------------------------------- reliability */
    async getReliability(userId) {
      const r = getUserData(userId).reliability;
      return ok({ ...r, bookingRestricted: r.debts.some((d) => d.status !== "paid") });
    },
    async submitIncidentReason(userId, incidentId, reason) {
      const inc = getUserData(userId).reliability.incidents.find((i) => i.id === incidentId);
      if (!inc) return notFound("incident");
      inc.customerReason = reason;
      inc.reasonRequested = false;
      return ok(true as const);
    },
    async startDebtPayment(userId, debtId) {
      const state = getState();
      const u = getUserData(userId);
      const debt = u.reliability.debts.find((d) => d.id === debtId);
      if (!debt) return notFound("debt");
      if (debt.status === "paid") return err("CONFLICT");
      // DEMO ONLY: simulated card payment.
      debt.status = "paid";
      debt.paidAt = new Date().toISOString();
      u.reliability.bookingRestricted = u.reliability.debts.some((d) => d.status !== "paid");
      u.payments.unshift({
        id: uid(state, "pay"), kind: "penalty", bookingReference: debt.bookingReference, debtId: debt.id,
        method: "online_card", amount: debt.amount, status: "paid", createdAt: new Date().toISOString(),
        receiptNumber: `CZ-R-${String(state.seq).padStart(6, "0")}`, description: "Penalty",
      });
      return ok({ next: { type: "none" as const }, simulated: true });
    },

    /* ------------------------------------------------------------ support */
    async getSupportThread(userId, bookingReference) {
      return ok(findOrCreateThread(userId, bookingReference));
    },
    async sendSupportMessage(userId, input) {
      const state = getState();
      const u = getUserData(userId);
      const thread = u.threads.find((t) => t.id === input.threadId);
      if (!thread) return notFound("thread");
      const now = () => new Date().toISOString();
      const msg = (role: SupportMessage["role"], text: string): SupportMessage => ({ id: uid(state, "msg"), role, text, createdAt: now() });
      thread.messages.push(msg("customer", input.text));
      if (thread.status === "escalated") {
        thread.messages.push(msg("system", "ticket_open"));
      } else {
        const locale = await getLocale();
        thread.messages.push(msg("assistant", demoAssistantReply(input.text, locale)));
      }
      return ok(thread);
    },
    async escalateToTicket(userId, threadId) {
      const state = getState();
      const u = getUserData(userId);
      const thread = u.threads.find((t) => t.id === threadId);
      if (!thread) return notFound("thread");
      if (thread.ticketReference) {
        const existing = u.tickets.find((t) => t.reference === thread.ticketReference);
        if (existing) return ok(existing);
      }
      const ticket = {
        id: uid(state, "tk"), reference: `TCK-${String(state.seq + 4000)}`,
        subject: thread.messages.find((m) => m.role === "customer")?.text.slice(0, 80) ?? "Support request",
        status: "open" as const, createdAt: now(), bookingReference: thread.bookingReference,
      };
      u.tickets.unshift(ticket);
      thread.ticketReference = ticket.reference;
      thread.status = "escalated";
      thread.messages.push({ id: uid(state, "msg"), role: "system", text: "ticket_created", createdAt: now() });
      return ok(ticket);
    },
    async listTickets(userId) {
      return ok([...getUserData(userId).tickets]);
    },
  };
}

function now(): string {
  return new Date().toISOString();
}

