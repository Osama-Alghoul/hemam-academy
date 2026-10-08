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
