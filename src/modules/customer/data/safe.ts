import "server-only";
import { ConfigurationError } from "@/lib/config/data-mode";
import { err, type Result } from "./result";

/**
 * Wraps a repository call so pages render an explicit state instead of crashing.
 * Production never falls back to demo data: a misconfiguration surfaces as CONFIGURATION.
 */
export async function safeCall<T>(fn: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ConfigurationError) return err("CONFIGURATION", e.message);
    console.error("[customer data]", e);
    return err("UNKNOWN");
  }
}
