import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";
import { DEMO_COOKIE, findDemoUser } from "./demo-users";
import { roleFromProfileRole } from "./roles";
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
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,status,full_name,phone_e164,phone_verified_at")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile || profile.status !== "active") return null;

    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      profile.full_name ||
      (typeof meta.full_name === "string" && meta.full_name) ||
      user.email?.split("@")[0] ||
      "";
    const phone = profile.phone_e164 || user.phone || null;
    return {
      id: user.id,
      email: user.email ?? null,
      fullName,
      phone,
      phoneVerified: Boolean(profile.phone_verified_at || (user.phone && user.phone_confirmed_at)),
      role: roleFromProfileRole(profile.role),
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

/** Requires a signed-in super administrator (profiles.role = 'super_admin'). Everyone else is denied. */
export async function requireSuperAdmin(next = "/admin"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "super_admin") redirect("/forbidden");
  return user;
}
