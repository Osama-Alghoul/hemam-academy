"use server";

import type { UserResource } from "@/lib/auth";
import {
  ApiError,
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource, QuranStudentProfileResource } from "./students";
import type { AcademicTermResource } from "./terms";
import type { WeeklyMeeting } from "@/lib/schedule";

export type QuranCircleDayOfWeek =
  | "saturday"
  | "sunday"
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday";

export type QuranCircleGender = "male" | "female" | "mixed";

export interface QuranCircleResource {
  id: number;
  academic_term_id: number;
  academic_term?: AcademicTermResource;
  teacher_id: number | null;
  teacher?: UserResource | null;
  name: string;
  // Defaults to "male" on the BE for rows created before this field existed.
  gender: QuranCircleGender;
  quran_path: string;
  description: string | null;
  max_capacity: number;
  // Every circle currently meets on Friday in practice - this just
  // formalizes it as a real, per-circle, admin-overridable setting.
  // Defaults to "friday" on the BE for rows that never set it explicitly.
  default_day_of_week: QuranCircleDayOfWeek;
  default_time: string | null;
  // Every weekly meeting (default_* above mirrors the first one).
  schedule?: WeeklyMeeting[];
  is_active: boolean;
  students_count?: number;
  students?: StudentResource[];
  student_profiles?: QuranStudentProfileResource[];
  created_at: string | null;
  updated_at: string | null;
}

export interface QuranCircleFilters {
  academic_term_id?: number;
  quran_path?: string;
  gender?: QuranCircleGender;
  teacher_id?: number;
  is_active?: boolean;
  per_page?: number;
  page?: number;
}

export interface StoreQuranCircleRequest {
  academic_term_id: number;
  teacher_id?: number | null;
  name: string;
  gender?: QuranCircleGender | null;
  quran_path?: string | null;
  description?: string | null;
  max_capacity?: number | null;
  default_day_of_week?: QuranCircleDayOfWeek;
  default_time?: string | null;
  schedule?: WeeklyMeeting[];
  is_active?: boolean | null;
}

export interface UpdateQuranCircleRequest {
  academic_term_id?: number;
  teacher_id?: number | null;
  name?: string;
  gender?: QuranCircleGender | null;
  quran_path?: string | null;
  description?: string | null;
  max_capacity?: number | null;
  default_day_of_week?: QuranCircleDayOfWeek;
  default_time?: string | null;
  schedule?: WeeklyMeeting[];
  is_active?: boolean | null;
}

export async function listQuranCircles(
  filters?: QuranCircleFilters,
): Promise<PaginatedResult<QuranCircleResource>> {
  return apiFetchPaginated<QuranCircleResource>(
    `/quran-circles${buildQuery(filters)}`,
  );
}

/** For a logged-in Quran teacher: the circle they lead. */
export async function getMyQuranCircle(): Promise<QuranCircleResource> {
  return apiFetch<QuranCircleResource>("/quran-circles/my");
}

// A thrown ApiError doesn't survive the Server Action RPC boundary - it
// arrives client-side as a plain Error with only .message preserved, so a
// client component can't do `err instanceof ApiError && err.status === 404`
// (and importing ApiError itself into a client bundle pulls in
// lib/api/http.ts's next/headers import, which fails the build). Do the
// 404-vs-real-error branch here on the server instead, and hand the client
// a plain discriminated result.
export type MyQuranCircleResult =
  | { found: true; circle: QuranCircleResource }
  | { found: false };

/** Client-safe version of getMyQuranCircle() - resolves {found:false} instead of throwing on 404 ("not assigned"). */
export async function getMyQuranCircleSafe(): Promise<MyQuranCircleResult> {
  try {
    const circle = await getMyQuranCircle();
    return { found: true, circle };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return { found: false };
    }
    throw err;
  }
}

export async function getQuranCircle(id: number): Promise<QuranCircleResource> {
  return apiFetch<QuranCircleResource>(`/quran-circles/${id}`);
}

export async function createQuranCircle(
  input: StoreQuranCircleRequest,
): Promise<ActionResponse<QuranCircleResource>> {
  return performAction<QuranCircleResource>("/quran-circles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateQuranCircle(
  id: number,
  input: UpdateQuranCircleRequest,
): Promise<ActionResponse<QuranCircleResource>> {
  return performAction<QuranCircleResource>(`/quran-circles/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteQuranCircle(id: number): Promise<ActionResponse> {
  return performAction(`/quran-circles/${id}`, { method: "DELETE" });
}

export async function getQuranCircleStudents(
  circleId: number,
  perPage?: number,
): Promise<PaginatedResult<StudentResource>> {
  return apiFetchPaginated<StudentResource>(
    `/quran-circles/${circleId}/students${buildQuery({ per_page: perPage })}`,
  );
}

export async function assignStudentsToQuranCircle(
  circleId: number,
  studentIds: number[],
): Promise<ActionResponse> {
  return performAction(`/quran-circles/${circleId}/students`, {
    method: "POST",
    body: JSON.stringify({ student_ids: studentIds }),
  });
}

export async function removeStudentFromQuranCircle(
  circleId: number,
  studentId: number,
): Promise<ActionResponse> {
  return performAction(`/quran-circles/${circleId}/students/${studentId}`, {
    method: "DELETE",
  });
}

// A student's Quran memorization profile (GET/PUT /students/{student}/quran-profile)
// lives in ./students.ts (getStudentQuranProfile / updateStudentQuranProfile) -
// it's keyed by student, not by circle, even though the API groups it under the
// QuranCircle controller.
