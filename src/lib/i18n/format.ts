import { LOCALE_META, type Locale } from "./config";

export const FACILITY_TIME_ZONE = "Africa/Casablanca";

/** Parses a plain calendar date (YYYY-MM-DD) without any timezone drift. */
function parseDateOnly(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
}

export function formatMoney(amount: number, locale: Locale): string {
  const n = new Intl.NumberFormat(LOCALE_META[locale].intl, {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
  return locale === "ar" ? `${n} د.م.` : `${n} DH`;
}

export function formatNumber(value: number, locale: Locale, digits = 1): string {
  return new Intl.NumberFormat(LOCALE_META[locale].intl, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatDate(
  date: string,
  locale: Locale,
  style: "short" | "long" | "weekday" = "long",
): string {
  const options: Intl.DateTimeFormatOptions =
    style === "short"
      ? { day: "numeric", month: "short", timeZone: "UTC" }
      : style === "weekday"
        ? { weekday: "short", day: "numeric", timeZone: "UTC" }
        : { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" };
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, options).format(parseDateOnly(date));
}

export function formatWeekday(date: string, locale: Locale, width: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, { weekday: width, timeZone: "UTC" }).format(
    parseDateOnly(date),
  );
}

export function formatWeekdayIndex(day: number, locale: Locale, width: "short" | "long" = "long"): string {
  // 2023-01-01 is a Sunday → index 0.
  const d = new Date(Date.UTC(2023, 0, 1 + day, 12));
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, { weekday: width, timeZone: "UTC" }).format(d);
}

/** Formats an ISO instant in the facility time zone (Casablanca). */
export function formatInstant(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: FACILITY_TIME_ZONE,
  }).format(new Date(iso));
}

export function formatClock(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_META[locale].intl, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: FACILITY_TIME_ZONE,
  }).format(new Date(iso));
}

export function formatDistance(km: number, locale: Locale): string {
  if (km < 1) return `${Math.round(km * 10) * 100} m`;
  return `${formatNumber(km, locale, 1)} km`;
}

/** "19:00" style times are already 24h; this keeps a single place to change that later. */
export function formatTimeRange(start: string, end: string): string {
  return `${start} – ${end}`;
}
