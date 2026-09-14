"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export interface StaffEvaluationResource {
  id: number;
  academic_term_id: number;
  evaluated_user_id: number;
  evaluated_user?: UserResource | null;
  evaluator_id: number | null;
  evaluator?: UserResource | null;
  evaluation_date: string;
  quality_score: number | null;
  commitment_score: number | null;
  average_score: number | null;
  notes: string | null;
  created_at: string | null;
}

export interface StaffEvaluationFilters {
  evaluated_user_id?: number;
  academic_term_id?: number;
  per_page?: number;
  page?: number;
}

export interface StoreStaffEvaluationRequest {
  academic_term_id: number;
  evaluated_user_id: number;
  evaluation_date: string;
  quality_score?: number | null;
  commitment_score?: number | null;
  notes?: string | null;
}

export async function listStaffEvaluations(
  filters?: StaffEvaluationFilters,
): Promise<PaginatedResult<StaffEvaluationResource>> {
  return apiFetchPaginated<StaffEvaluationResource>(
    `/staff-evaluations${buildQuery(filters)}`,
  );
}

export async function createStaffEvaluation(
  input: StoreStaffEvaluationRequest,
): Promise<ActionResponse<StaffEvaluationResource>> {
  return performAction<StaffEvaluationResource>("/staff-evaluations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteStaffEvaluation(id: number): Promise<ActionResponse> {
  return performAction(`/staff-evaluations/${id}`, { method: "DELETE" });
}
