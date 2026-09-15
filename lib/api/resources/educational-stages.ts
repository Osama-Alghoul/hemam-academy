"use server";

import { apiFetch, buildQuery } from "../http";

export type EducationalStageAllowedGender = "all" | "male_only" | "female_only";

export interface EducationalStageResource {
  id: number;
  code: string | null;
  name: string;
  min_age: number | null;
  max_age: number | null;
  allowed_gender: EducationalStageAllowedGender;
  allowed_gender_label: string;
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

/** GET /educational-stages — no permission required (index/show are open to any authenticated user). */
export async function listEducationalStages(
  filters?: EducationalStageFilters,
): Promise<EducationalStageResource[]> {
  return apiFetch<EducationalStageResource[]>(
    `/educational-stages${buildQuery(filters)}`,
  );
}
