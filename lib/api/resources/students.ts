"use server";

import type { UserResource } from "@/lib/auth";
import type { DayOfWeek } from "@/lib/schedule";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { CreatedAccount, ParentResource } from "./parents";
import type { QuranCircleResource } from "./quran-circles";
import type { BehaviorIncidentResource } from "./behavior-incidents";
import type { SportsEvaluationResource } from "./sports-activities";

export type Gender = "male" | "female";
// Was a fixed 2-value enum (general/special); the BE now manages quran
// paths dynamically via GET /quran-paths (see ./quran-paths) - current keys
// are general/special/full_quran/15_juz, and an admin can add more. A plain
// string so any admin-added path key round-trips without a type change here.
export type QuranPathKey = string;
// Was a fixed 3-value enum (primary/middle/secondary); the BE now manages
// stages dynamically via GET /educational-stages (see ./educational-stages)
// - current codes are young_leader/al_rowad/tawaq/safir_al_safwa, with the
// legacy three still accepted for old records. A plain string so any
// admin-added stage code round-trips without a type change here.
export type EducationalStage = string;

export interface StudentResource {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  national_id: string | null;
  birth_date: string | null;
  gender: Gender;
  quran_path: string;
  educational_stage: EducationalStage;
  // BE-computed Arabic label for educational_stage (dynamic-stage-aware,
  // falls back to the legacy static map for primary/middle/secondary) -
  // prefer this over a local label map wherever a full StudentResource is
  // already in hand.
  educational_stage_label?: string;
  medical_notes: string | null;
  address?: string | null;
  school?: string | null;
  mother_phone?: string | null;
  father_phone?: string | null;
  health_insurance?: string | null;
  is_active: boolean;
  // is_paid is omitted for teachers / guides / sports officers (BE
  // AccessScope::canSeePrivateStudentData), together with the phones and
  // health insurance.
  // The rest only arrive when the viewer holds financial.view (super_admin
  // only) - absent for everyone else, not null.
  is_paid?: boolean;
  amount_paid?: number;
  discount_name?: string | null;
  discount_value?: number;
  subscription_fee?: number;
  net_due?: number;
  // Bundled directly onto the base student resource (not permission-gated
  // like the richer QuranStudentProfileResource-based "الملف القرآني"
  // section is) - safe to show unconditionally wherever a StudentResource
  // is already in hand.
  quran_circle_id?: number | null;
  quran_circle_name?: string | null;
  quran_circle?: { id: number; name: string; quran_path: string } | null;
  group_id?: number | null;
  group_name?: string | null;
  group?: { id: number; name: string; gender: string } | null;
  // Optional - not every student has a guardian on file (some are old/
  // independent enough to manage their own record).
  parent_profile_id: number | null;
  parent?: ParentResource;
  user?: UserResource | null;
  created_at: string | null;
}

export interface QuranStudentProfileResource {
  id: number;
  student_id: number;
  student?: StudentResource;
  quran_circle_id: number | null;
  quran_circle?: QuranCircleResource | null;
  quran_path: string;
  current_juz: number;
  current_surah: string | null;
  target_daily_pages: number;
  total_memorized_juz: number;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface StudentFilters {
  // StudentController::index() reads this as `search` (matches first_name/
  // last_name/national_id via LIKE) - it was mis-typed as `name` here, which
  // the BE has never read, so this filter silently did nothing wherever it
  // was passed (same bug class as the earlier ParentFilters.search fix).
  search?: string;
  national_id?: string;
  quran_path?: string;
  educational_stage?: EducationalStage;
  parent_id?: number;
  group_id?: number;
  quran_circle_id?: number;
  // Students of a group or circle that meets on this weekday.
  meeting_day?: DayOfWeek;
  // /points: limits a supervisor to their domain's students (circles and/or groups).
  for_points?: boolean;
  per_page?: number;
  page?: number;
}

export interface StoreStudentRequest {
  parent_profile_id?: number | null;
  first_name: string;
  last_name: string;
  national_id?: string | null;
  birth_date?: string | null;
  gender: Gender;
  // Omitted for stages with no path (القائد الصغير); the BE defaults it.
  quran_path?: QuranPathKey;
  educational_stage: EducationalStage;
  medical_notes?: string | null;
  // Optional extra contact/enrollment details. Leaving father_phone set with
  // no parent_profile_id makes the BE auto-create (or reuse, by phone) a
  // parent account and link it - see StudentFormDialog's hint text.
  address?: string | null;
  school?: string | null;
  mother_phone?: string | null;
  father_phone?: string | null;
  health_insurance?: string | null;
  email?: string | null;
  password?: string | null;
  create_user?: boolean;
  // financial.view only - silently ignored by the BE for anyone else.
  amount_paid?: number;
  discount_name?: string | null;
  discount_value?: number;
}

export interface UpdateStudentRequest {
  parent_profile_id?: number | null;
  first_name?: string;
  last_name?: string;
  national_id?: string | null;
  birth_date?: string | null;
  gender?: Gender;
  quran_path?: QuranPathKey;
  educational_stage?: EducationalStage;
  medical_notes?: string | null;
  address?: string | null;
  school?: string | null;
  mother_phone?: string | null;
  father_phone?: string | null;
  health_insurance?: string | null;
  is_active?: boolean;
  amount_paid?: number;
  discount_name?: string | null;
  discount_value?: number;
}

export interface UpdateQuranStudentProfileRequest {
  quran_circle_id?: number | null;
  quran_path?: "general" | "special" | "full_quran" | "half_quran" | null;
  current_juz?: number | null;
  current_surah?: string | null;
  target_daily_pages?: number | null;
  total_memorized_juz?: number | null;
  notes?: string | null;
}

export async function listStudents(
  filters?: StudentFilters,
): Promise<PaginatedResult<StudentResource>> {
  return apiFetchPaginated<StudentResource>(`/students${buildQuery(filters)}`);
}

export async function getStudent(id: number): Promise<StudentResource> {
  return apiFetch<StudentResource>(`/students/${id}`);
}

export async function createStudent(
  input: StoreStudentRequest,
): Promise<ActionResponse<StudentResource>> {
  return performAction<StudentResource>("/students", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface BulkImportError {
  index?: number;
  national_id?: string | null;
  message: string;
}

// The parsed-from-Excel row for a name that was skipped as a duplicate -
// same shape BulkCreateStudentInput/`POST /students/bulk` expects, so it can
// be force-added later with no re-parsing.
export interface BulkImportDuplicateRow {
  first_name: string;
  last_name: string;
  national_id: string | null;
  birth_date: string | null;
  gender: Gender;
  quran_path: QuranPathKey;
  educational_stage: EducationalStage;
  medical_notes: string | null;
  address: string | null;
  school: string | null;
  mother_phone: string | null;
  father_phone: string | null;
  health_insurance: string | null;
}

export interface BulkImportDuplicateExisting {
  // null when the conflict is with another row earlier in the same file
  // (source: "file") rather than a real, already-saved student.
  id: number | null;
  full_name: string;
  gender: Gender;
  birth_date: string | null;
  school: string | null;
  address: string | null;
  mother_phone: string | null;
  father_phone: string | null;
  created_at: string | null;
}

export interface BulkImportDuplicate {
  full_name: string;
  // "database" - matches a student already saved. "file" - matches another
  // row earlier in this same upload.
  source: "database" | "file";
  row: BulkImportDuplicateRow;
  existing: BulkImportDuplicateExisting;
}

export interface BulkImportResult {
  success_count: number;
  errors_count: number;
  errors: BulkImportError[];
  duplicates_count: number;
  duplicates: BulkImportDuplicate[];
}

/** POST /students/import - Excel/CSV upload (xlsx/csv/xls, max 10MB), needs students.create. */
export async function importStudents(
  file: File,
): Promise<ActionResponse<BulkImportResult>> {
  const formData = new FormData();
  formData.append("file", file);

  return performAction<BulkImportResult>("/students/import", {
    method: "POST",
    body: formData,
  });
}

export interface BulkCreateStudentsResult {
  success_count: number;
  errors_count: number;
  errors: BulkImportError[];
}

/**
 * POST /students/bulk - needs students.create. Used to force-add rows the
 * import flagged as name duplicates once the admin reviews and confirms them
 * (one, several, or all at once).
 */
export async function bulkCreateStudents(
  students: BulkImportDuplicateRow[],
): Promise<ActionResponse<BulkCreateStudentsResult>> {
  return performAction<BulkCreateStudentsResult>("/students/bulk", {
    method: "POST",
    body: JSON.stringify({ students }),
  });
}

export async function updateStudent(
  id: number,
  input: UpdateStudentRequest,
): Promise<ActionResponse<StudentResource>> {
  return performAction<StudentResource>(`/students/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteStudent(id: number): Promise<ActionResponse> {
  return performAction(`/students/${id}`, { method: "DELETE" });
}

export interface BulkDeleteResult {
  deleted_count: number;
}

/** POST /students/bulk-delete - needs students.delete. */
export async function bulkDeleteStudents(
  ids: number[],
): Promise<ActionResponse<BulkDeleteResult>> {
  return performAction<BulkDeleteResult>("/students/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export interface RelinkParentsResult {
  students_linked: number;
}

/** POST /students/relink-parents - needs students.edit. Re-runs the
 * father_phone → ParentProfile auto-linking for any student that's missing
 * it. Exists because that linking used to only run via a queued job that
 * silently never executed (no queue worker on this host) - bulk-imported/
 * bulk-created students before the fix are stuck without a linked parent
 * until this is triggered once. Safe to call repeatedly; a no-op once
 * every student with a father_phone already has a parent_profile_id. */
export async function relinkStudentParents(): Promise<
  ActionResponse<RelinkParentsResult>
> {
  return performAction<RelinkParentsResult>("/students/relink-parents", {
    method: "POST",
  });
}

export interface CreateStudentAccountResult extends CreatedAccount {
  student_id: number;
}

export interface StudentBulkCreateAccountsResult {
  created_count: number;
  accounts: CreateStudentAccountResult[];
}

/** POST /students/{id}/create-account - needs users.create. 422s if the
 * student already has an account. Returns the plaintext password once -
 * it can never be retrieved again after this response. */
export async function createStudentAccount(
  id: number,
): Promise<ActionResponse<CreateStudentAccountResult>> {
  return performAction<CreateStudentAccountResult>(
    `/students/${id}/create-account`,
    { method: "POST" },
  );
}

/** POST /students/bulk-create-accounts - needs users.create. Omit `ids` to
 * create accounts for every student that doesn't have one yet. */
export async function bulkCreateStudentAccounts(
  ids?: number[],
): Promise<ActionResponse<StudentBulkCreateAccountsResult>> {
  return performAction<StudentBulkCreateAccountsResult>(
    "/students/bulk-create-accounts",
    { method: "POST", body: JSON.stringify(ids ? { ids } : {}) },
  );
}

export async function getStudentQuranProfile(
  studentId: number,
): Promise<QuranStudentProfileResource> {
  return apiFetch<QuranStudentProfileResource>(
    `/students/${studentId}/quran-profile`,
  );
}

export async function updateStudentQuranProfile(
  studentId: number,
  input: UpdateQuranStudentProfileRequest,
): Promise<ActionResponse<QuranStudentProfileResource>> {
  return performAction<QuranStudentProfileResource>(
    `/students/${studentId}/quran-profile`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export interface StudentBehaviorReport {
  summary: {
    total_records: number;
    positive_count: number;
    negative_count: number;
    minor_count: number;
    moderate_count: number;
    severe_count: number;
    resolved_count: number;
  };
  incidents: BehaviorIncidentResource[];
}

export async function getStudentBehavior(
  studentId: number,
): Promise<StudentBehaviorReport> {
  return apiFetch<StudentBehaviorReport>(`/students/${studentId}/behavior`);
}

export interface StudentSportsReport {
  summary: {
    total_activities_evaluated: number;
    avg_fitness_score: number;
    avg_skill_score: number;
    avg_sportsmanship_score: number;
    overall_average: number;
  };
  evaluations: SportsEvaluationResource[];
}

export async function getStudentSportsEvaluations(
  studentId: number,
): Promise<StudentSportsReport> {
  return apiFetch<StudentSportsReport>(
    `/students/${studentId}/sports-evaluations`,
  );
}
