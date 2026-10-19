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
  start_time: string | null;
  end_time: string | null;
  // Several groups can attend one workshop; none = a general workshop.
  // Only present when the BE eager-loads them (every workshop endpoint does).
  group_ids?: number[];
  groups?: { id: number; name: string; gender: string }[];
  // Teachers: users of the system (each uploads their own تحضير, whose
  // status is in presenters[].preparation), plus an optional outside guest
  // (presenter_name). presenter_id is the first teacher.
  presenter_id: number | null;
  presenter_ids?: number[];
  presenters?: WorkshopPresenter[];
  presenter_name?: string | null;
  presenter_is_guest?: boolean;
  description: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface WorkshopPresenter {
  id: number;
  name: string;
  preparation: { id: number; status: string } | null;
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
  group_ids?: number[];
  presenter_ids?: number[];
  presenter_name?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface UpdateWorkshopRequest {
  name?: string;
  topic?: string | null;
  target_stage?: WorkshopTargetStage;
  group_ids?: number[];
  presenter_ids?: number[];
  presenter_name?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  description?: string | null;
  is_active?: boolean;
}

/**
 * GET /workshops/my - the workshops the current user presents. Needs no
 * permission, since a presenter may hold no workshops.view at all.
 */
export async function listMyWorkshops(): Promise<WorkshopResource[]> {
  return apiFetch<WorkshopResource[]>("/workshops/my?is_active=true");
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
