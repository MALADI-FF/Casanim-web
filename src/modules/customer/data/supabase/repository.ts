import type { CasanimRepository } from "../repository";
import { err } from "../result";

/**
 * Production repository — AWAITING THE APPROVED DATABASE SCHEMA.
 *
 * Every method currently resolves to `NOT_CONNECTED` so the UI shows an honest
 * "not connected" state instead of fake data or a fake success. When the schema is
 * approved, implement the methods one by one (see docs/BACKEND_INTERFACES.md for the
 * expected behaviour of each) using the shared server client from
 * `@/lib/supabase/server` and let Supabase RLS enforce ownership.
 *
 * Payments, booking confirmation, notifications and the AI assistant are server-side
 * responsibilities (payment provider webhooks, Edge Functions...) and are never faked here.
 */
export function createSupabaseRepository(): CasanimRepository {
  const notConnected = async (method: string) =>
    err("NOT_CONNECTED", `${method} is awaiting the approved database schema`);

  return new Proxy({} as CasanimRepository, {
    get(_target, prop) {
      if (typeof prop !== "string" || prop === "then") return undefined;
      return () => notConnected(prop);
    },
  });
}
