"use server";

import { apiFetch, apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource } from "./students";
import type { AcademicTermResource } from "./terms";

export type EnrollmentStatus = "enrolled" | "suspended" | "graduated" | "withdrawn";
export type EnrollmentQuranPath = "general" | "special";

export interface EnrollmentResource {
  id: number;
  student_id: number;
  academic_term_id: number;
  enrollment_date: string | null;
  status: EnrollmentStatus;
  quran_path: EnrollmentQuranPath;
  notes: string | null;
  student?: StudentResource;
  academic_term?: AcademicTermResource;
  created_at: string | null;
}

export interface EnrollmentFilters {
  student_id?: number;
  academic_term_id?: number;
  status?: EnrollmentStatus;
  per_page?: number;
  page?: number;
}

export interface StoreEnrollmentRequest {
  student_id: number;
  academic_term_id: number;
  enrollment_date?: string | null;
  status?: EnrollmentStatus;
  quran_path?: EnrollmentQuranPath;
  notes?: string | null;
}

export interface UpdateEnrollmentRequest {
  enrollment_date?: string | null;
  status?: EnrollmentStatus;
  quran_path?: EnrollmentQuranPath;
  notes?: string | null;
}

export async function listEnrollments(
  filters?: EnrollmentFilters,
): Promise<PaginatedResult<EnrollmentResource>> {
  return apiFetchPaginated<EnrollmentResource>(`/enrollments${buildQuery(filters)}`);
}

export async function getEnrollment(id: number): Promise<EnrollmentResource> {
  return apiFetch<EnrollmentResource>(`/enrollments/${id}`);
}

export async function createEnrollment(
  input: StoreEnrollmentRequest,
): Promise<ActionResponse<EnrollmentResource>> {
  return performAction<EnrollmentResource>("/enrollments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateEnrollment(
  id: number,
  input: UpdateEnrollmentRequest,
): Promise<ActionResponse<EnrollmentResource>> {
  return performAction<EnrollmentResource>(`/enrollments/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteEnrollment(id: number): Promise<ActionResponse> {
  return performAction(`/enrollments/${id}`, { method: "DELETE" });
}
