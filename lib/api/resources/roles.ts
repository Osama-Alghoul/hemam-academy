"use server";

import { apiFetch, performAction } from "../http";
import type { ActionResponse } from "../types";
import type { PermissionResource } from "./permissions";

export interface RoleResource {
  id: number;
  name: string;
  label: string;
  guard_name: string;
  permissions?: PermissionResource[];
  created_at: string | null;
}

export interface StoreRoleRequest {
  name: string;
  permissions?: string[];
}

export interface UpdateRoleRequest {
  name?: string;
  permissions?: string[];
}

export async function listRoles(): Promise<RoleResource[]> {
  return apiFetch<RoleResource[]>("/roles");
}

export async function getRole(id: number): Promise<RoleResource> {
  return apiFetch<RoleResource>(`/roles/${id}`);
}

export async function createRole(
  input: StoreRoleRequest,
): Promise<ActionResponse<RoleResource>> {
  return performAction<RoleResource>("/roles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateRole(
  id: number,
  input: UpdateRoleRequest,
): Promise<ActionResponse<RoleResource>> {
  return performAction<RoleResource>(`/roles/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteRole(id: number): Promise<ActionResponse> {
  return performAction(`/roles/${id}`, { method: "DELETE" });
}
