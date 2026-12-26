export type SearchParams = Record<string, string | string[] | undefined>;

export function param(sp: SearchParams, key: string): string | undefined {
  const v = sp[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim() : undefined;
}

export function pageParam(sp: SearchParams): number {
  const n = Number.parseInt(param(sp, "page") ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

/** Build a query string from current params with overrides (undefined removes a key). */
export function withParams(sp: SearchParams, overrides: Record<string, string | undefined>): string {
  const out = new URLSearchParams();
  const merged: Record<string, string | undefined> = {};
  for (const k of Object.keys(sp)) merged[k] = param(sp, k);
  Object.assign(merged, overrides);
  for (const [k, v] of Object.entries(merged)) if (v) out.set(k, v);
  const s = out.toString();
  return s ? `?${s}` : "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string | undefined): v is string => Boolean(v && UUID.test(v));

/** Accept only a known option value (otherwise the filter is ignored). */
export function oneOf<T extends string>(v: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.includes(v as T) ? (v as T) : undefined;
}

export function isoDate(v: string | undefined): string | undefined {
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
}

/** Strip characters that would change the meaning of a PostgREST `or()` expression. */
export function cleanSearch(q: string | undefined): string {
  return (q ?? "").replace(/[,()*%\\:]/g, " ").trim().slice(0, 80);
}
