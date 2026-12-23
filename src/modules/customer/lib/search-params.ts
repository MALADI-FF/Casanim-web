import { CITIES, DEFAULT_CITY_ID, getCity, getNeighbourhood } from "../config/cities";
import { isValidDate, isValidTime } from "../domain/booking-rules";
import type { AmenityId } from "../domain/types";
import type { PitchSearchParams, PitchSort } from "../data/repository";
import { AMENITY_ORDER } from "./icons";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 8;

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const num = (v: string | undefined): number | undefined => {
  if (v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export interface ParsedSearch {
  params: PitchSearchParams;
  /** Normalised values for re-rendering the form and building pagination links. */
  form: {
    q: string;
    city: string;
    area: string;
    date: string;
    time: string;
    price: string;
    avail: boolean;
    rating: string;
    amenities: AmenityId[];
    sort: PitchSort;
    near: string;
    lat: string;
    lng: string;
  };
  hasOrigin: boolean;
  sortExplicit: boolean;
}

/** Turns untrusted URL parameters into a validated search. Unknown/invalid values are dropped. */
export function parseSearchParams(sp: RawSearchParams): ParsedSearch {
  const cityRaw = first(sp.city);
  const city = getCity(cityRaw ?? "")?.enabled ? (cityRaw as string) : DEFAULT_CITY_ID;
  const areaRaw = first(sp.area) ?? "";
  const area = getNeighbourhood(city, areaRaw) ? areaRaw : "";
  const dateRaw = first(sp.date);
  const date = isValidDate(dateRaw) ? dateRaw : "";
  const timeRaw = first(sp.time);
  const time = isValidTime(timeRaw) ? timeRaw : "";

  const amenityList = ([] as string[])
    .concat(sp.amenity ?? [])
    .filter((a): a is AmenityId => (AMENITY_ORDER as string[]).includes(a));

  const priceMax = num(first(sp.price));
  const ratingMin = num(first(sp.rating));

  // Location: GPS coordinates, or a manually picked neighbourhood.
  const lat = num(first(sp.lat));
  const lng = num(first(sp.lng));
  const nearRaw = first(sp.near) ?? "";
  const nearHood = getNeighbourhood(city, nearRaw);
  let origin: PitchSearchParams["origin"];
  if (lat !== undefined && lng !== undefined && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    origin = { latitude: lat, longitude: lng };
  } else if (nearHood) {
    origin = { latitude: nearHood.latitude, longitude: nearHood.longitude };
  }

  const sortRaw = first(sp.sort);
  const sortExplicit = sortRaw === "distance" || sortRaw === "price" || sortRaw === "rating";
  const sort: PitchSort = sortExplicit ? (sortRaw as PitchSort) : origin ? "distance" : "rating";
  const page = Math.max(1, Math.floor(num(first(sp.page)) ?? 1));

  const params: PitchSearchParams = {
    q: first(sp.q)?.slice(0, 80) || undefined,
    cityId: city,
    neighbourhoodId: area || undefined,
    date: date || undefined,
    time: time || undefined,
    priceMax: priceMax && priceMax > 0 ? priceMax : undefined,
    ratingMin: ratingMin && ratingMin > 0 && ratingMin <= 5 ? ratingMin : undefined,
    availableOnly: first(sp.avail) === "1" || undefined,
    amenities: amenityList.length ? amenityList : undefined,
    sort,
    origin,
    page,
    pageSize: PAGE_SIZE,
  };

  return {
    params,
    hasOrigin: Boolean(origin),
    sortExplicit,
    form: {
      q: params.q ?? "",
      city,
      area,
      date,
      time,
      price: params.priceMax ? String(params.priceMax) : "",
      avail: Boolean(params.availableOnly),
      rating: params.ratingMin ? String(params.ratingMin) : "",
      amenities: amenityList,
      sort,
      near: nearHood ? nearRaw : "",
      lat: lat !== undefined && !nearHood ? String(lat) : lat !== undefined ? String(lat) : "",
      lng: lng !== undefined ? String(lng) : "",
    },
  };
}

/** Serialises the normalised form back to a query string (used by pagination links). */
export function toQueryString(form: ParsedSearch["form"], extra: Record<string, string> = {}): string {
  const u = new URLSearchParams();
  if (form.q) u.set("q", form.q);
  if (form.city !== DEFAULT_CITY_ID) u.set("city", form.city);
  if (form.area) u.set("area", form.area);
  if (form.date) u.set("date", form.date);
  if (form.time) u.set("time", form.time);
  if (form.price) u.set("price", form.price);
  if (form.avail) u.set("avail", "1");
  if (form.rating) u.set("rating", form.rating);
  for (const a of form.amenities) u.append("amenity", a);
  u.set("sort", form.sort);
  if (form.near) u.set("near", form.near);
  if (form.lat && form.lng) {
    u.set("lat", form.lat);
    u.set("lng", form.lng);
  }
  for (const [k, v] of Object.entries(extra)) u.set(k, v);
  return u.toString();
}

export const ENABLED_CITIES = CITIES;
