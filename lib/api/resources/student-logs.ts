"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetchPaginated, buildQuery } from "../http";
import type { PaginatedResult } from "../types";

export type StudentActivityAction = "created" | "updated" | "deleted";

export interface StudentActivityLogResource {
  id: number;
  student_id: number;
  // A name snapshot taken at log time - stays readable even after the
  // student is deleted or renamed, since it's not a live join.
  student_name: string;
  action: StudentActivityAction;
  // {before?, after?} - only the fields that actually changed for
  // "updated", the full snapshot for "created"/"deleted".
  changes: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  } | null;
  performed_by: number | null;
  performed_by_user?: UserResource | null;
  created_at: string | null;
}

export interface StudentActivityLogFilters {
  action?: StudentActivityAction;
  student_id?: number;
  per_page?: number;
  page?: number;
}

/** GET /students/activity-logs - needs student_logs.view. Server-scoped to
 * the last 30 days only; anything older is pruned automatically on every
 * new log write (see the BE's StudentActivityLog::record()), not via a
 * client-side filter. Always paginated - there is no "fetch everything"
 * mode, by design. */
export async function listStudentActivityLogs(
  filters?: StudentActivityLogFilters,
): Promise<PaginatedResult<StudentActivityLogResource>> {
  return apiFetchPaginated<StudentActivityLogResource>(
    `/students/activity-logs${buildQuery(filters)}`,
  );
}
