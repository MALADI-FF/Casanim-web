import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export interface SessionClaims {
  sub: string;
  app_metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Refreshes the Supabase auth cookies on every matched request and returns the
 * verified JWT claims (or null). Follows the official @supabase/ssr pattern.
 */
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
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  // getClaims() verifies the JWT signature; never trust getSession() on the server.
  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims as SessionClaims | undefined) ?? null;
  return { response, claims };
}
