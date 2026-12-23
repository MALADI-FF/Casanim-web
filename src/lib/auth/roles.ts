import type { AppRole } from "./types";

/**
 * ASSUMPTION (to be aligned with the approved schema / admin module):
 * the user's role is carried in the server-controlled `app_metadata.role` claim
 * (`customer` | `partner` | `admin`). `app_metadata` can only be written by trusted
 * server code, never by the end user. Unknown or missing values are treated as `customer`,
 * so a misconfiguration can never elevate privileges.
 *
 * This is the only place that needs to change if roles move to a table / custom claim.
 */
export function roleFromAppMetadata(meta: Record<string, unknown> | null | undefined): AppRole {
  const role = meta?.role;
  if (role === "admin" || role === "super_admin") return "admin";
  if (role === "partner") return "partner";
  return "customer";
}
