"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { PreparationAttachmentResource } from "./preparation-attachments";
import type { QuranCircleResource } from "./quran-circles";
import type { AcademicTermResource } from "./terms";

// Mirrors WorkshopPreparationStatus - same draft/submitted/approved/rejected
// lifecycle, same submit/approve/reject BE endpoints.
export type QuranPreparationStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected";

export interface QuranPreparationResource {
  id: number;
  academic_term_id: number;
  academic_term?: AcademicTermResource;
  quran_circle_id: number;
  quran_circle?: QuranCircleResource;
  session_number: number;
  date: string;
  topic: string;
  taqeen_verses: string;
  tadabbur_notes: string;
  majlis_quran: string;
  status: QuranPreparationStatus;
  rejection_reason: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: number | null;
  reviewed_by_user?: UserResource | null;
  notes: string | null;
  // A short write-up addressed to parents ("ماذا أخذ الطلاب اليوم") - distinct
  // from the internal taqeen_verses/tadabbur_notes/majlis_quran/notes fields
  // above, which stay admin/supervisor-facing only. Surfaced to the
  // student's parent via GET /parent/children/{id}/session-notes once
  // non-null.
  parent_summary: string | null;
  prepared_by: number | null;
  prepared_by_user?: UserResource | null;
  attachments?: PreparationAttachmentResource[];
  created_at: string | null;
  updated_at: string | null;
}

export interface QuranPreparationFilters {
  academic_term_id?: number;
  quran_circle_id?: number;
  session_number?: number;
  status?: QuranPreparationStatus;
  date?: string;
  per_page?: number;
  page?: number;
}

export interface StoreQuranPreparationRequest {
  academic_term_id: number;
  quran_circle_id: number;
  session_number: number;
  date: string;
  topic: string;
  taqeen_verses: string;
  tadabbur_notes: string;
  majlis_quran: string;
  notes?: string | null;
  parent_summary?: string | null;
}

export interface UpdateQuranPreparationRequest {
  session_number?: number;
  date?: string;
  topic?: string;
  taqeen_verses?: string;
  tadabbur_notes?: string;
  majlis_quran?: string;
  notes?: string | null;
  parent_summary?: string | null;
}

export async function listQuranPreparations(
  filters?: QuranPreparationFilters,
): Promise<PaginatedResult<QuranPreparationResource>> {
  return apiFetchPaginated<QuranPreparationResource>(
    `/quran-preparations${buildQuery(filters)}`,
  );
}

export async function getQuranPreparation(
  id: number,
): Promise<QuranPreparationResource> {
  return apiFetch<QuranPreparationResource>(`/quran-preparations/${id}`);
}

/**
 * Plain JSON when no files are attached at creation time; switches to
 * multipart (same single request) when `attachments` is given, so files can
 * be picked right in the create dialog instead of a separate follow-up call.
 */
export async function createQuranPreparation(
  input: StoreQuranPreparationRequest,
  attachments?: File[],
): Promise<ActionResponse<QuranPreparationResource>> {
  if (!attachments || attachments.length === 0) {
    return performAction<QuranPreparationResource>("/quran-preparations", {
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

  return performAction<QuranPreparationResource>("/quran-preparations", {
    method: "POST",
    body: formData,
  });
}

export async function updateQuranPreparation(
  id: number,
  input: UpdateQuranPreparationRequest,
): Promise<ActionResponse<QuranPreparationResource>> {
  return performAction<QuranPreparationResource>(`/quran-preparations/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

/** ملخص اللقاء, written after the session and shown to parents; separate from the preparation itself. null clears it. */
export async function updateQuranPreparationParentSummary(
  id: number,
  parentSummary: string | null,
): Promise<ActionResponse<QuranPreparationResource>> {
  return performAction<QuranPreparationResource>(`/quran-preparations/${id}/parent-summary`, {
    method: "PUT",
    body: JSON.stringify({ parent_summary: parentSummary }),
  });
}

export async function deleteQuranPreparation(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/quran-preparations/${id}`, { method: "DELETE" });
}

/**
 * POST /quran-preparations/{id}/attachments - always multipart, additive
 * (doesn't replace existing attachments). Max 16MB per file, pdf/doc/docx or
 * an image, enforced BE-side.
 */
export async function uploadQuranPreparationAttachments(
  id: number,
  files: File[],
): Promise<ActionResponse<QuranPreparationResource>> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("attachments[]", file);
  }

  return performAction<QuranPreparationResource>(
    `/quran-preparations/${id}/attachments`,
    { method: "POST", body: formData },
  );
}

export async function submitQuranPreparation(
  id: number,
): Promise<ActionResponse<QuranPreparationResource>> {
  return performAction<QuranPreparationResource>(
    `/quran-preparations/${id}/submit`,
    { method: "POST" },
  );
}

export async function approveQuranPreparation(
  id: number,
): Promise<ActionResponse<QuranPreparationResource>> {
  return performAction<QuranPreparationResource>(
    `/quran-preparations/${id}/approve`,
    { method: "POST" },
  );
}

export async function rejectQuranPreparation(
  id: number,
  rejectionReason: string,
): Promise<ActionResponse<QuranPreparationResource>> {
  return performAction<QuranPreparationResource>(
    `/quran-preparations/${id}/reject`,
    {
      method: "POST",
      body: JSON.stringify({ rejection_reason: rejectionReason }),
    },
  );
}
