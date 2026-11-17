import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getApiBaseUrl } from "@/lib/auth";
import { getRouteGuard, type PermissionUser } from "@/lib/route-permissions";
import {
  ACADEMY_TOKEN_COOKIE,
  ACADEMY_USER_COOKIE,
  expiredCookieOptions,
  moveHostOnlyCookies,
  sessionCookieOptions,
} from "@/lib/session-cookies";

// List of public route paths that do not require authentication
const PUBLIC_PATHS = ["/login"];

function parseUserCookie(raw: string | undefined): PermissionUser | null {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as PermissionUser;
  } catch {
    return null;
  }
}

type SessionUser =
  | { kind: "ok"; user: PermissionUser; raw: string }
  | { kind: "rejected" }
  | { kind: "unknown" };

/**
 * A session that arrived through cross-site login (the public site set
 * `auth_token`, see lib/session-cookies.ts) has no `user_data` yet: fetch
 * it once from the BE.
 */
async function fetchSessionUser(token: string): Promise<SessionUser> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401) {
      return { kind: "rejected" };
    }
    if (!res.ok) {
      return { kind: "unknown" };
    }
    const body: { data?: PermissionUser } = await res.json();
    return body.data
      ? { kind: "ok", user: body.data, raw: JSON.stringify(body.data) }
      : { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}

export async function proxy(request: NextRequest) {
  const response = await route(request);
  moveHostOnlyCookies(request, response, [
    { name: ACADEMY_TOKEN_COOKIE, httpOnly: true },
    { name: ACADEMY_USER_COOKIE, httpOnly: false },
  ]);
  return response;
}

async function route(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Retrieve auth token from cookies
  const token =
    request.cookies.get(ACADEMY_TOKEN_COOKIE)?.value ||
    request.cookies.get("token")?.value;

  const isPublicPath = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  // If user is already authenticated and trying to access the login page
  if (isPublicPath && token) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // If user is not authenticated and trying to access a protected page
  if (!isPublicPath && !token) {
    const loginUrl = new URL("/login", request.url);
    // Keep track of the original destination to redirect back after login
    if (pathname !== "/") {
      loginUrl.searchParams.set("from", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (isPublicPath || !token) {
    return NextResponse.next();
  }

  let rawUser = request.cookies.get(ACADEMY_USER_COOKIE)?.value;
  let fetchedUser: string | null = null;
  if (!rawUser) {
    const session = await fetchSessionUser(token);
    if (session.kind === "rejected") {
      const res = NextResponse.redirect(new URL("/login", request.url));
      res.cookies.set(ACADEMY_TOKEN_COOKIE, "", expiredCookieOptions());
      return res;
    }
    if (session.kind === "ok") {
      rawUser = fetchedUser = session.raw;
    }
  }

  // Beyond "is there a token", check the route actually matches what the
  // BE's live permission matrix grants this user (see
  // lib/route-permissions.ts - the same guards each page.tsx and the nav
  // re-check server/client-side, kept in one place here).
  const guard = getRouteGuard(pathname);
  if (guard) {
    const user = parseUserCookie(rawUser);
    if (!user || !guard(user)) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (fetchedUser === null) {
    return NextResponse.next();
  }

  // Hand the fetched user to this render too, then keep it.
  request.cookies.set(ACADEMY_USER_COOKIE, fetchedUser);
  const res = NextResponse.next({ request: { headers: request.headers } });
  res.cookies.set(
    ACADEMY_USER_COOKIE,
    fetchedUser,
    sessionCookieOptions({ httpOnly: false }),
  );
  return res;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     * - public static files (images, icons, fonts, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|eot)$).*)",
  ],
};
