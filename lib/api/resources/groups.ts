"use server";

import {
  ApiError,
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource } from "./students";
import type { WeeklyMeeting } from "@/lib/schedule";

export type GroupGender = "male" | "female" | "mixed";

export interface GroupResource {
  id: number;
  academic_term_id: number;
  academic_term?: { id: number; name: string; code: string };
  // The primary guide (the first of supervisors). A group can have several
  // guides: supervisor_ids/supervisors are the full list.
  supervisor_id: number | null;
  supervisor?: { id: number; name: string; email: string };
  supervisor_ids?: number[];
  supervisors?: { id: number; name: string; email: string }[];
  // The one guide who records attendance; the other guides only view it.
  attendance_recorder_id?: number | null;
  attendance_recorder?: { id: number; name: string } | null;
  name: string;
  description: string | null;
  gender: GroupGender;
  max_capacity: number;
  students_count?: number;
  // Recurring weekly meeting schedule - defaults to Saturday server-side
  // if never set (see the migration comment; no real-world status quo to
  // formalize, unlike quran_circles' Friday default).
  default_day_of_week: string;
  default_time: string | null;
  // Every weekly meeting (default_* above mirrors the first one).
  schedule?: WeeklyMeeting[];
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface GroupFilters {
  academic_term_id?: number;
  supervisor_id?: number;
  gender?: GroupGender;
  is_active?: boolean;
  search?: string;
  per_page?: number;
  page?: number;
}

export interface StoreGroupRequest {
  academic_term_id: number;
  supervisor_ids?: number[];
  // Required by the BE once there's more than one guide.
  attendance_recorder_id?: number | null;
  name: string;
  description?: string | null;
  gender?: GroupGender | null;
  max_capacity?: number | null;
  default_day_of_week?: string | null;
  default_time?: string | null;
  schedule?: WeeklyMeeting[];
  is_active?: boolean | null;
}

export interface UpdateGroupRequest {
  academic_term_id?: number;
  supervisor_ids?: number[];
  // Required by the BE once there's more than one guide.
  attendance_recorder_id?: number | null;
  name?: string;
  description?: string | null;
  gender?: GroupGender | null;
  max_capacity?: number | null;
  default_day_of_week?: string | null;
  default_time?: string | null;
  schedule?: WeeklyMeeting[];
  is_active?: boolean | null;
}

export async function listGroups(
  filters?: GroupFilters,
): Promise<PaginatedResult<GroupResource>> {
  return apiFetchPaginated<GroupResource>(`/groups${buildQuery(filters)}`);
}

export async function getGroup(id: number): Promise<GroupResource> {
  return apiFetch<GroupResource>(`/groups/${id}`);
}

/** GET /groups/my - a group the current user is one of the guides of (404 if unassigned). */
export async function getMyGroup(): Promise<GroupResource> {
  return apiFetch<GroupResource>("/groups/my");
}

// See the matching comment on getMyQuranCircleSafe() in quran-circles.ts -
// ApiError/.status don't survive the Server Action RPC boundary to a client
// component, so the 404-vs-real-error branch has to happen here on the
// server.
export type MyGroupResult =
  | { found: true; group: GroupResource }
  | { found: false };

/** Client-safe version of getMyGroup() - resolves {found:false} instead of throwing on 404 ("not assigned"). */
export async function getMyGroupSafe(): Promise<MyGroupResult> {
  try {
    const group = await getMyGroup();
    return { found: true, group };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return { found: false };
    }
    throw err;
  }
}

export async function createGroup(
  input: StoreGroupRequest,
): Promise<ActionResponse<GroupResource>> {
  return performAction<GroupResource>("/groups", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateGroup(
  id: number,
  input: UpdateGroupRequest,
): Promise<ActionResponse<GroupResource>> {
  return performAction<GroupResource>(`/groups/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteGroup(id: number): Promise<ActionResponse> {
  return performAction(`/groups/${id}`, { method: "DELETE" });
}

export async function getGroupStudents(
  groupId: number,
): Promise<StudentResource[]> {
  // The BE hardcodes paginate(15) here and ignores per_page, so walk every
  // page - callers (detail page, attendance roster) need the whole group.
  const students: StudentResource[] = [];
  let page = 1;
  let lastPage: number;
  do {
    const result = await apiFetchPaginated<StudentResource>(
      `/groups/${groupId}/students${buildQuery({ page })}`,
    );
    students.push(...result.items);
    lastPage = result.meta.lastPage;
    page++;
  } while (page <= lastPage);
  return students;
}

export async function assignStudentsToGroup(
  groupId: number,
  studentIds: number[],
): Promise<ActionResponse> {
  return performAction(`/groups/${groupId}/students`, {
    method: "POST",
    body: JSON.stringify({ student_ids: studentIds }),
  });
}

export async function removeStudentFromGroup(
  groupId: number,
  studentId: number,
): Promise<ActionResponse> {
  return performAction(`/groups/${groupId}/students/${studentId}`, {
    method: "DELETE",
  });
}
