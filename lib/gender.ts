import type { UserResource } from "@/lib/auth";

// Male/female separation. The BE enforces it (User::scopedGender() in
// hemam-academy-api - GenderScoped/GenderScopedThrough global scopes on the
// read side, App\Support\GenderSeparation on the write side); this file only
// mirrors the rule so forms don't offer options the BE will reject.

export type Gender = "male" | "female";

export const staffGenderLabels: Record<Gender, string> = {
  male: "ذكر",
  female: "أنثى",
};

const UNRESTRICTED_ROLES = ["super_admin"];
const EXEMPT_ROLES = ["parent", "student"];

/**
 * The single gender this viewer is limited to, or null when unrestricted
 * (super_admin, parent/student-only accounts) - or unknown, e.g. a
 * `user_data` cookie saved before users had a gender. Unknown deliberately
 * means "show everything and let the BE decide" rather than an empty form.
 */
export function viewerGender(
  user: Pick<UserResource, "roles" | "gender"> | null | undefined,
): Gender | null {
  if (!user) {
    return null;
  }
  const roles = user.roles ?? [];
  if (roles.some((r) => UNRESTRICTED_ROLES.includes(r))) {
    return null;
  }
  if (roles.every((r) => EXEMPT_ROLES.includes(r))) {
    return null;
  }

  if (user.gender === "male" || user.gender === "female") {
    return user.gender;
  }
  if (roles.includes("female_general_manager")) {
    return "female";
  }
  if (roles.includes("general_manager")) {
    return "male";
  }
  return null;
}

/**
 * Narrow a gender label map (male/female[/mixed]) to what this viewer may
 * pick: their own gender, plus "mixed" for the female section (mixed groups
 * are run by the female section, see User::visibleGenders()). A value
 * that's already saved on the record is always kept, so an edit form never
 * shows a raw value with no label.
 */
export function restrictGenderLabels(
  labels: Record<string, string>,
  user: Pick<UserResource, "roles" | "gender"> | null | undefined,
  currentValue?: string | null,
): Record<string, string> {
  const gender = viewerGender(user);
  if (!gender) {
    return labels;
  }

  return Object.fromEntries(
    Object.entries(labels).filter(
      ([value]) =>
        value === gender ||
        (value === "mixed" && gender === "female") ||
        value === currentValue,
    ),
  );
}

/** Default gender for a new record: the viewer's own when restricted. */
export function defaultGender<T extends string>(
  user: Pick<UserResource, "roles" | "gender"> | null | undefined,
  fallback: T,
): T | Gender {
  return viewerGender(user) ?? fallback;
}

/**
 * Whether a staff member can lead a group/circle/activity of
 * `targetGender` - same rule as GenderSeparation::staffFits() on the BE:
 * mixed ones are run by the female section, so they need female staff.
 * Staff with no gender (super_admin) fit anything.
 */
export function staffFitsGender(
  staffGender: string | null | undefined,
  targetGender: string | null | undefined,
): boolean {
  const target = targetGender === "mixed" ? "female" : targetGender;
  return !target || !staffGender || staffGender === target;
}
