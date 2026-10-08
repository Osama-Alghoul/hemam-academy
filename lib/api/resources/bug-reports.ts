"use server";

import {
  apiFetch,
  apiFetchPaginated,
  apiFetchRaw,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export type BugReportStatus = "pending" | "in_progress" | "resolved" | "closed";

export interface BugReportResource {
  id: number;
  title: string;
  description: string;
  page_url: string | null;
  screenshot: string | null;
  status: BugReportStatus;
  status_label: string;
  admin_notes: string | null;
  user_id: number;
  user: {
    id: number | null;
    name: string | null;
    email: string | null;
    phone: string | null;
    roles?: string[];
  };
  resolved_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface StoreBugReportRequest {
  title: string;
  description: string;
  page_url?: string | null;
  screenshot?: string | null;
}

export interface UpdateBugReportStatusRequest {
  status: BugReportStatus;
  admin_notes?: string | null;
}

export interface BugReportFilters {
  status?: BugReportStatus;
  search?: string;
  per_page?: number;
  page?: number;
}

/** POST /bug-reports - any authenticated user, no special permission needed. */
export async function submitBugReport(
  input: StoreBugReportRequest,
): Promise<ActionResponse<BugReportResource>> {
  return performAction<BugReportResource>("/bug-reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** GET /bug-reports/my-reports - the current user's own submitted reports. */
export async function listMyBugReports(filters?: {
  per_page?: number;
  page?: number;
}): Promise<PaginatedResult<BugReportResource>> {
  return apiFetchPaginated<BugReportResource>(
    `/bug-reports/my-reports${buildQuery(filters)}`,
  );
}

export interface BugReportsListResult {
  items: BugReportResource[];
  pendingCount: number;
  pagination: {
    total: number;
    count: number;
    perPage: number;
    currentPage: number;
    totalPages: number;
  };
}

/**
 * GET /bug-reports (admin, needs bug_reports.view) - a custom envelope
 * (`{data, pagination, pending_count}`, not the standard `{data,meta,links}`
 * shape), so this goes through apiFetchRaw and reshapes it to match this
 * codebase's usual camelCase pagination convention.
 */
export async function listBugReports(
  filters?: BugReportFilters,
): Promise<BugReportsListResult> {
  const raw = await apiFetchRaw<{
    data: BugReportResource[];
    pending_count: number;
    pagination: {
      total: number;
      count: number;
      per_page: number;
      current_page: number;
      total_pages: number;
    };
  }>(`/bug-reports${buildQuery(filters)}`);

  return {
    items: raw.data,
    pendingCount: raw.pending_count,
    pagination: {
      total: raw.pagination.total,
      count: raw.pagination.count,
      perPage: raw.pagination.per_page,
      currentPage: raw.pagination.current_page,
      totalPages: raw.pagination.total_pages,
    },
  };
}

/** GET /bug-reports/pending-count (needs bug_reports.view) - the badge counter. */
export async function getBugReportsPendingCount(): Promise<number> {
  const result = await apiFetch<{ pending_count: number }>(
    "/bug-reports/pending-count",
  );
  return result.pending_count;
}

export async function getBugReport(id: number): Promise<BugReportResource> {
  return apiFetch<BugReportResource>(`/bug-reports/${id}`);
}

/** PUT /bug-reports/{id}/status - needs bug_reports.manage. */
export async function updateBugReportStatus(
  id: number,
  input: UpdateBugReportStatusRequest,
): Promise<ActionResponse<BugReportResource>> {
  return performAction<BugReportResource>(`/bug-reports/${id}/status`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}
