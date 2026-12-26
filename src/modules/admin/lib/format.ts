export const TZ = "Africa/Casablanca";

export function fmtMoney(v: unknown): string {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return "—";
  return `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(n)} DH`;
}

export function fmtNumber(v: number | null | undefined): string {
  return v === null || v === undefined ? "—" : new Intl.NumberFormat("en-GB").format(v);
}

export function fmtDateTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return Number.isNaN(d.valueOf()) ? String(v) : d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
}

export function fmtDate(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return Number.isNaN(d.valueOf()) ? String(v) : d.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: TZ });
}

export function fmtTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return Number.isNaN(d.valueOf()) ? String(v) : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

export function relativeTime(v: unknown, now = Date.now()): string {
  if (!v) return "—";
  const t = new Date(String(v)).valueOf();
  if (Number.isNaN(t)) return "—";
  const s = Math.round((now - t) / 1000);
  const abs = Math.abs(s);
  const unit = abs < 60 ? [s, "s"] : abs < 3600 ? [Math.round(s / 60), "min"] : abs < 86400 ? [Math.round(s / 3600), "h"] : [Math.round(s / 86400), "d"];
  const [n, u] = unit as [number, string];
  return n >= 0 ? `${n}${u} ago` : `in ${-n}${u}`;
}

export function label(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  return String(v).replaceAll("_", " ");
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

/** UTC offset of Casablanca on a given instant, e.g. "+01:00" (Morocco shifts to +00:00 during Ramadan). */
function offsetAt(date: Date): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "GMT+01:00";
  const m = /GMT([+-]\d{2}:\d{2})?/.exec(part);
  return m?.[1] ?? "+00:00";
}

/** ISO start/end (exclusive) of the Casablanca calendar day containing `now`. */
export function casablancaDayRange(now = new Date()): { start: string; end: string; day: string } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const next = new Date(`${day}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const nextDay = next.toISOString().slice(0, 10);
  const start = new Date(`${day}T00:00:00${offsetAt(now)}`);
  const end = new Date(`${nextDay}T00:00:00${offsetAt(next)}`);
  return { start: start.toISOString(), end: end.toISOString(), day };
}

export function dayKey(v: unknown): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(String(v)));
}
