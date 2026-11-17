import type { NextRequest, NextResponse } from "next/server";

/**
 * Session cookies, shared with the public site's admin panel
 * (rowwadhimam.org, the `Hemam` repo) for cross-site login (SSO).
 *
 * With `COOKIE_DOMAIN` set (production: `.rowwadhimam.org`) every session
 * cookie is scoped to the whole domain, so a login on either site signs into
 * both. Unset (localhost, Vercel previews) they stay host-only and SSO is off.
 * The Hemam repo has a copy of this file - keep the two in sync.
 */
export const ACADEMY_TOKEN_COOKIE = "auth_token";
/** Cached `UserResource` of the academy session (read by the client too). */
export const ACADEMY_USER_COOKIE = "user_data";
/** The public site's admin token (hemam-backend). */
export const SITE_TOKEN_COOKIE = "admin_token";

export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, = the SSO token TTL

/** Host-only, marks a browser whose old host-only cookies were moved. */
const SCOPE_MARKER_COOKIE = "cookie_scope";

export function cookieDomain(): string | undefined {
  return process.env.COOKIE_DOMAIN || undefined;
}

export function sessionCookieOptions({ httpOnly }: { httpOnly: boolean }) {
  return {
    httpOnly,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    domain: cookieDomain(),
  };
}

/** Options that delete a cookie set with `sessionCookieOptions()`. */
export function expiredCookieOptions() {
  return { path: "/", maxAge: 0, domain: cookieDomain() };
}

/**
 * Cookies set before `COOKIE_DOMAIN` existed are host-only. A host-only and a
 * domain cookie with the same name are two different cookies, and deleting
 * one leaves the other - so logout would leave the old one behind. Once per
 * browser, move this site's own session cookies to the domain scope: delete
 * the host-only copy and re-set the value domain-wide, in one response.
 * (The `cookies()` API keeps a single Set-Cookie per name, hence raw headers.)
 * Call it last: a later `response.cookies.set()` rewrites every Set-Cookie.
 */
export function moveHostOnlyCookies(
  request: NextRequest,
  response: NextResponse,
  owned: { name: string; httpOnly: boolean }[],
): void {
  const domain = cookieDomain();
  if (!domain || request.cookies.has(SCOPE_MARKER_COOKIE)) {
    return;
  }
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  for (const { name, httpOnly } of owned) {
    const value = request.cookies.get(name)?.value;
    if (value === undefined) {
      continue;
    }
    response.headers.append("Set-Cookie", `${name}=; Path=/; Max-Age=0`);
    if (response.cookies.has(name)) {
      continue; // this response already sets/clears it domain-wide
    }
    response.headers.append(
      "Set-Cookie",
      `${name}=${encodeURIComponent(value)}; Domain=${domain}; Path=/; Max-Age=${SESSION_MAX_AGE}; SameSite=Lax${secure}${httpOnly ? "; HttpOnly" : ""}`,
    );
  }
  response.headers.append(
    "Set-Cookie",
    `${SCOPE_MARKER_COOKIE}=1; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`,
  );
}
