import { NextResponse, type NextRequest } from "next/server";
import { roleFromAppMetadata } from "@/lib/auth/roles";
import { homeForRole, safeNext } from "@/lib/auth/types";
import { hasSupabaseEnv } from "@/lib/config/data-mode";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase Auth redirect target (email confirmation / magic links).
 * Add `<SITE_URL>/auth/callback` to the allowed redirect URLs in the Supabase dashboard.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next");

  if (code && hasSupabaseEnv()) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await supabase.auth.getUser();
      const role = roleFromAppMetadata(data.user?.app_metadata);
      const target = role === "customer" ? safeNext(requestedNext, "/account") : homeForRole(role);
      return NextResponse.redirect(`${origin}${target}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=callback`);
}
