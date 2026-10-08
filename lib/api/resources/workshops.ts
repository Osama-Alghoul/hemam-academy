"use server";

import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

// Was a fixed 4-value enum (primary/middle/secondary/all); the BE now
// validates against the same dynamic EducationalStage list /terms manages
// (see ./educational-stages) plus "all" as an extra sentinel meaning "every
// stage" - a workshop can target everyone at once, unlike a student's own
// single educational_stage. A plain string so any admin-added stage code
// round-trips without a type change here.
export type WorkshopTargetStage = string;

export interface WorkshopResource {
  id: number;
  name: string;
  topic: string | null;
  target_stage: WorkshopTargetStage;
  // BE-resolved Arabic label (dynamic-stage-aware, "كل الفئات" for the "all"
  // sentinel) - prefer this over a local label map wherever a full
  // WorkshopResource is already in hand.
  target_stage_label?: string;
  // Mirrors sports_activities' group_id/start_time/end_time exactly - a
  // workshop can stay a general catalogue entry (all null) or be scoped to
  // a specific group's meeting slot. group/group_name only arrive when the
  // BE eager-loads the relation (every current endpoint does).
  start_time: string | null;
  end_time: string | null;
  group_id: number | null;
  group_name?: string | null;
  group?: { id: number; name: string; gender: string } | null;
  description: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface WorkshopFilters {
  target_stage?: WorkshopTargetStage;
  group_id?: number;
  is_active?: boolean;
  search?: string;
  per_page?: number;
  page?: number;
}

export interface StoreWorkshopRequest {
  name: string;
  topic?: string | null;
  target_stage?: WorkshopTargetStage | null;
  group_id?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface UpdateWorkshopRequest {
  name?: string;
  topic?: string | null;
  target_stage?: WorkshopTargetStage;
  group_id?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export async function listWorkshops(
  filters?: WorkshopFilters,
): Promise<PaginatedResult<WorkshopResource>> {
  return apiFetchPaginated<WorkshopResource>(
    `/workshops${buildQuery(filters)}`,
  );
}

export async function getWorkshop(id: number): Promise<WorkshopResource> {
  return apiFetch<WorkshopResource>(`/workshops/${id}`);
}

export async function createWorkshop(
  input: StoreWorkshopRequest,
): Promise<ActionResponse<WorkshopResource>> {
  return performAction<WorkshopResource>("/workshops", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateWorkshop(
  id: number,
  input: UpdateWorkshopRequest,
): Promise<ActionResponse<WorkshopResource>> {
  return performAction<WorkshopResource>(`/workshops/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteWorkshop(id: number): Promise<ActionResponse> {
  return performAction(`/workshops/${id}`, { method: "DELETE" });
}
