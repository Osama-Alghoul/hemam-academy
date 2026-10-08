"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { PreparationAttachmentResource } from "./preparation-attachments";
import type { StudentResource } from "./students";
import type { AcademicTermResource } from "./terms";

export type SportsActivityStatus = "scheduled" | "completed" | "cancelled";
export type SportsActivityGender = "male" | "female" | "mixed";

export interface SportsPreparationResource {
  id: number;
  sports_activity_id: number;
  warmup_plan: string | null;
  main_drills: string | null;
  required_equipment: string | null;
  notes: string | null;
  prepared_by: number | null;
  prepared_by_user?: UserResource | null;
  attachments?: PreparationAttachmentResource[];
  created_at: string | null;
  updated_at: string | null;
}

export interface SportsEvaluationResource {
  id: number;
  sports_activity_id: number;
  student_id: number;
  student?: StudentResource;
  fitness_score: number | null;
  skill_score: number | null;
  sportsmanship_score: number | null;
  average_score: number;
  notes: string | null;
  evaluated_by: number | null;
  evaluated_by_user?: UserResource | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SportsActivityResource {
  id: number;
  academic_term_id: number;
  academic_term?: AcademicTermResource;
  title: string;
  // Defaults to "male" on the BE for rows created before this field existed.
  gender: SportsActivityGender;
  description: string | null;
  activity_type: string;
  activity_date: string;
  start_time: string | null;
  end_time: string | null;
  // The group this activity is for - optional, an activity can still be
  // academy-wide/unscoped. group/group_name only arrive when the BE eager-
  // loads the relation (same convention as StudentResource's group fields).
  group_id: number | null;
  group_name?: string | null;
  group?: { id: number; name: string; gender: string } | null;
  location: string | null;
  coach_id: number | null;
  coach?: UserResource | null;
  status: SportsActivityStatus;
  preparation?: SportsPreparationResource;
  evaluations?: SportsEvaluationResource[];
  created_at: string | null;
  updated_at: string | null;
}

export interface SportsActivityFilters {
  academic_term_id?: number;
  activity_type?: string;
  status?: SportsActivityStatus;
  date?: string;
  group_id?: number;
  per_page?: number;
  page?: number;
}

export interface StoreSportsActivityRequest {
  academic_term_id: number;
  title: string;
  gender?: SportsActivityGender | null;
  description?: string | null;
  activity_type?: string | null;
  activity_date: string;
  start_time?: string | null;
  end_time?: string | null;
  group_id?: number | null;
  location?: string | null;
  coach_id?: number | null;
  status?: SportsActivityStatus | null;
}

export interface UpdateSportsActivityRequest {
  academic_term_id?: number;
  title?: string;
  gender?: SportsActivityGender | null;
  description?: string | null;
  activity_type?: string;
  activity_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  group_id?: number | null;
  location?: string | null;
  coach_id?: number | null;
  status?: SportsActivityStatus;
}

export interface StoreSportsEvaluationRequest {
  student_id: number;
  fitness_score?: number | null;
  skill_score?: number | null;
  sportsmanship_score?: number | null;
  notes?: string | null;
}

export interface StoreSportsPreparationRequest {
  warmup_plan?: string | null;
  main_drills?: string | null;
  required_equipment?: string | null;
  notes?: string | null;
}

export async function listSportsActivities(
  filters?: SportsActivityFilters,
): Promise<PaginatedResult<SportsActivityResource>> {
  return apiFetchPaginated<SportsActivityResource>(
    `/sports-activities${buildQuery(filters)}`,
  );
}

/** GET /sports-activities/my - activities where coach_id is the current user, e.g. today's for a quick-actions widget. */
export async function listMySportsActivities(
  filters?: SportsActivityFilters,
): Promise<PaginatedResult<SportsActivityResource>> {
  return apiFetchPaginated<SportsActivityResource>(
    `/sports-activities/my${buildQuery(filters)}`,
  );
}

export async function getSportsActivity(
  id: number,
): Promise<SportsActivityResource> {
  return apiFetch<SportsActivityResource>(`/sports-activities/${id}`);
}

export async function createSportsActivity(
  input: StoreSportsActivityRequest,
): Promise<ActionResponse<SportsActivityResource>> {
  return performAction<SportsActivityResource>("/sports-activities", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateSportsActivity(
  id: number,
  input: UpdateSportsActivityRequest,
): Promise<ActionResponse<SportsActivityResource>> {
  return performAction<SportsActivityResource>(`/sports-activities/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteSportsActivity(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/sports-activities/${id}`, { method: "DELETE" });
}

/** Records one student's evaluation for the activity. Call once per student. */
export async function addSportsEvaluation(
  activityId: number,
  input: StoreSportsEvaluationRequest,
): Promise<ActionResponse<SportsEvaluationResource>> {
  return performAction<SportsEvaluationResource>(
    `/sports-activities/${activityId}/evaluations`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export async function addSportsPreparation(
  activityId: number,
  input: StoreSportsPreparationRequest,
): Promise<ActionResponse<SportsPreparationResource>> {
  return performAction<SportsPreparationResource>(
    `/sports-activities/${activityId}/preparations`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

/**
 * POST /sports-activities/{id}/preparations/attachments - always multipart,
 * additive (doesn't replace existing attachments). Requires a preparation to
 * already exist for this activity. Max 16MB per file, pdf/doc/docx or an
 * image, enforced BE-side.
 */
export async function uploadSportsPreparationAttachments(
  activityId: number,
  files: File[],
): Promise<ActionResponse<SportsPreparationResource>> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("attachments[]", file);
  }

  return performAction<SportsPreparationResource>(
    `/sports-activities/${activityId}/preparations/attachments`,
    { method: "POST", body: formData },
  );
}
