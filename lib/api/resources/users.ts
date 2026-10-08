"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export interface UserFilters {
  search?: string;
  role?: string;
  gender?: "male" | "female";
  is_active?: boolean;
  per_page?: number;
  page?: number;
}

export interface StoreUserRequest {
  name: string;
  email: string;
  phone?: string | null;
  // Required by the BE for any staff role (male/female separation).
  gender?: "male" | "female" | null;
  password: string;
  is_active?: boolean;
  roles?: string[];
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  phone?: string | null;
  gender?: "male" | "female" | null;
  password?: string | null;
  is_active?: boolean;
  roles?: string[];
}

export async function listUsers(
  filters?: UserFilters,
): Promise<PaginatedResult<UserResource>> {
  return apiFetchPaginated<UserResource>(`/users${buildQuery(filters)}`);
}

export async function getUser(id: number): Promise<UserResource> {
  return apiFetch<UserResource>(`/users/${id}`);
}

export async function createUser(
  input: StoreUserRequest,
): Promise<ActionResponse<UserResource>> {
  return performAction<UserResource>("/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateUser(
  id: number,
  input: UpdateUserRequest,
): Promise<ActionResponse<UserResource>> {
  return performAction<UserResource>(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteUser(id: number): Promise<ActionResponse> {
  return performAction(`/users/${id}`, { method: "DELETE" });
}

export interface BulkDeleteResult {
  deleted_count: number;
}

/** POST /users/bulk-delete - needs users.delete. The BE silently drops the
 * caller's own id and, if the batch would empty out the last super_admin,
 * drops every super_admin id from the batch too (422 if nothing's left). */
export async function bulkDeleteUsers(
  ids: number[],
): Promise<ActionResponse<BulkDeleteResult>> {
  return performAction<BulkDeleteResult>("/users/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export async function toggleUserStatus(
  id: number,
): Promise<ActionResponse<UserResource>> {
  return performAction<UserResource>(`/users/${id}/toggle-status`, {
    method: "PATCH",
  });
}
