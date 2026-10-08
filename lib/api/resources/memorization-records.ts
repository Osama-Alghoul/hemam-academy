"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { StudentResource } from "./students";
import type { AcademicTermResource } from "./terms";
import type { QuranCircleResource } from "./quran-circles";

export type RecitationType =
  | "new_memorization"
  | "review"
  | "exam"
  | "recitation"
  | "combined";

export type MasteryLevel = "excellent" | "very_good" | "good" | "needs_repeat";

export interface MemorizationSegment {
  surah_number: number;
  surah_name?: string;
  from_verse: number;
  to_verse: number;
}

export interface MemorizationRecordResource {
  id: number;
  student_id: number;
  student?: StudentResource;
  academic_term_id: number | null;
  academic_term?: AcademicTermResource;
  quran_circle_id: number | null;
  quran_circle?: QuranCircleResource;
  teacher_id: number | null;
  teacher?: UserResource;
  recitation_type: RecitationType;
  recitation_type_label: string;
  segments: MemorizationSegment[];
  surah_number: number | null;
  from_verse: number | null;
  to_verse: number | null;
  pages_count: number;
  major_errors: number;
  minor_errors: number;
  score: number;
  mastery_level: MasteryLevel;
  mastery_level_label: string;
  tajweed_notes: string[];
  teacher_guidance: string | null;
  audio_url: string | null;
  date: string | null;
  notes: string | null;
  // Distinct from `notes` - a note the teacher deliberately flags for the
  // Qur'anic supervisor's attention, surfaced in QuranSupervisorDashboard.
  supervisor_note: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface MemorizationRecordFilters {
  quran_circle_id?: number;
  student_id?: number;
  teacher_id?: number;
  surah_number?: number;
  date?: string;
  start_date?: string;
  end_date?: string;
  /** Only records the teacher flagged for the Qur'anic supervisor. */
  has_supervisor_note?: boolean;
  per_page?: number;
  page?: number;
}

export interface StoreMemorizationRecordRequest {
  student_id: number;
  academic_term_id?: number | null;
  quran_circle_id?: number | null;
  teacher_id?: number | null;
  recitation_type?: RecitationType;
  segments?: MemorizationSegment[];
  surah_number?: number;
  from_verse?: number;
  to_verse?: number;
  pages_count?: number;
  major_errors?: number;
  minor_errors?: number;
  score?: number;
  mastery_level?: MasteryLevel;
  tajweed_notes?: string[];
  teacher_guidance?: string | null;
  date?: string;
  notes?: string | null;
  supervisor_note?: string | null;
}

export type UpdateMemorizationRecordRequest =
  Partial<StoreMemorizationRecordRequest>;

export interface ShareMemorizationReportResult {
  record_id: number;
  student_id: number;
  student_name: string;
  parent_phone: string;
  formatted_whatsapp_text: string;
  whatsapp_url: string;
}

export async function listMemorizationRecords(
  filters?: MemorizationRecordFilters,
): Promise<PaginatedResult<MemorizationRecordResource>> {
  return apiFetchPaginated<MemorizationRecordResource>(
    `/memorization-records${buildQuery(filters)}`,
  );
}

export async function getMemorizationRecord(
  id: number,
): Promise<MemorizationRecordResource> {
  return apiFetch<MemorizationRecordResource>(`/memorization-records/${id}`);
}

/** For a specific student: their full recitation history, most recent first. */
export async function getStudentMemorizationRecords(
  studentId: number,
  filters?: { per_page?: number; page?: number },
): Promise<PaginatedResult<MemorizationRecordResource>> {
  return apiFetchPaginated<MemorizationRecordResource>(
    `/students/${studentId}/memorization-records${buildQuery(filters)}`,
  );
}

/**
 * `audioFile` uploads the recitation recording alongside the record in one
 * request (POST /memorization-records accepts audio_file as a multipart
 * field). Passed as a `File` specifically (not a plain `Blob`) - Next.js's
 * Server Action argument serialization has documented support for File
 * objects crossing the client→server boundary, which a MediaRecorder Blob
 * doesn't get on its own, so wrap it client-side first (`new File([blob], ...)`).
 */
export async function createMemorizationRecord(
  input: StoreMemorizationRecordRequest,
  audioFile?: File,
): Promise<ActionResponse<MemorizationRecordResource>> {
  if (!audioFile) {
    return performAction<MemorizationRecordResource>("/memorization-records", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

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
  formData.append("audio_file", audioFile);

  return performAction<MemorizationRecordResource>("/memorization-records", {
    method: "POST",
    body: formData,
  });
}

export async function updateMemorizationRecord(
  id: number,
  input: UpdateMemorizationRecordRequest,
): Promise<ActionResponse<MemorizationRecordResource>> {
  return performAction<MemorizationRecordResource>(
    `/memorization-records/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteMemorizationRecord(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/memorization-records/${id}`, { method: "DELETE" });
}

/** Generates a formatted WhatsApp report + wa.me link straight to the student's parent. */
export async function shareMemorizationReport(
  id: number,
): Promise<ShareMemorizationReportResult> {
  return apiFetch<ShareMemorizationReportResult>(
    `/memorization-records/${id}/share-report`,
  );
}
