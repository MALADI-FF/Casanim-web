import "server-only";
import { assertDataModeSafe, isDemoMode } from "@/lib/config/data-mode";
import type { CasanimRepository } from "./repository";
import { createDemoRepository } from "./demo/repository";
import { createSupabaseRepository } from "./supabase/repository";

let cached: CasanimRepository | null = null;

/**
 * The single entry point to customer data. Pages and actions never import a concrete
 * repository. Demo data is only reachable when explicitly enabled outside production.
 */
export function getRepository(): CasanimRepository {
  assertDataModeSafe();
  if (!cached) cached = isDemoMode() ? createDemoRepository() : createSupabaseRepository();
  return cached;
}

export * from "./result";
export type * from "./repository";
