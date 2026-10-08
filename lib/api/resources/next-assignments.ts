"use server";

import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export type NextAssignmentType = "new_memorization" | "review" | "combined";
export type NextAssignmentStatus = "pending" | "completed" | "cancelled";

export interface NextAssignmentResource {
  id: number;
  student_id: number;
  student_name: string | null;
  academic_term_id: number | null;
  quran_circle_id: number | null;
  teacher_id: number | null;
  teacher_name: string | null;
  assignment_type: NextAssignmentType;
  assignment_type_label: string;
  surah_number: number | null;
  surah_name: string | null;
  from_verse: number | null;
  to_verse: number | null;
  pages_count: number | null;
  due_date: string | null;
  status: NextAssignmentStatus;
  status_label: string;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface NextAssignmentFilters {
  student_id?: number;
  quran_circle_id?: number;
  teacher_id?: number;
  status?: NextAssignmentStatus;
  assignment_type?: NextAssignmentType;
  due_date?: string;
  per_page?: number;
  page?: number;
}

export interface StoreNextAssignmentRequest {
  student_id: number;
  academic_term_id?: number | null;
  quran_circle_id?: number | null;
  teacher_id?: number | null;
  assignment_type?: NextAssignmentType;
  surah_number?: number | null;
  surah_name?: string | null;
  from_verse?: number | null;
  to_verse?: number | null;
  pages_count?: number | null;
  due_date?: string | null;
  status?: NextAssignmentStatus;
  notes?: string | null;
}

export type UpdateNextAssignmentRequest = Partial<StoreNextAssignmentRequest>;

/** GET /next-assignments - needs quran_circles.view. */
export async function listNextAssignments(
  filters?: NextAssignmentFilters,
): Promise<PaginatedResult<NextAssignmentResource>> {
  return apiFetchPaginated<NextAssignmentResource>(
    `/next-assignments${buildQuery(filters)}`,
  );
}

export async function getNextAssignment(
  id: number,
): Promise<NextAssignmentResource> {
  return apiFetch<NextAssignmentResource>(`/next-assignments/${id}`);
}

/** POST /next-assignments - needs quran_student_profile.edit. Most fields default sensibly on the BE if omitted (current term, student's own circle, logged-in teacher, tomorrow). */
export async function createNextAssignment(
  input: StoreNextAssignmentRequest,
): Promise<ActionResponse<NextAssignmentResource>> {
  return performAction<NextAssignmentResource>("/next-assignments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateNextAssignment(
  id: number,
  input: UpdateNextAssignmentRequest,
): Promise<ActionResponse<NextAssignmentResource>> {
  return performAction<NextAssignmentResource>(`/next-assignments/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteNextAssignment(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/next-assignments/${id}`, { method: "DELETE" });
}
