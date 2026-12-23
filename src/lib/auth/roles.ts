import type { AppRole } from "./types";

/** Database profile roles are the source of truth for CASANIM authorisation. */
export function roleFromProfileRole(value: unknown): AppRole {
  if (value === "super_admin" || value === "partner_manager" || value === "partner_staff") return value;
  return "customer";
}

/** Backward-compatible fallback for trusted app_metadata claims. */
export function roleFromAppMetadata(meta: Record<string, unknown> | null | undefined): AppRole {
  const role = meta?.role;
  if (role === "super_admin" || role === "admin") return "super_admin";
  if (role === "partner_manager" || role === "partner_staff" || role === "partner") {
    return role === "partner" ? "partner_manager" : role;
  }
  return "customer";
}
