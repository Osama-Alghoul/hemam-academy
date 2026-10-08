import Link from "next/link";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import type { UserResource } from "@/lib/auth";
import { roleLabels } from "@/lib/rbac-labels";
import { navLinks } from "@/components/layout/navLinks";
import { getRouteGuard } from "@/lib/route-permissions";

export interface GenericDashboardProps {
  user: UserResource;
}

/**
 * Fallback for roles with no dedicated dashboard (educational_supervisor,
 * quran_supervisor, student, ...) - shows who they are plus quick links into
 * whichever sections their real permissions unlock, instead of a raw
 * permission-badge wall. group_guide/sports_officer/quran_teacher have their
 * own quick-actions dashboards now (GroupGuideDashboard/
 * SportsOfficerDashboard/TeacherDashboard) built on GET /groups/my,
 * /quran-circles/my, /sports-activities/my.
 */
export function GenericDashboard({ user }: GenericDashboardProps) {
  const roleLabel = user.roles[0]
    ? (roleLabels[user.roles[0]] ?? user.roles[0])
    : null;

  // navLinks keys map 1:1 onto route paths (see permission-context.tsx),
  // except "dashboard" itself, which has no dedicated route to link to here.
  const quickLinks = navLinks.filter((link) => {
    if (link.key === "dashboard") {
      return false;
    }
    const guard = getRouteGuard(`/${link.key}`);
    return guard ? guard(user) : false;
  });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-primary/10 p-3 text-primary">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <p className="font-bold text-primary">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              {roleLabel ?? user.email}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 font-bold text-primary">الوصول السريع</h3>
        {quickLinks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            لا توجد أقسام متاحة لحسابك حاليًا.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickLinks.map(({ key, label, icon: Icon }) => (
              <Link
                key={key}
                href={`/${key}`}
                className="flex items-center gap-3 rounded-xl border border-border p-4 transition hover:border-primary/40 hover:bg-primary/5"
              >
                <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                  <Icon className="size-5" />
                </div>
                <span className="flex-1 text-sm font-semibold text-foreground">
                  {label}
                </span>
                <ChevronLeft className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
