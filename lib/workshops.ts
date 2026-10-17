import type { WorkshopResource } from "@/lib/api/resources/workshops";

/** The workshop's groups joined for display, or null for a general workshop. */
export function workshopGroupNames(workshop: WorkshopResource): string | null {
  const names = workshop.groups?.map((g) => g.name) ?? [];
  return names.length > 0 ? names.join("، ") : null;
}

/** The presenter's name, marked when it's an outside guest, or null when unset. */
export function workshopPresenterLabel(
  workshop: WorkshopResource,
): string | null {
  if (!workshop.presenter_name) {
    return null;
  }
  return workshop.presenter_is_guest
    ? `${workshop.presenter_name} (ضيف)`
    : workshop.presenter_name;
}
