import type { GroupResource } from "@/lib/api/resources/groups";

/** Every guide of a group (falls back to the primary one for older payloads). */
export function groupGuideIds(group: GroupResource): number[] {
  return (
    group.supervisor_ids ??
    (group.supervisor_id !== null ? [group.supervisor_id] : [])
  );
}

/** The guides' names joined for display, or null when there are none. */
export function groupGuideNames(group: GroupResource): string | null {
  const names =
    group.supervisors?.map((s) => s.name) ??
    (group.supervisor ? [group.supervisor.name] : []);
  return names.length > 0 ? names.join("، ") : null;
}
