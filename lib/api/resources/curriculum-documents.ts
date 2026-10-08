"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { AcademicTermResource } from "./terms";

// مستودع المنهجية الرقمية - الثلاث فئات المذكورة بالنص حرفيًا.
export type CurriculumDocumentCategory =
  | "educational_package" // حقيبة تربوية
  | "tadabbur_dossier" // دوسية تدبر
  | "approved_plan"; // خطة معتمدة

// The set of roles a document's visibility can be scoped to - kept in sync
// with StoreCurriculumDocumentRequest's `visible_roles.*` validation.
export type CurriculumDocumentRole =
  | "educational_supervisor"
  | "quran_supervisor";

export interface CurriculumDocumentResource {
  id: number;
  title: string;
  description: string | null;
  category: CurriculumDocumentCategory;
  // Empty array = visible to everyone holding curriculum_documents.view
  // (unrestricted, the default) - not narrowed to specific roles.
  visible_roles: CurriculumDocumentRole[];
  file_url: string | null;
  file_name: string;
  file_size: number | null;
  file_type: string | null;
  academic_term_id: number | null;
  academic_term?: AcademicTermResource;
  uploaded_by: number | null;
  uploaded_by_user?: UserResource | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface CurriculumDocumentFilters {
  category?: CurriculumDocumentCategory;
  academic_term_id?: number;
  is_active?: boolean;
  per_page?: number;
  page?: number;
}

export interface StoreCurriculumDocumentRequest {
  title: string;
  description?: string | null;
  category: CurriculumDocumentCategory;
  academic_term_id?: number | null;
  visible_roles?: CurriculumDocumentRole[];
}

export interface UpdateCurriculumDocumentRequest {
  title?: string;
  description?: string | null;
  category?: CurriculumDocumentCategory;
  academic_term_id?: number | null;
  visible_roles?: CurriculumDocumentRole[];
  is_active?: boolean;
}

export async function listCurriculumDocuments(
  filters?: CurriculumDocumentFilters,
): Promise<PaginatedResult<CurriculumDocumentResource>> {
  return apiFetchPaginated<CurriculumDocumentResource>(
    `/curriculum-documents${buildQuery(filters)}`,
  );
}

/** POST /curriculum-documents - always multipart (the file is required). */
export async function uploadCurriculumDocument(
  input: StoreCurriculumDocumentRequest,
  file: File,
): Promise<ActionResponse<CurriculumDocumentResource>> {
  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        formData.append(`${key}[]`, String(item));
      }
    } else {
      formData.append(key, String(value));
    }
  }
  formData.append("file", file);

  return performAction<CurriculumDocumentResource>("/curriculum-documents", {
    method: "POST",
    body: formData,
  });
}

/** Metadata only - replacing the file itself isn't supported (upload a new document instead). */
export async function updateCurriculumDocument(
  id: number,
  input: UpdateCurriculumDocumentRequest,
): Promise<ActionResponse<CurriculumDocumentResource>> {
  return performAction<CurriculumDocumentResource>(
    `/curriculum-documents/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteCurriculumDocument(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/curriculum-documents/${id}`, { method: "DELETE" });
}
