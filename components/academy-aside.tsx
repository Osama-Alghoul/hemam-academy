import { useEffect, useState } from "react";
import { Globe, LogOut, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { getBugReportsPendingCount } from "@/lib/api/resources/bug-reports";
import { formatRoles } from "@/lib/roles";
import type { PermissionKey } from "./permission-context";
import { usePermission } from "./permission-context";
import { useUser } from "./user-context";
import { navLinks } from "./layout/navLinks";

// Sections with a real route of their own. Everything else is still a
// client-state "tab" rendered inside the "/" dashboard page.
const sectionRoutes: Partial<Record<PermissionKey, string>> = {
  users: "/users",
  students: "/students",
  parents: "/parents",
  settings: "/settings",
  attendance: "/attendance",
  teachers: "/teachers",
  quran: "/quran",
  groups: "/groups",
  points: "/points",
  workshops: "/workshops",
  "sports-activities": "/sports-activities",
  reports: "/reports",
  terms: "/terms",
  "bug-reports": "/bug-reports",
  curriculum: "/curriculum",
  announcements: "/announcements",
};

export const AcademyAside = ({
  mobileOpen,
  setMobileOpen,
  active,
  setActive,
  siteAdminUrl,
}: {
  mobileOpen: boolean;
  setMobileOpen: (value: boolean) => void;
  active: PermissionKey;
  setActive: (value: PermissionKey) => void;
  /** The public site's admin panel, for accounts signed into it too. */
  siteAdminUrl: string | null;
}) => {
  const { can } = usePermission();
  const { user } = useUser();
  const pathname = usePathname();
  const visibleNav = navLinks.filter((item) => can(item.key));
  // Every role the account holds - roles are additive (see lib/roles.ts).
  const roleLabel = user?.roles?.length ? formatRoles(user.roles) : null;

  // Badge on "الشكاوى وبلاغات الأخطاء" - only fetched for viewers who can
  // actually see that section (bug_reports.view). One-shot on mount, not
  // polled - matches this app's existing convention of no background
  // polling anywhere.
  const canSeeBugReports = can("bug-reports");
  const [pendingBugReports, setPendingBugReports] = useState<number | null>(
    null,
  );
  useEffect(() => {
    if (!canSeeBugReports) {
      return;
    }
    getBugReportsPendingCount()
      .then(setPendingBugReports)
      .catch(() => setPendingBugReports(null));
  }, [canSeeBugReports]);

  return (
    <aside
      className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col border-l border-border overflow-y-auto bg-sidebar p-5 shadow-sm transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "translate-x-full"}`}
    >
      <div className="mb-9 flex items-center gap-3">
        <img
          src="/icon.jpeg"
          alt="أكاديمية الصفوة القرآنية"
          className="h-14 w-14 rounded-xl object-cover"
        />
        <div>
          <p className="font-serif text-lg font-bold text-primary">
            أكاديمية الصفوة
          </p>
          <p className="text-xs text-muted-foreground">لتحفيظ القرآن الكريم</p>
        </div>
        <button
          aria-label="إغلاق القائمة"
          onClick={() => setMobileOpen(false)}
          className="mr-auto lg:hidden"
        >
          <X className="size-5" />
        </button>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {visibleNav.map(({ key, label, icon: Icon }) => {
          const route = sectionRoutes[key];
          const isActive = route
            ? pathname === route
            : pathname === "/" && active === key;
          return (
            <Link
              key={key}
              href={route ?? "/"}
              onClick={() => {
                setActive(key);
                setMobileOpen(false);
              }}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}
            >
              <Icon className="size-4.5" />
              <span className="flex-1">{label}</span>
              {key === "bug-reports" && pendingBugReports ? (
                <span className="flex min-w-5 items-center justify-center rounded-full bg-destructive/15 px-1.5 py-0.5 text-[0.65rem] font-bold text-destructive">
                  {pendingBugReports}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-3">
        {user ? (
          <div className="rounded-2xl bg-primary/5 p-4">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="size-5 text-accent" />
              <span className="text-xs font-bold text-primary">
                {user.name}
              </span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {roleLabel ?? user.email}
            </p>
          </div>
        ) : null}
        {siteAdminUrl ? (
          <a
            href={siteAdminUrl}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs font-bold text-primary transition hover:bg-primary/10"
          >
            <Globe className="size-4" />
            إدارة الموقع
          </a>
        ) : null}
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs font-bold text-destructive transition hover:bg-destructive/10"
          >
            <LogOut className="size-4" />
            تسجيل الخروج
          </button>
        </form>
      </div>
    </aside>
  );
};
