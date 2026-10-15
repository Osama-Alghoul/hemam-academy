import { roleLabels } from "@/lib/rbac-labels";

// Roles are additive: one account can hold several (e.g. a quran_supervisor
// who also teaches a circle). Never decide what a user sees from a single
// role in isolation - a narrow role must not shrink what a broader role on
// the same account already allows.

/** Roles that oversee every Quran circle (mirrors User::isScopedToOwnQuranCircle() on the BE). */
const QURAN_OVERSIGHT_ROLES = [
  "super_admin",
  "general_manager",
  "female_general_manager",
  "admin",
  "quran_supervisor",
];

/** Roles whose data is scoped by their own ids, not staff roles. */
const NON_STAFF_ROLES = ["parent", "student"];

/**
 * True only for a quran_teacher with no role that oversees every circle -
 * i.e. someone who should see just their own circle. Same rule as the BE's
 * User::isScopedToOwnQuranCircle().
 */
export function isScopedToOwnQuranCircle(
  roles: readonly string[] | null | undefined,
): boolean {
  const r = roles ?? [];
  return (
    r.includes("quran_teacher") &&
    !r.some((role) => QURAN_OVERSIGHT_ROLES.includes(role))
  );
}

/** Whether the account holds any staff role (anything besides parent/student). */
export function hasStaffRole(
  roles: readonly string[] | null | undefined,
): boolean {
  return (roles ?? []).some((role) => !NON_STAFF_ROLES.includes(role));
}

/** All of an account's roles as Arabic labels, e.g. "مشرف قرآني، معلم قرآن". */
export function formatRoles(
  roles: readonly string[] | null | undefined,
): string {
  return (roles ?? []).map((role) => roleLabels[role] ?? role).join("، ");
}

/**
 * Whether the account sees academy-wide data (mirrors the BE's
 * AccessScope::isUnrestricted()). Without one, group_guide / quran_teacher /
 * sports_officer data is limited BE-side to their own group / circle /
 * activities, whatever the permission matrix allows.
 */
export function hasOversightRole(
  roles: readonly string[] | null | undefined,
): boolean {
  return (roles ?? []).some((role) => OVERSIGHT_ROLES.includes(role));
}

/**
 * /points for a supervisor: quran_supervisor gets circle students,
 * educational_supervisor group students (both add up). null = no limit
 * (managers, or no supervisor role). Mirrors the BE's
 * AccessScope::supervisorPointsDomains().
 */
export function supervisorPointsDomains(
  roles: readonly string[] | null | undefined,
): { circles: boolean; groups: boolean } | null {
  const list = roles ?? [];
  const managers = ["super_admin", "general_manager", "female_general_manager", "admin"];
  if (list.some((role) => managers.includes(role))) {
    return null;
  }
  const circles = list.includes("quran_supervisor");
  const groups = list.includes("educational_supervisor");
  return circles || groups ? { circles, groups } : null;
}

export type ReportDomain = "educational" | "quran" | "sports";

/** Mirrors the BE's App\Support\AccessScope::OVERSIGHT_ROLES. */
const OVERSIGHT_ROLES = [
  "super_admin",
  "general_manager",
  "female_general_manager",
  "admin",
  "educational_supervisor",
  "quran_supervisor",
];

const REPORT_DOMAIN_ROLES: Record<ReportDomain, string[]> = {
  educational: ["group_guide", "supervisor", "guide"],
  quran: ["quran_teacher", "quran_tutor"],
  sports: ["sports_officer", "coach", "sports_coach", "sports_supervisor"],
};

/**
 * Which /reports domains the account gets, mirroring the BE's AccessScope.
 * An oversight role sees every domain academy-wide. Otherwise each field
 * role adds its own domain, scoped BE-side to that role's own group /
 * circle / sports activities, and a parent or student gets every domain,
 * scoped BE-side to their children's / their own rows (roles are additive).
 */
export function reportScope(roles: readonly string[] | null | undefined): {
  restricted: boolean;
  domains: ReportDomain[];
} {
  const r = roles ?? [];
  if (hasOversightRole(r)) {
    return { restricted: false, domains: ["educational", "quran", "sports"] };
  }
  const seesOwnRecords = r.includes("parent") || r.includes("student");
  const own = fieldRoleDomains(r);
  const domains = (Object.keys(REPORT_DOMAIN_ROLES) as ReportDomain[]).filter(
    (domain) => seesOwnRecords || own.includes(domain),
  );
  return { restricted: true, domains };
}

/**
 * The domains the account's own field roles cover (group_guide →
 * educational, quran_teacher → quran, sports_officer → sports), ignoring
 * oversight and parent/student roles. This is what a non-oversight user may
 * record or manage themselves, e.g. which attendance types they can take
 * (mirrors AccessScope::attendanceRecordingError()).
 */
export function fieldRoleDomains(
  roles: readonly string[] | null | undefined,
): ReportDomain[] {
  const r = roles ?? [];
  return (Object.keys(REPORT_DOMAIN_ROLES) as ReportDomain[]).filter((domain) =>
    r.some((role) => REPORT_DOMAIN_ROLES[domain].includes(role)),
  );
}
