"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetch, apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource } from "./students";

export type ParentRelationship = "father" | "mother" | "guardian";

export interface ParentResource {
  id: number;
  national_id: string | null;
  address: string | null;
  emergency_phone: string | null;
  relationship: ParentRelationship;
  user?: UserResource;
  students?: StudentResource[];
  created_at: string | null;
}

export interface ParentFilters {
  name?: string;
  national_id?: string;
  per_page?: number;
  page?: number;
}

export interface StoreParentRequest {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  national_id?: string | null;
  address?: string | null;
  emergency_phone?: string | null;
  relationship: ParentRelationship;
}

export interface UpdateParentRequest {
  name?: string;
  email?: string;
  phone?: string | null;
  password?: string | null;
  national_id?: string | null;
  address?: string | null;
  emergency_phone?: string | null;
  relationship?: ParentRelationship;
}

export async function listParents(
  filters?: ParentFilters,
): Promise<PaginatedResult<ParentResource>> {
  return apiFetchPaginated<ParentResource>(`/parents${buildQuery(filters)}`);
}

export async function getParent(id: number): Promise<ParentResource> {
  return apiFetch<ParentResource>(`/parents/${id}`);
}

export async function createParent(
  input: StoreParentRequest,
): Promise<ActionResponse<ParentResource>> {
  return performAction<ParentResource>("/parents", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateParent(
  id: number,
  input: UpdateParentRequest,
): Promise<ActionResponse<ParentResource>> {
  return performAction<ParentResource>(`/parents/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteParent(id: number): Promise<ActionResponse> {
  return performAction(`/parents/${id}`, { method: "DELETE" });
}

/** For a logged-in parent user: their own children. */
export async function getMyChildren(): Promise<StudentResource[]> {
  return apiFetch<StudentResource[]>("/parent/my-children");
}
