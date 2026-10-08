"use server";

import { apiFetch } from "../http";

export interface SystemPingResource {
  version: string;
  status: string;
  timestamp: string;
}

export interface SystemInfoResource {
  app_name: string;
  environment: string;
  php_version: string;
  laravel_ver: string;
  timezone: string;
  locale: string;
  timestamp: string;
}

export interface PermissionsMatrixResource {
  roles: string[];
  permissions: string[];
  /** matrix[permissionName][roleName] === "Yes" | "No" */
  matrix: Record<string, Record<string, "Yes" | "No">>;
}

export async function pingSystem(): Promise<SystemPingResource> {
  return apiFetch<SystemPingResource>("/ping");
}

export async function getSystemInfo(): Promise<SystemInfoResource> {
  return apiFetch<SystemInfoResource>("/system/info");
}

/** Public endpoint - no auth required. Live source of truth for the RBAC model. */
export async function getPermissionsMatrix(): Promise<PermissionsMatrixResource> {
  return apiFetch<PermissionsMatrixResource>("/system/permissions-matrix");
}
