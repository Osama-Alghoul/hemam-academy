"use server";

import { apiFetch, performAction } from "../http";
import type { ActionResponse } from "../types";
import type { StudentResource } from "./students";

export type MemorizationPlanQuranPath = "general" | "special" | "full_quran" | "half_quran";
export type MemorizationPlanStatus = "active" | "completed" | "paused";

export interface MemorizationPlanResource {
  id: number;
  student_id: number;
  student?: StudentResource;
  quran_path: MemorizationPlanQuranPath;
  weekly_target_pages: number;
  start_surah: number | null;
  start_page: number | null;
  end_surah: number | null;
  end_page: number | null;
  status: MemorizationPlanStatus;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface StoreMemorizationPlanRequest {
  quran_path?: MemorizationPlanQuranPath;
  weekly_target_pages?: number;
  start_surah?: number | null;
  start_page?: number | null;
  end_surah?: number | null;
  end_page?: number | null;
  status?: MemorizationPlanStatus;
  notes?: string | null;
}

export type UpdateMemorizationPlanRequest = StoreMemorizationPlanRequest;

/** The student's currently active memorization plan (from/to target). Throws ApiError(404) if none was set up yet. */
export async function getStudentMemorizationPlan(
  studentId: number,
): Promise<MemorizationPlanResource> {
  return apiFetch<MemorizationPlanResource>(`/students/${studentId}/memorization-plan`);
}

export async function createMemorizationPlan(
  studentId: number,
  input: StoreMemorizationPlanRequest,
): Promise<ActionResponse<MemorizationPlanResource>> {
  return performAction<MemorizationPlanResource>(
    `/students/${studentId}/memorization-plan`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export async function updateMemorizationPlan(
  planId: number,
  input: UpdateMemorizationPlanRequest,
): Promise<ActionResponse<MemorizationPlanResource>> {
  return performAction<MemorizationPlanResource>(`/memorization-plans/${planId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteMemorizationPlan(planId: number): Promise<ActionResponse> {
  return performAction(`/memorization-plans/${planId}`, { method: "DELETE" });
}
