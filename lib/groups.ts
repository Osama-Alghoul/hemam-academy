import type { GroupResource } from "@/lib/api/resources/groups";
import type { UserResource } from "@/lib/auth";
import { overseesArea } from "@/lib/roles";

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

/**
 * Whether this viewer records the group's attendance - mirrors the BE's
 * AccessScope::recordsGroupAttendance(): oversight roles, or the group's
 * designated recorder (any of its guides when none is set). The group's
 * other guides only view it.
 */
export function canRecordGroupAttendance(
  group: GroupResource,
  user: Pick<UserResource, "id" | "roles"> | null | undefined,
): boolean {
  if (!user) {
    return false;
  }
  if (overseesArea(user.roles, "educational")) {
    return true;
  }
  const recorderId = group.attendance_recorder_id ?? null;
  return recorderId === null
    ? groupGuideIds(group).includes(user.id)
    : recorderId === user.id;
}
