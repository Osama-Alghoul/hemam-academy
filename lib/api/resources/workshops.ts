"use server";

import { apiFetch, apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export type WorkshopTargetStage = "primary" | "middle" | "secondary" | "all";

export interface WorkshopResource {
  id: number;
  name: string;
  topic: string | null;
  target_stage: WorkshopTargetStage;
  description: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface WorkshopFilters {
  target_stage?: WorkshopTargetStage;
  is_active?: boolean;
  search?: string;
  per_page?: number;
  page?: number;
}

export interface StoreWorkshopRequest {
  name: string;
  topic?: string | null;
  target_stage?: WorkshopTargetStage | null;
  description?: string | null;
  is_active?: boolean | null;
}

export interface UpdateWorkshopRequest {
  name?: string;
  topic?: string | null;
  target_stage?: WorkshopTargetStage;
  description?: string | null;
  is_active?: boolean;
}

export async function listWorkshops(
  filters?: WorkshopFilters,
): Promise<PaginatedResult<WorkshopResource>> {
  return apiFetchPaginated<WorkshopResource>(`/workshops${buildQuery(filters)}`);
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
