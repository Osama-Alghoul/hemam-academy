import { roleLabels } from "@/lib/rbac-labels";

// Roles are additive: one account can hold several (e.g. a quran_supervisor
// who also teaches a circle). Never decide what a user sees from a single
// role in isolation - a narrow role must not shrink what a broader role on
// the same account already allows. A supervisor oversees one area only
// (overseesArea), so a field role on top of it must not widen the others.

/** Roles whose data is scoped by their own ids, not staff roles. */
const NON_STAFF_ROLES = ["parent", "student"];

/**
 * True only for a quran_teacher who doesn't oversee the Quran area, i.e.
 * someone who should see just their own circle (AccessScope on the BE).
 */
export function isScopedToOwnQuranCircle(
  roles: readonly string[] | null | undefined,
): boolean {
  return (
    (roles ?? []).includes("quran_teacher") && !overseesArea(roles, "quran")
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

/** Mirrors the BE's AccessScope::MANAGER_ROLES: unrestricted in every area. */
const MANAGER_ROLES = [
  "super_admin",
  "general_manager",
  "female_general_manager",
  "admin",
];

/**
 * Each supervisor oversees one area only (sports belongs to the educational
 * supervisor). Mirrors the BE's AccessScope::forUser().
 */
const AREA_SUPERVISOR_ROLES: Record<ReportDomain, string[]> = {
  educational: ["educational_supervisor"],
  quran: ["quran_supervisor"],
  sports: ["educational_supervisor"],
};

/** super_admin / general managers (mirrors AccessScope::isManager()). */
export function isManager(
  roles: readonly string[] | null | undefined,
): boolean {
  return (roles ?? []).some((role) => MANAGER_ROLES.includes(role));
}

/**
 * Whether the account sees everything in this area: a manager, or that
 * area's supervisor (mirrors AccessScope::oversees()). A field role on the
 * same account (e.g. quran_supervisor + group_guide) only adds its own
 * group / circle / activities in the other areas, never the whole area.
 */
export function overseesArea(
  roles: readonly string[] | null | undefined,
  area: ReportDomain,
): boolean {
  const r = roles ?? [];
  return (
    isManager(r) ||
    r.some((role) => AREA_SUPERVISOR_ROLES[area].includes(role))
  );
}

/**
 * Whether the account oversees at least one area (managers or either
 * supervisor). Only for things that have no area of their own, e.g. general
 * attendance; anything about groups, circles or activities should use
 * overseesArea() instead.
 */
export function hasOversightRole(
  roles: readonly string[] | null | undefined,
): boolean {
  return (["educational", "quran", "sports"] as const).some((area) =>
    overseesArea(roles, area),
  );
}

export type ReportDomain = "educational" | "quran" | "sports";

const REPORT_DOMAIN_ROLES: Record<ReportDomain, string[]> = {
  educational: ["group_guide", "supervisor", "guide"],
  quran: ["quran_teacher", "quran_tutor"],
  sports: ["sports_officer", "coach", "sports_coach", "sports_supervisor"],
};

/**
 * Which /reports domains the account gets, mirroring the BE's AccessScope.
 * An overseen area is academy-wide. Each field role adds its own domain,
 * scoped BE-side to that role's own group / circle / sports activities, and
 * a parent or student gets every domain, scoped BE-side to their children's
 * / their own rows (roles are additive). `restricted` (no staff headcounts)
 * is everyone but managers.
 */
export function reportScope(roles: readonly string[] | null | undefined): {
  restricted: boolean;
  domains: ReportDomain[];
} {
  const r = roles ?? [];
  const seesOwnRecords = r.includes("parent") || r.includes("student");
  const own = fieldRoleDomains(r);
  const domains = (Object.keys(REPORT_DOMAIN_ROLES) as ReportDomain[]).filter(
    (domain) =>
      seesOwnRecords || own.includes(domain) || overseesArea(r, domain),
  );
  return { restricted: !isManager(r), domains };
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

const AREA_LABELS: Record<ReportDomain, { all: string; own: string }> = {
  educational: {
    all: "كل المجموعات التربوية",
    own: "يرى من المجموعات التربوية مجموعاته هو فقط",
  },
  quran: {
    all: "كل الحلقات القرآنية",
    own: "يرى من الحلقات القرآنية حلقته هو فقط",
  },
  sports: {
    all: "كل الأنشطة الرياضية",
    own: "يرى من الأنشطة الرياضية أنشطته هو فقط",
  },
};

/**
 * Plain-Arabic notes on what a role combination means in practice, shown in
 * /users while picking roles. Saving is never blocked: roles are additive
 * and the BE (AccessScope) applies the same rules.
 */
export function roleCombinationNotes(
  roles: readonly string[] | null | undefined,
): string[] {
  const r = roles ?? [];
  if (r.length < 2) {
    return [];
  }
  const notes: string[] = [];
  const staff = r.filter((role) => !NON_STAFF_ROLES.includes(role));

  if (isManager(r)) {
    notes.push(
      "الدور الإداري يرى كل البيانات أصلاً؛ الأدوار الأخرى تضيف لوحاتها ومهامها الخاصة فقط ولا توسّع ما يراه.",
    );
    if (r.includes("general_manager") && r.includes("female_general_manager")) {
      notes.push(
        "المدير العام والمديرة العامة معاً: ما يراه الحساب يحدده حقل الجنس، لا الدور، فاختر الجنس الصحيح.",
      );
    }
  } else if (hasOversightRole(r)) {
    // A supervisor plus a field role: each area separately.
    const field = fieldRoleDomains(r);
    (Object.keys(AREA_LABELS) as ReportDomain[]).forEach((area) => {
      if (overseesArea(r, area)) {
        notes.push(`يرى ${AREA_LABELS[area].all} (دور المشرف).`);
      } else if (field.includes(area)) {
        notes.push(`${AREA_LABELS[area].own}، لأنه ليس مشرفاً على هذا المجال.`);
      }
    });
  }

  if (r.includes("student") && staff.length > 0) {
    notes.push(
      "حساب طالب مع دور وظيفي: سيرى بيانات دوره الوظيفي إضافةً إلى سجله كطالب. الأفضل عادةً حساب منفصل لكل منهما.",
    );
  }
  if (r.includes("parent") && staff.length > 0 && !r.includes("super_admin")) {
    notes.push(
      "ولي أمر وموظف معاً: يرى أبناءه دائماً حتى لو كانوا من الجنس الآخر، وبقية البيانات حسب جنسه.",
    );
  }
  return notes;
}
