import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  AppNotification,
  Booking,
  DayAvailability,
  FeeConfig,
  Pitch,
  PitchSummary,
  PublicStats,
  Review,
} from "../../domain/types";
import type { CasanimRepository, PitchSearchParams } from "../repository";
import { err, ok } from "../result";

/* eslint-disable @typescript-eslint/no-explicit-any */

type DbRow = Record<string, any>;

const notConnected = async (method: string) =>
  err("NOT_CONNECTED", `${method} is not connected to a supported CASANIM workflow yet`);

const localeText = (value: unknown) => {
  const text = typeof value === "string" ? value : "";
  return { en: text, fr: text, ar: text };
};

function normalizeNeighbourhoodId(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const localDate = (value: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));

const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const localTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Casablanca",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));

function distanceKm(
  origin: { latitude: number; longitude: number } | undefined,
  latitude: number | null,
  longitude: number | null,
): number | null {
  if (!origin || latitude === null || longitude === null) return null;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(latitude - origin.latitude);
  const dLon = radians(longitude - origin.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(origin.latitude)) *
      Math.cos(radians(latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapPitch(row: DbRow): Pitch {
  const facility = row.facilities ?? row.facility ?? {};
  const rules = (row.pitch_availability_rules ?? [])
    .filter((rule: DbRow) => rule.is_active)
    .sort((a: DbRow, b: DbRow) => Number(a.weekday) - Number(b.weekday));
  const prices = (row.pitch_pricing ?? [])
    .filter((price: DbRow) => {
      const now = Date.now();
      return (
        Number(price.duration_minutes) === 60 &&
        (!price.valid_from || new Date(price.valid_from).getTime() <= now) &&
        (!price.valid_until || new Date(price.valid_until).getTime() > now)
      );
    })
    .sort((a: DbRow, b: DbRow) =>
      String(b.valid_from ?? "").localeCompare(String(a.valid_from ?? "")),
    );
  const photos = (row.pitch_photos ?? [])
    .filter((photo: DbRow) =>
      photo.approval_status === "approved" &&
      (!photo.is_demo || String(photo.storage_path ?? "").startsWith("https://") || String(photo.storage_path ?? "").startsWith("http://")),
    )
    .sort((a: DbRow, b: DbRow) => Number(a.sort_order) - Number(b.sort_order))
    .map((photo: DbRow) => ({
      url: photo.public_url ?? photo.url ?? photo.storage_path ?? "",
      alt: photo.alt_text || row.name || "CASANIM football pitch",
    }))
    .filter((photo: { url: string }) => Boolean(photo.url));

  const latitude = numberOrNull(facility.latitude);
  const longitude = numberOrNull(facility.longitude);
  const amenities = Array.isArray(facility.amenities) ? facility.amenities : [];
  const ratingAverage = numberOrNull(row.rating_average);
  const ratingCount = Number(row.rating_count ?? 0);
  const facilityRatingAverage = numberOrNull(facility.rating_average);
  const facilityRatingCount = Number(facility.rating_count ?? 0);

  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    facility: {
      id: String(facility.id ?? ""),
      slug: String(facility.slug ?? row.slug),
      name: String(facility.name ?? ""),
      approvalStatus: facility.status === "approved" ? "approved" : "pending",
      cityId: String(facility.city ?? "Casablanca").toLowerCase().replace(/\\s+/g, "-"),
      neighbourhoodId: normalizeNeighbourhoodId(facility.neighborhood),
      address: String(facility.address ?? ""),
      latitude: latitude ?? 0,
      longitude: longitude ?? 0,
      ratingAverage: facilityRatingAverage,
      ratingCount: facilityRatingCount,
      badges: facility.verified_at ? ["verified_facility"] : [],
      publicPhone: null,
      description: localeText(facility.description),
    },
    images: photos,
    amenities,
    dimensions: {
      lengthM: numberOrNull(row.length_m) ?? 0,
      widthM: numberOrNull(row.width_m) ?? 0,
    },
    surface: localeText(row.surface_type),
    openingHours: rules.map((rule: DbRow) => ({
      day: Number(rule.weekday),
      closed: false,
      open: String(rule.opens_at).slice(0, 5),
      close: String(rule.closes_at).slice(0, 5),
    })),
    pricePerHour: numberOrNull(prices[0]?.price_mad) ?? Number(row.base_price_mad ?? 0),
    ratingAverage,
    ratingCount,
    description: localeText(row.description),
    bookingRules: {
      minNoticeMinutes: 60,
      maxAdvanceDays: 14,
      notes: [],
    },
  };
}

function mapBooking(row: DbRow): Booking {
  const pitch = row.pitches ?? {};
  const facility = pitch.facilities ?? {};
  const startsAt = String(row.starts_at);
  const endsAt = String(row.ends_at);
  const paymentStatus =
    row.payment_status === "paid" ? "paid" :
    row.payment_status === "failed" ? "failed" :
    row.payment_status === "refunded" ? "refunded" :
    row.payment_method === "pay_at_facility" ? "due_at_facility" : "processing";

  return {
    id: String(row.id),
    reference: String(row.booking_code),
    code: String(row.booking_code),
    pitchId: String(row.pitch_id),
    pitchSlug: String(pitch.slug ?? ""),
    pitchName: String(pitch.name ?? ""),
    facilityName: String(facility.name ?? ""),
    cityId: String(facility.city ?? "Casablanca").toLowerCase(),
    neighbourhoodId: normalizeNeighbourhoodId(facility.neighborhood),
    address: String(facility.address ?? ""),
    latitude: numberOrNull(facility.latitude) ?? 0,
    longitude: numberOrNull(facility.longitude) ?? 0,
    date: localDate(startsAt),
    start: localTime(startsAt),
    end: localTime(endsAt),
    status: String(row.status) as Booking["status"],
    paymentMethod: String(row.payment_method) as Booking["paymentMethod"],
    paymentStatus: paymentStatus as Booking["paymentStatus"],
    price: {
      pitchPrice: Number(row.pitch_price_mad ?? 0),
      casanimFee: Number(row.platform_fee_mad ?? 0),
      total: Number(row.total_customer_mad ?? 0),
      currency: "MAD",
    },
    createdAt: String(row.created_at),
    confirmBy: row.confirmation_deadline ? String(row.confirmation_deadline) : null,
    checkedInAt: row.checked_in_at ? String(row.checked_in_at) : null,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    cancelledBy: null,
    refundAmount: null,
    modification: null,
    appeal: null,
    reviewId: null,
    publicNote: null,
  };
}

function casablancaLocalToIso(date: string, time: string) {
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Casablanca",
    timeZoneName: "longOffset",
    hour: "2-digit",
  }).formatToParts(guess);
  const offset = parts.find((part) => part.type === "timeZoneName")?.value.replace("GMT", "") || "+00:00";
  return new Date(`${date}T${time}:00${offset}`).toISOString();
}

const NOTIFICATION_TYPES = new Set([
  "booking_update",
  "payment_update",
  "refund_update",
  "modification_request",
  "reminder_24h",
  "reminder_1h",
  "review_invitation",
  "appeal_update",
  "availability_alert",
  "waitlist_open",
  "reliability_warning",
  "announcement",
]);

function mapNotification(row: DbRow): AppNotification {
  const rawPayload = row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
    ? row.payload as DbRow
    : {};
  const type = NOTIFICATION_TYPES.has(String(row.notification_type))
    ? String(row.notification_type) as AppNotification["type"]
    : "announcement";
  const params = Object.fromEntries(
    Object.entries(rawPayload).filter(([, value]) =>
      typeof value === "string" || typeof value === "number",
    ),
  ) as Record<string, string | number>;
  const rawHref = typeof rawPayload.href === "string" ? rawPayload.href : null;
  const href = rawHref?.startsWith("/") && !rawHref.startsWith("//") ? rawHref : null;

  return {
    id: String(row.id),
    type,
    params,
    ...(type === "announcement"
      ? {
          message: {
            title: localeText(String(row.title ?? "")),
            body: localeText(String(row.body ?? "")),
          },
        }
      : {}),
    createdAt: String(row.created_at),
    readAt: row.read_at ? String(row.read_at) : null,
    href,
  };
}

function mapReview(row: DbRow): Review {
  const pitch = row.pitches ?? row.pitch ?? {};
  const facility = pitch.facilities ?? pitch.facility ?? {};
  return {
    id: String(row.id),
    authorName: "CASANIM player",
    pitchId: String(row.pitch_id),
    pitchSlug: String(pitch.slug ?? ""),
    pitchName: String(pitch.name ?? ""),
    facilityName: String(facility.name ?? ""),
    pitchRating: Number(row.pitch_rating ?? 0),
    facilityRating: Number(row.facility_rating ?? 0),
    comment: String(row.comment ?? ""),
    photos: Array.isArray(row.photo_paths) ? row.photo_paths : [],
    createdAt: String(row.created_at),
    updatedAt: String(row.created_at),
    neighbourhoodId: facility.neighborhood ? normalizeNeighbourhoodId(facility.neighborhood) : undefined,
  };
}

async function loadCatalogRows() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pitches")
    .select(
      "id,name,slug,description,category,surface_type,length_m,width_m,base_price_mad,status,facilities!inner(id,name,slug,description,address,neighborhood,city,latitude,longitude,amenities,status,verified_at),pitch_photos(id,storage_path,alt_text,sort_order,is_demo,approval_status),pitch_availability_rules(id,weekday,opens_at,closes_at,is_active),pitch_pricing(id,duration_minutes,price_mad,valid_from,valid_until)",
    )
    .eq("status", "published")
    .eq("facilities.status", "approved")
    .eq("category", "5v5")
    .limit(500);

  if (error) return { error, rows: [] as DbRow[] };
  return { error: null, rows: (data ?? []) as DbRow[] };
}

async function getPitchRatingMap(rows: DbRow[]) {
  const ids = rows.map((row) => String(row.id));
  const ratings = new Map<string, { pitch: number[]; facility: number[] }>();
  if (ids.length === 0) return ratings;

  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select("pitch_id,pitch_rating,facility_rating")
    .eq("status", "published")
    .in("pitch_id", ids);

  for (const review of (data ?? []) as DbRow[]) {
    const current = ratings.get(String(review.pitch_id)) ?? { pitch: [], facility: [] };
    current.pitch.push(Number(review.pitch_rating));
    current.facility.push(Number(review.facility_rating));
    ratings.set(String(review.pitch_id), current);
  }
  return ratings;
}

function average(values: number[]) {
  return values.length
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
    : null;
}

function withRatings(row: DbRow, ratings: Map<string, { pitch: number[]; facility: number[] }>) {
  const current = ratings.get(String(row.id));
  const facility = row.facilities ?? {};
  return {
    ...row,
    rating_average: average(current?.pitch ?? []),
    rating_count: current?.pitch.length ?? 0,
    facilities: {
      ...facility,
      rating_average: average(current?.facility ?? []),
      rating_count: current?.facility.length ?? 0,
    },
  };
}

function toSummary(
  pitch: Pitch,
  params: PitchSearchParams,
  date: string,
): PitchSummary {
  return {
    pitch,
    distanceKm: distanceKm(params.origin, pitch.facility.latitude, pitch.facility.longitude),
    availableSlotCount: null,
    nextSlots: [],
    matchesRequestedTime: null,
    searchedDate: date,
  };
}

export function createSupabaseRepository(): CasanimRepository {
  const implemented: Partial<CasanimRepository> = {
    async listNotifications(userId, limit) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("notifications")
        .select("id,user_id,notification_type,title,body,payload,read_at,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(Math.max(1, Math.min(limit ?? 50, 100)));
      if (error) return err("UNKNOWN", error.message);
      return ok(((data ?? []) as DbRow[]).map(mapNotification));
    },

    async markNotificationsRead(userId, ids) {
      const supabase = await createClient();
      let query = supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", userId)
        .is("read_at", null);
      if (ids !== "all") {
        if (ids.length === 0) return ok(true as const);
        query = query.in("id", ids);
      }
      const { error } = await query;
      if (error) return err("UNKNOWN", error.message);
      return ok(true as const);
    },

    async listBookings() {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("bookings")
        .select("id,booking_code,pitch_id,starts_at,ends_at,status,payment_method,payment_status,pitch_price_mad,platform_fee_mad,total_customer_mad,created_at,confirmation_deadline,checked_in_at,cancelled_at,pitches!inner(name,slug,facilities!inner(name,address,neighborhood,city,latitude,longitude))")
        .order("starts_at", { ascending: false });
      if (error) return err("UNKNOWN", error.message);
      return ok(((data ?? []) as DbRow[]).map(mapBooking));
    },

    async getBooking(_userId, reference) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("bookings")
        .select("id,booking_code,pitch_id,starts_at,ends_at,status,payment_method,payment_status,pitch_price_mad,platform_fee_mad,total_customer_mad,created_at,confirmation_deadline,checked_in_at,cancelled_at,pitches!inner(name,slug,facilities!inner(name,address,neighborhood,city,latitude,longitude))")
        .eq("booking_code", reference)
        .maybeSingle();
      if (error) return err("UNKNOWN", error.message);
      return ok(data ? mapBooking(data as DbRow) : null);
    },

    async createBooking(_userId, input) {
      if (!input.acceptedCancellationTerms) return err("TERMS_NOT_ACCEPTED");
      if (input.paymentMethod === "online_card") {
        return err("NOT_CONNECTED", "Online card payments are not available until a payment provider is connected.");
      }
      const supabase = await createClient();
      const { data: bookingId, error } = await supabase.rpc("request_booking", {
        p_pitch_id: input.pitchId,
        p_starts_at: casablancaLocalToIso(input.date, input.start),
        p_duration_minutes: 60,
        p_payment_method: input.paymentMethod,
        p_policy_version: "casanim-policy-v1",
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes("slot") || message.includes("available") || message.includes("blocked")) {
          return err("SLOT_UNAVAILABLE", error.message);
        }
        if (message.includes("verified phone")) return err("PHONE_NOT_VERIFIED", error.message);
        if (message.includes("one booking per customer")) return err("CONFLICT", error.message);
        return err("UNKNOWN", error.message);
      }
      const { data: booking, error: readError } = await supabase
        .from("bookings")
        .select("id,booking_code,pitch_id,starts_at,ends_at,status,payment_method,payment_status,pitch_price_mad,platform_fee_mad,total_customer_mad,created_at,confirmation_deadline,checked_in_at,cancelled_at,pitches!inner(name,slug,facilities!inner(name,address,neighborhood,city,latitude,longitude))")
        .eq("id", bookingId)
        .single();
      if (readError || !booking) return err("UNKNOWN", readError?.message ?? "Booking could not be loaded after creation.");
      return ok({
        booking: mapBooking(booking as DbRow),
        next: { type: "none" },
        simulated: false,
      });
    },
    async searchPitches(params) {
      const { rows, error } = await loadCatalogRows();
      if (error) return err("UNKNOWN", error.message);
      const ratings = await getPitchRatingMap(rows);
      const date = params.date ?? new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });

      let items = rows.map((row) => {
        const pitch = mapPitch(withRatings(row, ratings));
        return toSummary(pitch, params, date);
      });

      const query = params.q?.trim().toLocaleLowerCase();
      if (query) {
        items = items.filter(({ pitch }) =>
          [pitch.name, pitch.facility.name, pitch.facility.address, pitch.facility.neighbourhoodId]
            .some((value) => value.toLocaleLowerCase().includes(query)),
        );
      }
      if (params.cityId) {
        const city = params.cityId.toLocaleLowerCase();
        items = items.filter(({ pitch }) =>
          pitch.facility.cityId === city ||
          (city === "casablanca" && pitch.facility.cityId === "casablanca"),
        );
      }
      if (params.neighbourhoodId) {
        items = items.filter(({ pitch }) => pitch.facility.neighbourhoodId === params.neighbourhoodId);
      }
      if (params.priceMin !== undefined) {
        items = items.filter(({ pitch }) => pitch.pricePerHour >= params.priceMin!);
      }
      if (params.priceMax !== undefined) {
        items = items.filter(({ pitch }) => pitch.pricePerHour <= params.priceMax!);
      }
      if (params.ratingMin !== undefined) {
        items = items.filter(({ pitch }) => (pitch.ratingAverage ?? 0) >= params.ratingMin!);
      }
      if (params.amenities?.length) {
        items = items.filter(({ pitch }) =>
          params.amenities!.every((amenity) => pitch.amenities.includes(amenity)),
        );
      }

      // Availability is a live database result, not a guessed empty state.
      // Only query the pitches that survived the catalogue filters, then paginate below.
      items = await Promise.all(items.map(async (item) => {
        const availability = await implemented.getAvailability!(item.pitch.id, date, 1);
        if (!availability.ok) throw new Error(availability.error.detail ?? availability.error.code);
        const day = availability.data[0];
        const free = day?.slots.filter((slot) => slot.status === "available") ?? [];
        return {
          ...item,
          availableSlotCount: free.length,
          nextSlots: free.slice(0, 3).map((slot) => slot.start),
          matchesRequestedTime: params.time
            ? free.some((slot) => slot.start === params.time)
            : null,
        };
      }));

      if (params.availableOnly) {
        items = items.filter((item) => (item.availableSlotCount ?? 0) > 0);
      }

      if (params.sort === "price") {
        items.sort((a, b) => a.pitch.pricePerHour - b.pitch.pricePerHour);
      } else if (params.sort === "rating") {
        items.sort((a, b) => (b.pitch.ratingAverage ?? 0) - (a.pitch.ratingAverage ?? 0));
      } else if (params.origin) {
        items.sort((a, b) => (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY));
      }

      const total = items.length;
      const start = (params.page - 1) * params.pageSize;
      return ok({
        items: items.slice(start, start + params.pageSize),
        total,
        page: params.page,
        pageSize: params.pageSize,
      });
    },

    async getFeaturedPitches(limit, date) {
      const result = await implemented.searchPitches!({
        cityId: "casablanca",
        date,
        sort: "rating",
        page: 1,
        pageSize: Math.max(1, Math.min(limit, 24)),
      });
      return result.ok ? ok(result.data.items) : result;
    },

    async getPitchBySlug(slug) {
      const { rows, error } = await loadCatalogRows();
      if (error) return err("UNKNOWN", error.message);
      const row = rows.find((item) => item.slug === slug);
      if (!row) return ok(null);
      const ratings = await getPitchRatingMap([row]);
      return ok(mapPitch(withRatings(row, ratings)));
    },

    async getAvailability(pitchId, fromDate, days) {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("get_pitch_availability", {
        p_pitch_id: pitchId,
        p_from_date: fromDate,
        p_days: Math.max(1, Math.min(days, 14)),
      });
      if (error) return err("UNKNOWN", error.message);

      const grouped = new Map<string, DayAvailability>();
      for (const row of (data ?? []) as DbRow[]) {
        const date = String(row.day);
        const current = grouped.get(date) ?? { date, closed: false, slots: [] };
        current.slots.push({
          date,
          start: localTime(String(row.starts_at)),
          end: localTime(String(row.ends_at)),
          status: row.status === "available" ? "available" : row.status === "past" ? "past" : "unavailable",
          price: Number(row.price_mad ?? 0),
        });
        grouped.set(date, current);
      }

      const output: DayAvailability[] = [];
      for (let index = 0; index < Math.max(1, Math.min(days, 14)); index += 1) {
        const date = new Date(`${fromDate}T12:00:00Z`);
        date.setUTCDate(date.getUTCDate() + index);
        const key = date.toISOString().slice(0, 10);
        output.push(grouped.get(key) ?? { date: key, closed: true, slots: [] });
      }
      return ok(output);
    },

    async getReliability(userId) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("customer_incidents")
        .select("id,booking_id,incident_type,status,warning_level,debt_amount_mad,debt_paid_at,created_at")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false });
      if (error) return err("UNKNOWN", error.message);

      const incidents = (data ?? []) as DbRow[];
      const bookingIds = [...new Set(incidents.map((row) => row.booking_id).filter(Boolean).map(String))];
      const bookingCodes = new Map<string, string>();
      if (bookingIds.length) {
        const { data: bookings, error: bookingError } = await supabase
          .from("bookings")
          .select("id,booking_code")
          .in("id", bookingIds);
        if (bookingError) return err("UNKNOWN", bookingError.message);
        for (const booking of (bookings ?? []) as DbRow[]) {
          bookingCodes.set(String(booking.id), String(booking.booking_code));
        }
      }

      const activeIncidents = incidents.filter((row) => row.status === "active");
      const mappedIncidents = incidents.map((row) => ({
        id: String(row.id),
        kind: String(row.incident_type) as "no_show" | "late_cancellation",
        bookingReference: row.booking_id ? bookingCodes.get(String(row.booking_id)) ?? "" : "",
        occurredAt: String(row.created_at),
        reasonRequested: row.status === "active",
        customerReason: null,
        active: row.status === "active",
      }));
      const debts = incidents
        .filter((row) => Number(row.debt_amount_mad ?? 0) > 0)
        .map((row) => ({
          id: String(row.id),
          reason: localeText(row.incident_type === "no_show" ? "No-show penalty" : "Late cancellation penalty"),
          amount: Number(row.debt_amount_mad),
          status: row.debt_paid_at ? "paid" as const : "unpaid" as const,
          createdAt: String(row.created_at),
          paidAt: row.debt_paid_at ? String(row.debt_paid_at) : null,
          bookingReference: row.booking_id ? bookingCodes.get(String(row.booking_id)) ?? null : null,
        }));

      const latestIncidentAt = activeIncidents[0]?.created_at;
      let consecutiveSuccessfulBookings = 0;
      let bookingQuery = supabase
        .from("bookings")
        .select("id,starts_at")
        .eq("customer_id", userId)
        .eq("status", "completed")
        .order("starts_at", { ascending: false })
        .limit(100);
      if (latestIncidentAt) bookingQuery = bookingQuery.gt("starts_at", String(latestIncidentAt));
      const { data: completed, error: completedError } = await bookingQuery;
      if (completedError) return err("UNKNOWN", completedError.message);
      consecutiveSuccessfulBookings = completed?.length ?? 0;

      return ok({
        activeStrikes: activeIncidents.length,
        consecutiveSuccessfulBookings,
        incidents: mappedIncidents,
        debts,
        bookingRestricted: debts.some((debt) => debt.status !== "paid"),
      });
    },

    async getPitchReviews(pitchId, limit) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("reviews")
        .select("id,pitch_id,pitch_rating,facility_rating,comment,photo_paths,created_at,pitches!inner(id,slug,name,facilities!inner(name,neighborhood))")
        .eq("pitch_id", pitchId)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(Math.max(1, Math.min(limit, 50)));
      if (error) return err("UNKNOWN", error.message);
      return ok(((data ?? []) as DbRow[]).map(mapReview));
    },

    async getRecentReviews(limit) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("reviews")
        .select("id,pitch_id,pitch_rating,facility_rating,comment,photo_paths,created_at,pitches!inner(id,slug,name,facilities!inner(name,neighborhood))")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(Math.max(1, Math.min(limit, 50)));
      if (error) return err("UNKNOWN", error.message);
      return ok(((data ?? []) as DbRow[]).map(mapReview));
    },

    async getPublicStats() {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("get_public_stats").single();
      if (error) return err("UNKNOWN", error.message);
      const stats = data as {
        facilities?: number | string | null;
        pitches?: number | string | null;
        completed_bookings?: number | string | null;
      } | null;
      return ok({
        facilities: Number(stats?.facilities ?? 0),
        pitches: Number(stats?.pitches ?? 0),
        completedBookings: Number(stats?.completed_bookings ?? 0),
      } satisfies PublicStats);
    },

    async getFeeConfig() {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("platform_settings")
        .select("key,value")
        .in("key", ["monetization_model", "commission_percent", "maintenance_fee_mad"]);
      if (error) return err("UNKNOWN", error.message);
      const settings = new Map(((data ?? []) as DbRow[]).map((row) => [row.key, row.value]));
      const model = String(settings.get("monetization_model") ?? "undecided");
      const config: FeeConfig =
        model === "commission"
          ? { mode: "percentage", value: Number(settings.get("commission_percent") ?? 5), appliesTo: [] }
          : model === "maintenance_fee"
            ? { mode: "fixed", value: Number(settings.get("maintenance_fee_mad") ?? 5), appliesTo: [] }
            : { mode: "none", value: 0, appliesTo: [] };
      return ok(config);
    },
  };

  return new Proxy(implemented as CasanimRepository, {
    get(target, property, receiver) {
      if (typeof property !== "string" || property === "then") return undefined;
      if (property in target) return Reflect.get(target, property, receiver);
      return () => notConnected(property);
    },
  });
}
