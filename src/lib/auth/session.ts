import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";
import { DEMO_COOKIE, findDemoUser } from "./demo-users";
import { roleFromAppMetadata } from "./roles";
import { homeForRole, type SessionUser } from "./types";

/**
 * Resolves the signed-in user for the current request (verified server-side).
 * Demo identities are only honoured in development demo mode.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (isDemoMode()) {
    const id = (await cookies()).get(DEMO_COOKIE)?.value;
    const u = findDemoUser(id);
    if (!u) return null;
    return {
      id: u.id, email: u.email, fullName: u.fullName, phone: u.phone, phoneVerified: u.phoneVerified,
      role: u.role, isDemo: true,
    };
  }
  if (!hasSupabaseEnv()) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const user = data.user;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      (typeof meta.full_name === "string" && meta.full_name) || user.email?.split("@")[0] || "";
    return {
      id: user.id,
      email: user.email ?? null,
      fullName,
      phone: user.phone || null,
      phoneVerified: Boolean(user.phone && user.phone_confirmed_at),
      role: roleFromAppMetadata(user.app_metadata),
      isDemo: false,
    };
  } catch {
    return null;
  }
});

/** Requires a signed-in CUSTOMER. Partners and admins are sent to their own dashboards. */
export async function requireCustomer(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "customer") redirect(homeForRole(user.role));
  return user;
}
