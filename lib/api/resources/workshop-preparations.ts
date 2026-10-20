"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { GroupResource } from "./groups";
import type { PreparationAttachmentResource } from "./preparation-attachments";
import type { AcademicTermResource } from "./terms";
import type { WorkshopResource } from "./workshops";

// The spec leaves `status` untyped (just `string`); these values are inferred
// from the submit/approve/reject actions below - verify against a live record
// before relying on this set.
export type WorkshopPreparationStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected";

export interface WorkshopPreparationResource {
  id: number;
  academic_term_id: number;
  academic_term?: AcademicTermResource;
  // null for a workshop teacher's own تحضير (for the workshop as a whole).
  group_id: number | null;
  group?: GroupResource | null;
  workshop_id: number | null;
  workshop?: WorkshopResource | null;
  session_number: number | null;
  // A workshop teacher's own تحضير (no group) - see saveMyWorkshopPreparation().
  is_presenter_preparation?: boolean;
  date: string;
  topic: string;
  preparation_stage: string;
  deepening_stage: string;
  application_stage: string;
  status: WorkshopPreparationStatus;
  rejection_reason: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: number | null;
  reviewed_by_user?: UserResource | null;
  notes: string | null;
  // A short write-up addressed to parents ("ماذا أخذ الطلاب اليوم") - distinct
  // from the internal preparation_stage/deepening_stage/application_stage/
  // notes fields above, which stay admin/supervisor-facing only. Surfaced to
  // the student's parent via GET /parent/children/{id}/session-notes once
  // non-null.
  parent_summary: string | null;
  prepared_by: number | null;
  prepared_by_user?: UserResource | null;
  attachments?: PreparationAttachmentResource[];
  created_at: string | null;
  updated_at: string | null;
}

export interface WorkshopPreparationFilters {
  academic_term_id?: number;
  group_id?: number;
  workshop_id?: number;
  session_number?: number;
  status?: WorkshopPreparationStatus;
  date?: string;
  per_page?: number;
  page?: number;
}

export interface StoreWorkshopPreparationRequest {
  academic_term_id: number;
  group_id: number;
  workshop_id?: number | null;
  session_number: number;
  date: string;
  topic: string;
  preparation_stage: string;
  deepening_stage: string;
  application_stage: string;
  notes?: string | null;
  parent_summary?: string | null;
}

export interface UpdateWorkshopPreparationRequest {
  academic_term_id?: number;
  group_id?: number;
  workshop_id?: number | null;
  session_number?: number;
  date?: string;
  topic?: string;
  preparation_stage?: string;
  deepening_stage?: string;
  application_stage?: string;
  notes?: string | null;
  parent_summary?: string | null;
}

export async function listWorkshopPreparations(
  filters?: WorkshopPreparationFilters,
): Promise<PaginatedResult<WorkshopPreparationResource>> {
  return apiFetchPaginated<WorkshopPreparationResource>(
    `/workshop-preparations${buildQuery(filters)}`,
  );
}

export async function getWorkshopPreparation(
  id: number,
): Promise<WorkshopPreparationResource> {
  return apiFetch<WorkshopPreparationResource>(`/workshop-preparations/${id}`);
}

/**
 * Plain JSON when no files are attached at creation time; switches to
 * multipart (same single request) when `attachments` is given, so files can
 * be picked right in the create dialog instead of a separate follow-up call.
 */
export async function createWorkshopPreparation(
  input: StoreWorkshopPreparationRequest,
  attachments?: File[],
): Promise<ActionResponse<WorkshopPreparationResource>> {
  if (!attachments || attachments.length === 0) {
    return performAction<WorkshopPreparationResource>(
      "/workshop-preparations",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) {
      continue;
    }
    formData.append(key, String(value));
  }
  for (const file of attachments) {
    formData.append("attachments[]", file);
  }

  return performAction<WorkshopPreparationResource>("/workshop-preparations", {
    method: "POST",
    body: formData,
  });
}

export async function updateWorkshopPreparation(
  id: number,
  input: UpdateWorkshopPreparationRequest,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(
    `/workshop-preparations/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

/** ملخص اللقاء, written after the session and shown to parents; separate from the preparation itself. null clears it. */
export async function updateWorkshopPreparationParentSummary(
  id: number,
  parentSummary: string | null,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(`/workshop-preparations/${id}/parent-summary`, {
    method: "PUT",
    body: JSON.stringify({ parent_summary: parentSummary }),
  });
}

export async function deleteWorkshopPreparation(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/workshop-preparations/${id}`, { method: "DELETE" });
}

/**
 * POST /workshop-preparations/{id}/attachments - always multipart, additive
 * (doesn't replace existing attachments). Max 16MB per file, pdf/doc/docx or
 * an image, enforced BE-side.
 */
export async function uploadWorkshopPreparationAttachments(
  id: number,
  files: File[],
): Promise<ActionResponse<WorkshopPreparationResource>> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("attachments[]", file);
  }

  return performAction<WorkshopPreparationResource>(
    `/workshop-preparations/${id}/attachments`,
    { method: "POST", body: formData },
  );
}

export async function submitWorkshopPreparation(
  id: number,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(
    `/workshop-preparations/${id}/submit`,
    { method: "POST" },
  );
}

export async function approveWorkshopPreparation(
  id: number,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(
    `/workshop-preparations/${id}/approve`,
    { method: "POST" },
  );
}

export async function rejectWorkshopPreparation(
  id: number,
  rejectionReason: string,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(
    `/workshop-preparations/${id}/reject`,
    {
      method: "POST",
      body: JSON.stringify({ rejection_reason: rejectionReason }),
    },
  );
}

/** A workshop teacher's own تحضير: one per teacher per workshop, no group. */
export interface PresenterPreparationInput {
  date: string;
  topic: string;
  preparation_stage: string;
  deepening_stage: string;
  application_stage: string;
  notes?: string | null;
}

/** GET /workshops/{id}/my-preparation - the viewer's own تحضير for a workshop they teach, or null. */
export async function getMyWorkshopPreparation(
  workshopId: number,
): Promise<WorkshopPreparationResource | null> {
  return apiFetch<WorkshopPreparationResource | null>(
    `/workshops/${workshopId}/my-preparation`,
  );
}

/**
 * POST /workshops/{id}/my-preparation - creates or updates the viewer's own
 * تحضير (back to draft until submitted again). Multipart when files are
 * attached, like createWorkshopPreparation().
 */
export async function saveMyWorkshopPreparation(
  workshopId: number,
  input: PresenterPreparationInput,
  attachments?: File[],
): Promise<ActionResponse<WorkshopPreparationResource>> {
  const path = `/workshops/${workshopId}/my-preparation`;
  if (!attachments || attachments.length === 0) {
    return performAction<WorkshopPreparationResource>(path, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) {
      continue;
    }
    formData.append(key, String(value));
  }
  for (const file of attachments) {
    formData.append("attachments[]", file);
  }

  return performAction<WorkshopPreparationResource>(path, {
    method: "POST",
    body: formData,
  });
}

/** POST /workshops/{id}/my-preparation/submit - sends the viewer's تحضير for review. */
export async function submitMyWorkshopPreparation(
  workshopId: number,
): Promise<ActionResponse<WorkshopPreparationResource>> {
  return performAction<WorkshopPreparationResource>(
    `/workshops/${workshopId}/my-preparation/submit`,
    { method: "POST" },
  );
}
