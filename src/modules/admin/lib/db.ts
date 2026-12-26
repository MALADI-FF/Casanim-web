/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { cleanSearch } from "@/modules/admin/lib/params";

/**
 * Thin, untyped query helpers for the admin module.
 *
 * Every call runs with the signed-in administrator's session (publishable key), so Supabase RLS
 * remains the authority. There is no service-role client anywhere in this module.
 */
export type Row = Record<string, any>;
export type Filter = { col: string; op: "eq" | "neq" | "in" | "gte" | "lte" | "gt" | "lt" | "is" | "notnull"; value?: unknown };

export interface ListOptions {
  select?: string;
  filters?: Filter[];
  search?: { cols: string[]; q: string | undefined };
  order?: { col: string; asc?: boolean; nullsFirst?: boolean };
  thenOrder?: { col: string; asc?: boolean };
  page?: number;
  pageSize?: number;
}
export interface ListResult {
  rows: Row[];
  count: number;
  error: string | null;
}

export const PAGE_SIZE = 25;

export async function client(): Promise<any> {
  return await createClient();
}

function apply(query: any, filters: Filter[] = []) {
  for (const f of filters) {
    if (f.op === "notnull") { query = query.not(f.col, "is", null); continue; }
    if (f.value === undefined || f.value === null || f.value === "") continue;
    query = query[f.op](f.col, f.value);
  }
  return query;
}

export async function list(table: string, o: ListOptions = {}): Promise<ListResult> {
  try {
    const supabase = await client();
    const pageSize = o.pageSize ?? PAGE_SIZE;
    const page = Math.max(1, o.page ?? 1);
    let query = supabase.from(table).select(o.select ?? "*", { count: "exact" });
    query = apply(query, o.filters);
    const q = cleanSearch(o.search?.q);
    if (q && o.search) query = query.or(o.search.cols.map((c) => `${c}.ilike.%${q}%`).join(","));
    if (o.order) query = query.order(o.order.col, { ascending: o.order.asc ?? false, ...(o.order.nullsFirst !== undefined ? { nullsFirst: o.order.nullsFirst } : {}) });
    if (o.thenOrder) query = query.order(o.thenOrder.col, { ascending: o.thenOrder.asc ?? false });
    query = query.range((page - 1) * pageSize, page * pageSize - 1);
    const { data, count, error } = await query;
    if (error) return { rows: [], count: 0, error: error.message };
    return { rows: data ?? [], count: count ?? data?.length ?? 0, error: null };
  } catch (e) {
    return { rows: [], count: 0, error: e instanceof Error ? e.message : "Query failed" };
  }
}

/** Fetch every row of a (small, bounded) query. Used for aggregates; `truncated` flags a cap. */
export async function all(table: string, select: string, filters: Filter[] = [], cap = 5000): Promise<{ rows: Row[]; error: string | null; truncated: boolean }> {
  try {
    const supabase = await client();
    const { data, error } = await apply(supabase.from(table).select(select), filters).limit(cap);
    if (error) return { rows: [], error: error.message, truncated: false };
    return { rows: data ?? [], error: null, truncated: (data?.length ?? 0) >= cap };
  } catch (e) {
    return { rows: [], error: e instanceof Error ? e.message : "Query failed", truncated: false };
  }
}

export async function count(table: string, filters: Filter[] = []): Promise<number | null> {
  try {
    const supabase = await client();
    const { count: c, error } = await apply(supabase.from(table).select("*", { count: "exact", head: true }), filters);
    return error ? null : (c ?? 0);
  } catch {
    return null;
  }
}

export async function one(table: string, id: string, select = "*", col = "id"): Promise<{ row: Row | null; error: string | null }> {
  try {
    const supabase = await client();
    const { data, error } = await supabase.from(table).select(select).eq(col, id).maybeSingle();
    return { row: data ?? null, error: error?.message ?? null };
  } catch (e) {
    return { row: null, error: e instanceof Error ? e.message : "Query failed" };
  }
}

/** id → row lookup, used instead of embedded selects so every query stays a plain table read. */
export async function byIds(table: string, ids: Array<string | null | undefined>, select = "*", key = "id"): Promise<Map<string, Row>> {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  const map = new Map<string, Row>();
  if (!unique.length) return map;
  try {
    const supabase = await client();
    const { data } = await supabase.from(table).select(select).in(key, unique);
    for (const r of (data ?? []) as Row[]) map.set(String(r[key]), r);
  } catch {
    /* names simply fall back to ids */
  }
  return map;
}

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const sum = (rows: Row[], col: string): number => rows.reduce((s, r) => s + num(r[col]), 0);
