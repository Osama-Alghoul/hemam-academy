import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getRouteGuard, type PermissionUser } from "@/lib/route-permissions";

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

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Retrieve auth token from cookies
  const token =
    request.cookies.get("auth_token")?.value ||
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

  // Beyond "is there a token", check the route actually matches what the
  // BE's live permission matrix grants this user (see
  // lib/route-permissions.ts — the same guards each page.tsx and the nav
  // re-check server/client-side, kept in one place here).
  if (!isPublicPath) {
    const guard = getRouteGuard(pathname);
    if (guard) {
      const user = parseUserCookie(request.cookies.get("user_data")?.value);
      if (!user || !guard(user)) {
        return NextResponse.redirect(new URL("/", request.url));
      }
    }
  }

  return NextResponse.next();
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
