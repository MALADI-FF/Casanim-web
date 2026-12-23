export type AppRole = "customer" | "partner" | "admin";

export interface SessionUser {
  id: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  phoneVerified: boolean;
  /** Derived from the verified JWT/claims on the server — see lib/auth/roles.ts. */
  role: AppRole;
  /** True only for development demo identities. */
  isDemo: boolean;
}

/** Where each role lands after signing in. */
export function homeForRole(role: AppRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "partner":
      return "/partner";
    default:
      return "/account";
  }
}

/** Only same-site relative paths are accepted as post-login destinations (open-redirect guard). */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
