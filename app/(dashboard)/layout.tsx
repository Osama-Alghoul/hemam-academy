import { AppFrame } from "@/components/layout/app-frame";
import { UserProvider } from "@/components/user-context";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/app/actions/auth";
import { SITE_TOKEN_COOKIE } from "@/lib/session-cookies";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  // Cross-site login: a link to the public site's admin panel, for accounts
  // that also hold a site session (see lib/session-cookies.ts).
  const hasSiteSession = (await cookies()).has(SITE_TOKEN_COOKIE);
  const siteAdminUrl = hasSiteSession
    ? process.env.SITE_ADMIN_URL || null
    : null;

  return (
    <UserProvider initialUser={user}>
      <AppFrame siteAdminUrl={siteAdminUrl}>{children}</AppFrame>
    </UserProvider>
  );
}
