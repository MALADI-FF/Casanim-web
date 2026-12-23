"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, DEMO_OTP, DEMO_USERS, demoOverrides } from "@/lib/auth/demo-users";
import { roleFromProfileRole } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRole, safeNext } from "@/lib/auth/types";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "@/lib/i18n/server";
import type { ActionState } from "../data/result";
import { SITE } from "../config/site";
import { fail, refreshAll, str, success } from "./utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+[1-9]\d{7,14}$/;

/* --------------------------------------------------------------- sign in/out */

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  if (isDemoMode() || !hasSupabaseEnv()) return fail("NOT_CONNECTED");
  const email = str(fd, "email");
  const password = String(fd.get("password") ?? "");
  if (!EMAIL_RE.test(email) || !password) return fail("INVALID_CREDENTIALS");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return fail(error?.status === 429 ? "RATE_LIMITED" : "INVALID_CREDENTIALS");

  // Partners and super admins go to their own dashboard; they are never treated as customers.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  const role = roleFromProfileRole(profile?.role);
  redirect(role === "customer" ? safeNext(str(fd, "next")) : homeForRole(role));
}

export async function registerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  if (isDemoMode() || !hasSupabaseEnv()) return fail("NOT_CONNECTED");
  const fullName = str(fd, "fullName");
  const email = str(fd, "email");
  const password = String(fd.get("password") ?? "");
  const fieldErrors: Record<string, string> = {};
  if (fullName.length < 2) fieldErrors.fullName = "error.VALIDATION";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "error.VALIDATION";
  if (password.length < 8) fieldErrors.password = "auth.passwordHint";
  if (Object.keys(fieldErrors).length) return fail("VALIDATION", fieldErrors);

  const supabase = await createClient();
  // Only customer registration is public. Role is never accepted from the client.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, locale: await getLocale() },
      emailRedirectTo: `${SITE.url}/auth/callback`,
    },
  });
  if (error) return fail(error.status === 429 ? "RATE_LIMITED" : "UNKNOWN");
  if (data.session) redirect("/account");
  return success("auth.checkEmail.body");
}

/** DEVELOPMENT ONLY: signs in as a seeded demo identity. Refused outside demo mode. */
export async function demoLoginAction(formData: FormData): Promise<void> {
  if (!isDemoMode()) redirect("/login");
  const id = str(formData, "userId");
  const user = DEMO_USERS.find((u) => u.id === id);
  if (!user) redirect("/login");
  (await cookies()).set(DEMO_COOKIE, user.id, { path: "/", httpOnly: true, sameSite: "lax" });
  redirect(user.role === "customer" ? safeNext(str(formData, "next")) : homeForRole(user.role));
}

export async function logoutAction(): Promise<void> {
  if (isDemoMode()) {
    (await cookies()).delete(DEMO_COOKIE);
  } else if (hasSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

/* ------------------------------------------------------------------- profile */

export async function updateProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (user.role !== "customer") return fail("FORBIDDEN");
  const fullName = str(fd, "fullName");
  if (fullName.length < 2 || fullName.length > 80) return fail("VALIDATION", { fullName: "error.VALIDATION" });

  if (isDemoMode()) {
    demoOverrides()[user.id] = { ...demoOverrides()[user.id], fullName };
  } else {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
    if (error) return fail("UNKNOWN");
  }
  refreshAll();
  return success("success.saved");
}

/* --------------------------------------------------------- phone verification */

export async function sendPhoneOtpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (user.role !== "customer") return fail("FORBIDDEN");
  const phone = str(fd, "phone").replace(/[\s().-]/g, "");
  if (!PHONE_RE.test(phone)) return fail("VALIDATION", { phone: "profile.phone.invalid" });

  if (isDemoMode()) return success("profile.phone.sent", { phone });

  const supabase = await createClient();
  // Supabase sends the OTP through the SMS provider configured in the project.
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) return fail(error.status === 429 ? "RATE_LIMITED" : "UNKNOWN");
  return success("profile.phone.sent", { phone });
}

export async function verifyPhoneOtpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (user.role !== "customer") return fail("FORBIDDEN");
  const phone = str(fd, "phone");
  const token = str(fd, "code");
  if (!PHONE_RE.test(phone) || !/^\d{6}$/.test(token)) return fail("INVALID_OTP");

  if (isDemoMode()) {
    if (token !== DEMO_OTP) return fail("INVALID_OTP");
    demoOverrides()[user.id] = { ...demoOverrides()[user.id], phone, phoneVerified: true };
  } else {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: "phone_change" });
    if (error) return fail("INVALID_OTP");
  }
  refreshAll();
  return success("profile.phone.done");
}

/* ------------------------------------------------------------------ security */

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (isDemoMode()) return fail("NOT_CONNECTED");
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length < 8) return fail("VALIDATION", { password: "auth.passwordHint" });
  if (password !== confirm) return fail("VALIDATION", { confirm: "security.password.mismatch" });
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(error.status === 429 ? "RATE_LIMITED" : "UNKNOWN");
  return success("security.password.updated");
}

export async function signOutOthersAction(_prev: ActionState): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (isDemoMode()) return fail("NOT_CONNECTED");
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return fail("UNKNOWN");
  return success("security.sessions.done");
}
