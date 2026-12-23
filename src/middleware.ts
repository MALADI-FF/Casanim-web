import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, DEMO_USERS } from "@/lib/auth/demo-users";
import { roleFromAppMetadata } from "@/lib/auth/roles";
import { homeForRole, type AppRole } from "@/lib/auth/types";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Route protection for the shared CASANIM app.
 *
 *  - /account/**   → signed-in customers only (partners/admins are redirected to their dashboard)
 *  - /partner/**   → partner (or admin) only; customers get a 403, anonymous users go to /login
 *  - /admin/**     → admin only;              customers get a 403, anonymous users go to /login
 *  - /login, /register → signed-in users are redirected to their role's home
 *
 * This is a first line of defence. Server-side checks in every page/action and Supabase RLS remain
 * the real authority — never rely on this file or on frontend role checks alone.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next();
  let identity: { id: string; role: AppRole } | null = null;

  if (isDemoMode()) {
    const demo = DEMO_USERS.find((u) => u.id === request.cookies.get(DEMO_COOKIE)?.value);
    if (demo) identity = { id: demo.id, role: demo.role };
  } else if (hasSupabaseEnv()) {
    const result = await updateSession(request);
    response = result.response;
    if (result.claims) {
      identity = { id: result.claims.sub, role: roleFromAppMetadata(result.claims.app_metadata) };
    }
  }

  const redirectTo = (path: string, search?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    for (const [k, v] of Object.entries(search ?? {})) url.searchParams.set(k, v);
    const r = NextResponse.redirect(url);
    // keep refreshed auth cookies
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };
  const forbidden = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/forbidden";
    url.search = "";
    const r = NextResponse.rewrite(url, { status: 403 });
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };
  const loginWithNext = () => redirectTo("/login", { next: pathname + request.nextUrl.search });

  const isUnder = (base: string) => pathname === base || pathname.startsWith(`${base}/`);

  if (isUnder("/admin")) {
    if (!identity) return loginWithNext();
    if (identity.role !== "admin") return forbidden();
    return response;
  }
  if (isUnder("/partner")) {
    if (!identity) return loginWithNext();
    if (identity.role !== "partner" && identity.role !== "admin") return forbidden();
    return response;
  }
  if (isUnder("/account")) {
    if (!identity) return loginWithNext();
    if (identity.role !== "customer") return redirectTo(homeForRole(identity.role));
    return response;
  }
  if ((pathname === "/login" || pathname === "/register") && identity) {
    return redirectTo(homeForRole(identity.role));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|demo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
