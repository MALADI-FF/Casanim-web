/**
 * Data mode switch.
 *
 *  - `supabase` (default): production behaviour. Until the approved database schema is
 *    connected, data-backed screens show an explicit "not connected" state.
 *  - `demo`: seeded in-memory data for LOCAL DEVELOPMENT ONLY. It is refused when
 *    NODE_ENV === "production" so fake data can never be served silently.
 */
export type DataMode = "supabase" | "demo";

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function requestedDataMode(): DataMode {
  return process.env.CASANIM_DATA_MODE === "demo" ? "demo" : "supabase";
}

/** True only for `demo` mode outside production. */
export function isDemoMode(): boolean {
  return requestedDataMode() === "demo" && process.env.NODE_ENV !== "production";
}

/** Throws when demo data was requested in production. Called by every data entry point. */
export function assertDataModeSafe(): void {
  if (requestedDataMode() === "demo" && process.env.NODE_ENV === "production") {
    throw new ConfigurationError(
      "CASANIM_DATA_MODE=demo is not allowed in production. Set CASANIM_DATA_MODE=supabase.",
    );
  }
}

export function hasSupabaseEnv(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
