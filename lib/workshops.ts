import type { WorkshopResource } from "@/lib/api/resources/workshops";

/** The workshop's groups joined for display, or null for a general workshop. */
export function workshopGroupNames(workshop: WorkshopResource): string | null {
  const names = workshop.groups?.map((g) => g.name) ?? [];
  return names.length > 0 ? names.join("، ") : null;
}

/** Every teacher's name plus the outside guest (marked), or null when there are none. */
export function workshopPresenterLabel(
  workshop: WorkshopResource,
): string | null {
  const names = (workshop.presenters ?? []).map((p) => p.name);
  if (workshop.presenter_name) {
    names.push(`${workshop.presenter_name} (ضيف)`);
  }
  return names.length > 0 ? names.join("، ") : null;
}
