import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export interface SessionClaims {
  sub: string;
  app_metadata?: Record<string, unknown>;
  /** Read from public.profiles using the verified user id and the user's RLS scope. */
  profile_role?: string;
  [key: string]: unknown;
}

export async function updateSession(request: NextRequest): Promise<{
  response: NextResponse;
  claims: SessionClaims | null;
}> {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims as SessionClaims | undefined) ?? null;
  if (claims?.sub) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role,status")
      .eq("id", claims.sub)
      .maybeSingle();
    if (profile?.status === "active") claims.profile_role = profile.role;
  }
  return { response, claims };
}
