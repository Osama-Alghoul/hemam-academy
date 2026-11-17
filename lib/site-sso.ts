import { cookieDomain } from "./session-cookies";

/**
 * Server-side calls to the public site's API (hemam-backend) for cross-site
 * login. SSO is on only when both `SITE_API_URL` (e.g.
 * https://api.rowwadhimam.org) and `COOKIE_DOMAIN` are set.
 */
function siteApiUrl(): string | null {
  if (!cookieDomain()) {
    return null;
  }
  return process.env.SITE_API_URL?.replace(/\/+$/, "") || null;
}

/**
 * Trades a fresh academy token for a site admin token. Null when the account
 * isn't linked on both sides, or the site is unreachable - SSO is best-effort
 * and never blocks the academy login.
 */
export async function exchangeForSiteToken(
  academyToken: string,
): Promise<string | null> {
  const base = siteApiUrl();
  if (!base) {
    return null;
  }
  try {
    const res = await fetch(`${base}/api/admin/sso/exchange`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ academy_token: academyToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return null;
    }
    const data: { token?: unknown } = await res.json();
    return typeof data.token === "string" && data.token ? data.token : null;
  } catch (err) {
    console.error("SSO exchange with the site failed:", err);
    return null;
  }
}

/** Revokes a site admin token (best-effort, used on logout). */
export async function revokeSiteToken(siteToken: string): Promise<void> {
  const base = siteApiUrl();
  if (!base) {
    return;
  }
  try {
    await fetch(`${base}/api/admin/logout`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${siteToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // The cookie is cleared anyway.
  }
}
