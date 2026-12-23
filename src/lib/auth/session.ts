import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";
import { DEMO_COOKIE, findDemoUser } from "./demo-users";
import { roleFromProfileRole } from "./roles";
import { homeForRole, type SessionUser } from "./types";

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (isDemoMode()) {
    const id = (await cookies()).get(DEMO_COOKIE)?.value;
    const u = findDemoUser(id);
    if (!u) return null;
    return {
      id: u.id, email: u.email, fullName: u.fullName, phone: u.phone, phoneVerified: u.phoneVerified,
      role: u.role === "admin" ? "super_admin" : u.role === "partner" ? "partner_manager" : "customer",
      isDemo: true,
    };
  }
  if (!hasSupabaseEnv()) return null;
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return null;
    const user = authData.user;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,status,full_name,phone_e164,phone_verified_at")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile || profile.status !== "active") return null;
    return {
      id: user.id,
      email: user.email ?? null,
      fullName: profile.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "",
      phone: profile.phone_e164 || user.phone || null,
      phoneVerified: Boolean(profile.phone_verified_at || (user.phone && user.phone_confirmed_at)),
      role: roleFromProfileRole(profile.role),
      isDemo: false,
    };
  } catch {
    return null;
  }
});

export async function requireCustomer(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "customer") redirect(homeForRole(user.role));
  return user;
}

export async function requireSuperAdmin(next = "/admin"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "super_admin") redirect("/forbidden");
  return user;
}

export async function requirePartner(next = "/partner"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.role !== "partner_manager" && user.role !== "partner_staff" && user.role !== "super_admin") {
    redirect("/forbidden");
  }
  return user;
}
