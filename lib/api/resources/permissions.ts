"use server";

import { apiFetch, performAction } from "../http";
import type { ActionResponse } from "../types";

export interface PermissionResource {
  id: number;
  name: string;
  label: string;
  guard_name: string;
  created_at: string | null;
}

export interface StorePermissionRequest {
  name: string;
}

export async function listPermissions(): Promise<PermissionResource[]> {
  return apiFetch<PermissionResource[]>("/permissions");
}

export async function getPermission(id: number): Promise<PermissionResource> {
  return apiFetch<PermissionResource>(`/permissions/${id}`);
}

export async function createPermission(
  input: StorePermissionRequest,
): Promise<ActionResponse<PermissionResource>> {
  return performAction<PermissionResource>("/permissions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updatePermission(
  id: number,
  input: StorePermissionRequest,
): Promise<ActionResponse<PermissionResource>> {
  return performAction<PermissionResource>(`/permissions/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deletePermission(id: number): Promise<ActionResponse> {
  return performAction(`/permissions/${id}`, { method: "DELETE" });
}
