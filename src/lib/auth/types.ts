export type AppRole = "customer" | "partner_manager" | "partner_staff" | "super_admin";

export interface SessionUser {
  id: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  phoneVerified: boolean;
  /** Loaded from the protected profiles row, never from user-editable metadata. */
  role: AppRole;
  isDemo: boolean;
}

export function homeForRole(role: AppRole): string {
  switch (role) {
    case "super_admin":
      return "/admin";
    case "partner_manager":
    case "partner_staff":
      return "/partner";
    default:
      return "/account";
  }
}

/** Only same-site relative paths are accepted as post-login destinations. */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
