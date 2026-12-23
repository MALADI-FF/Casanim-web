"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, isLocale } from "@/lib/i18n/config";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";

/** Saves the language preference in a cookie (and on the account when signed in with Supabase). */
export async function setLocaleAction(formData: FormData): Promise<void> {
  const value = formData.get("locale");
  if (!isLocale(value)) return;
  (await cookies()).set(LOCALE_COOKIE, value, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  if (!isDemoMode() && hasSupabaseEnv()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) await supabase.auth.updateUser({ data: { locale: value } });
    } catch {
      // Preference is already saved in the cookie.
    }
  }
  revalidatePath("/", "layout");
}
