"use server";

import { apiFetch, apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export type TermStatus = "draft" | "active" | "completed";

export interface AcademicTermResource {
  id: number;
  name: string;
  code: string;
  start_date: string | null;
  end_date: string | null;
  total_sessions: number;
  is_current: boolean;
  status: TermStatus;
  enrollments_count?: number;
  created_at: string | null;
}

export interface TermFilters {
  status?: TermStatus;
  per_page?: number;
  page?: number;
}

export interface StoreTermRequest {
  name: string;
  code: string;
  start_date?: string | null;
  end_date?: string | null;
  total_sessions?: number;
  is_current?: boolean;
  status?: TermStatus;
}

export interface UpdateTermRequest {
  name?: string;
  code?: string;
  start_date?: string | null;
  end_date?: string | null;
  total_sessions?: number;
  is_current?: boolean;
  status?: TermStatus;
}

export async function listTerms(
  filters?: TermFilters,
): Promise<PaginatedResult<AcademicTermResource>> {
  return apiFetchPaginated<AcademicTermResource>(`/terms${buildQuery(filters)}`);
}

export async function getCurrentTerm(): Promise<AcademicTermResource> {
  return apiFetch<AcademicTermResource>("/terms/current");
}

export async function getTerm(id: number): Promise<AcademicTermResource> {
  return apiFetch<AcademicTermResource>(`/terms/${id}`);
}

export async function createTerm(
  input: StoreTermRequest,
): Promise<ActionResponse<AcademicTermResource>> {
  return performAction<AcademicTermResource>("/terms", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateTerm(
  id: number,
  input: UpdateTermRequest,
): Promise<ActionResponse<AcademicTermResource>> {
  return performAction<AcademicTermResource>(`/terms/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteTerm(id: number): Promise<ActionResponse> {
  return performAction(`/terms/${id}`, { method: "DELETE" });
}

export async function setCurrentTerm(id: number): Promise<ActionResponse<AcademicTermResource>> {
  return performAction<AcademicTermResource>(`/terms/${id}/set-current`, {
    method: "POST",
  });
}
