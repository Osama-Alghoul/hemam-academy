"use server";

import { apiFetch, buildQuery, performAction } from "../http";
import type { ActionResponse } from "../types";

export type EducationalStageAllowedGender = "all" | "male_only" | "female_only";

export interface EducationalStageResource {
  id: number;
  code: string | null;
  name: string;
  min_age: number | null;
  max_age: number | null;
  allowed_gender: EducationalStageAllowedGender;
  allowed_gender_label: string;
  /** Fixed Quran path for every student of this stage (القائد الصغير → general), or null. */
  default_quran_path: string | null;
  /** Run by the female section, boys included (القائد الصغير). */
  female_managed?: boolean;
  description: string | null;
  order: number;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface EducationalStageFilters {
  is_active?: boolean;
  allowed_gender?: EducationalStageAllowedGender;
}

export interface StoreEducationalStageRequest {
  code?: string | null;
  name: string;
  min_age?: number | null;
  max_age?: number | null;
  allowed_gender: EducationalStageAllowedGender;
  default_quran_path?: string | null;
  female_managed?: boolean;
  description?: string | null;
  order?: number | null;
  is_active?: boolean | null;
}

export interface UpdateEducationalStageRequest {
  code?: string | null;
  name?: string;
  min_age?: number | null;
  max_age?: number | null;
  allowed_gender?: EducationalStageAllowedGender;
  default_quran_path?: string | null;
  female_managed?: boolean;
  description?: string | null;
  order?: number | null;
  is_active?: boolean | null;
}

/** GET /educational-stages - no permission required (index/show are open to any authenticated user). */
export async function listEducationalStages(
  filters?: EducationalStageFilters,
): Promise<EducationalStageResource[]> {
  return apiFetch<EducationalStageResource[]>(
    `/educational-stages${buildQuery(filters)}`,
  );
}

export async function getEducationalStage(
  id: number,
): Promise<EducationalStageResource> {
  return apiFetch<EducationalStageResource>(`/educational-stages/${id}`);
}

/** POST /educational-stages - needs terms.create (route middleware; the controller's own docblock says the stale coarse "terms.manage", not enforced). */
export async function createEducationalStage(
  input: StoreEducationalStageRequest,
): Promise<ActionResponse<EducationalStageResource>> {
  return performAction<EducationalStageResource>("/educational-stages", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** PUT /educational-stages/{id} - needs terms.edit. */
export async function updateEducationalStage(
  id: number,
  input: UpdateEducationalStageRequest,
): Promise<ActionResponse<EducationalStageResource>> {
  return performAction<EducationalStageResource>(`/educational-stages/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

/** DELETE /educational-stages/{id} - needs terms.delete. */
export async function deleteEducationalStage(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/educational-stages/${id}`, { method: "DELETE" });
}
