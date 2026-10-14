import { isScopedToOwnQuranCircle } from "@/lib/roles";

/**
 * Single source of truth for "which dashboard route needs which BE
 * permission", derived from the live permission matrix at
 * academy-api.rowwadhimam.org/docs/api (confirmed against a real
 * GET /system/permissions-matrix response). Used by middleware.ts (edge
 * auth gate), each protected page.tsx (server-side redirect), and
 * components/permission-context.tsx (client nav visibility) so all three
 * layers stay in sync with the backend instead of drifting independently.
 *
 * No "use server"/next dependency here on purpose - this file must be
 * importable from the edge middleware runtime as well as regular
 * server/client components.
 */

export interface PermissionUser {
  permissions?: string[] | null;
  roles?: string[] | null;
}

function has(user: PermissionUser, permission: string): boolean {
  return !!user.permissions?.includes(permission);
}

function hasAny(user: PermissionUser, permissions: string[]): boolean {
  return permissions.some((p) => has(user, p));
}

// No coarse "users.manage" permission exists in the new matrix (only
// super_admin holds it, and only as a legacy leftover) - super_admin and
// general_manager are instead the only two roles holding any of the
// granular user-mutation permissions, so that's the real "can manage users"
// signal now.
export function canManageUsers(user: PermissionUser): boolean {
  return has(user, "users.create");
}

// Static routes, keyed by the pathname's first segment.
export const routeGuards: Record<string, (user: PermissionUser) => boolean> = {
  students: (user) => hasAny(user, ["students.view", "parent.children.view"]),
  parents: (user) => has(user, "parents.view"),
  // Read-only, role-filtered view of the Users page (quran teachers only) -
  // for roles that can see accounts but hold no user-management permission.
  // Anyone who can manage users already has the same data at /users.
  teachers: (user) => has(user, "users.view") && !canManageUsers(user),
  attendance: (user) => has(user, "attendance.record"),
  // groups.view used to also qualify a viewer for this page (the Groups tab
  // lived here) - that tab moved to its own /groups page below, so a
  // groups.view-only holder (e.g. group_guide) no longer lands on an empty
  // /quran with nothing left to show them. Same pattern as removing
  // sports.create from /workshops's guard once its sports tab moved out.
  // quran_teacher explicitly excluded even though they hold quran_circles.view
  // - this page browses *every* circle/preparation, which only makes sense
  // for supervisors/admins overseeing the whole program. A quran_teacher
  // manages exactly one circle, reachable from their own dashboard (the
  // "تسجيل تسميع"/"التحضير القرآني" quick actions + التحضير list there),
  // not this general browse view. Role check (not permission check) on
  // purpose - see CLAUDE.md's note on role-vs-permission branching bugs.
  // Only a quran_teacher *without* an oversight role is kept out: roles are
  // additive, so a quran_supervisor who also teaches still browses every
  // circle (lib/roles.ts, same rule as the BE).
  quran: (user) =>
    !isScopedToOwnQuranCircle(user.roles) &&
    hasAny(user, ["quran_circles.view", "quran_paths.view"]),
  // Standalone top-level section - the Groups tab that used to live inside
  // /quran was moved here.
  groups: (user) => has(user, "groups.view"),
  workshops: (user) =>
    hasAny(user, ["workshops.view", "workshop_preparations.view"]),
  // Standalone top-level section - the sports tab that used to also live
  // inside /workshops was removed (duplicated this page once its rows
  // started navigating here anyway); this is now the only place to manage
  // sports activities. GET /sports-activities and GET /sports-activities/{id}
  // both need sports.view, per routes/api.php.
  "sports-activities": (user) => has(user, "sports.view"),
  // reports.view is intentionally near-universal - granted to every
  // supervisory/management role (see RolePermissionSeeder) since the
  // Reporting Engine's daily/weekly/term-summary reports are each role's
  // own dashboard of what happened in the areas it can see.
  reports: (user) => has(user, "reports.view"),
  // Broader audience than /settings - educational_supervisor and
  // quran_supervisor hold terms.view (read the term list) without
  // roles.view, so they get this dedicated page instead of full Settings.
  terms: (user) => has(user, "terms.view"),
  users: canManageUsers,
  // Settings is Roles & Permissions management only now - terms.view holders
  // without roles.view get /terms instead (see above).
  settings: (user) => has(user, "roles.view"),
  // The admin-facing list of everyone's submitted bug reports/complaints -
  // GET /bug-reports needs bug_reports.view (only super_admin/general_manager
  // hold it). Submitting a report (POST /bug-reports) needs no permission at
  // all - every authenticated user can do that regardless of this guard,
  // via a dialog reachable from the nav, not this route.
  "bug-reports": (user) => has(user, "bug_reports.view"),
  // مستودع المنهجية الرقمية - upload/manage is super_admin only
  // (curriculum_documents.manage), but this route guard is the read side:
  // super_admin + whoever else holds curriculum_documents.view
  // (educational_supervisor, quran_supervisor).
  curriculum: (user) =>
    hasAny(user, ["curriculum_documents.view", "curriculum_documents.manage"]),
  // Admin-only "see every announcement, including expired" page - the
  // carousel itself (announcements.view, near-universal) is a dashboard
  // widget, not a route, so it needs no guard entry here.
  announcements: (user) => has(user, "announcements.manage"),
  // Manual points. student_points.add = staff (add-only, own students, both
  // enforced BE-side), .adjust = super_admin. The page lists GET /students,
  // which every holder of either can call (students.view).
  points: (user) =>
    hasAny(user, ["student_points.add", "student_points.adjust"]) &&
    has(user, "students.view"),
};

// Dynamic routes that don't fit the first-segment lookup above.
const dynamicGuards: Array<{
  test: (pathname: string) => boolean;
  guard: (user: PermissionUser) => boolean;
}> = [
  {
    test: (pathname) => /^\/students\/\d+$/.test(pathname),
    // Full student detail page merges the student record with its linked
    // login account (StudentResource.user), so it needs both permissions.
    guard: (user) => has(user, "students.view") && has(user, "users.view"),
  },
  {
    test: (pathname) => pathname === "/students/logs",
    // A literal route, not the /students/{id} pattern above - must be
    // checked before the generic "students" list guard's students.view (far
    // broader - quran_teacher/group_guide hold it too) would otherwise let
    // anyone with list access in. GET /students/activity-logs itself needs
    // student_logs.view specifically (super_admin/general_manager/
    // female_general_manager only).
    guard: (user) => has(user, "student_logs.view"),
  },
  {
    test: (pathname) => /^\/attendance\/\d+$/.test(pathname),
    // GET /attendance/{id} is gated on attendance.view (not .record) -
    // broader than the list page's guard (also grants parent), but every
    // attendance.record holder already has attendance.view too.
    guard: (user) => has(user, "attendance.view"),
  },
  {
    test: (pathname) => /^\/quran\/circles\/\d+$/.test(pathname),
    // The /quran list route also accepts quran_paths.view/groups.view (no
    // quran_circles.view needed to land on the tabs page), but GET
    // /quran-circles/{id} itself needs quran_circles.view specifically.
    guard: (user) => has(user, "quran_circles.view"),
  },
  {
    test: (pathname) => /^\/groups\/\d+$/.test(pathname),
    // GET /groups/{id} needs groups.view, same as the /groups list itself.
    guard: (user) => has(user, "groups.view"),
  },
  {
    test: (pathname) => /^\/workshops\/\d+$/.test(pathname),
    // The /workshops list route also accepts workshop_preparations.view/
    // sports.create (no workshops.view needed to land on the tabs page),
    // but GET /workshops/{id} itself needs workshops.view specifically.
    guard: (user) => has(user, "workshops.view"),
  },
  {
    test: (pathname) => /^\/users\/\d+$/.test(pathname),
    // /users itself is gated on users.create (see canManageUsers above -
    // the real "can manage users" signal), but GET /users/{id} only needs
    // users.view per routes/api.php. In practice every users.create holder
    // also holds users.view, but check the BE's actual requirement here
    // rather than piggyback on the coarser list-page guard.
    guard: (user) => has(user, "users.view"),
  },
];

/** Returns the guard for a pathname, or null if the route has no permission requirement (e.g. "/"). */
export function getRouteGuard(
  pathname: string,
): ((user: PermissionUser) => boolean) | null {
  const dynamic = dynamicGuards.find((d) => d.test(pathname));
  if (dynamic) {
    return dynamic.guard;
  }
  const base = pathname.split("/")[1] ?? "";
  return routeGuards[base] ?? null;
}
