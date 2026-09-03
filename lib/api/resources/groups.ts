"use server";

import { apiFetch, apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource } from "./students";

export type GroupGender = "male" | "female" | "mixed";

export interface GroupResource {
  id: number;
  academic_term_id: number;
  academic_term?: { id: number; name: string; code: string };
  supervisor_id: number | null;
  supervisor?: { id: number; name: string; email: string };
  name: string;
  description: string | null;
  gender: GroupGender;
  max_capacity: number;
  students_count?: number;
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
  supervisor_id?: number | null;
  name: string;
  description?: string | null;
  gender?: GroupGender | null;
  max_capacity?: number | null;
  is_active?: boolean | null;
}

export interface UpdateGroupRequest {
  academic_term_id?: number;
  supervisor_id?: number | null;
  name?: string;
  description?: string | null;
  gender?: GroupGender | null;
  max_capacity?: number | null;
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

export async function getGroupStudents(groupId: number): Promise<StudentResource[]> {
  return apiFetch<StudentResource[]>(`/groups/${groupId}/students`);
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
