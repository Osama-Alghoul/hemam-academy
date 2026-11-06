"use server";

import type { UserResource } from "@/lib/auth";
import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import type { QuranStudentProfileResource, StudentResource } from "./students";

export type ParentRelationship = "father" | "mother" | "guardian";

export interface ParentResource {
  id: number;
  // Standalone identity fields - the BE prefers the linked user's own
  // name/phone once an account exists, falling back to these (set at
  // profile-creation time, e.g. via bulk student import) otherwise.
  name: string | null;
  phone: string | null;
  national_id: string | null;
  address: string | null;
  emergency_phone: string | null;
  relationship: ParentRelationship;
  // true when user_id is set - a profile can now exist without a login
  // account (e.g. imported alongside a student) until one is explicitly
  // created via createParentAccount()/bulkCreateParentAccounts().
  has_account: boolean;
  user?: UserResource;
  students?: StudentResource[];
  created_at: string | null;
}

export interface ParentFilters {
  // The BE's actual query param is "search" (matches name/phone/national_id/
  // email) - this used to be mis-typed as "name" here, which the BE has
  // never read, so the filter silently did nothing wherever it was passed.
  search?: string;
  national_id?: string;
  per_page?: number;
  page?: number;
}

export interface StoreParentRequest {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
  national_id?: string | null;
  address?: string | null;
  emergency_phone?: string | null;
  relationship: ParentRelationship;
}

export interface UpdateParentRequest {
  name?: string;
  email?: string;
  phone?: string | null;
  password?: string | null;
  national_id?: string | null;
  address?: string | null;
  emergency_phone?: string | null;
  relationship?: ParentRelationship;
}

export async function listParents(
  filters?: ParentFilters,
): Promise<PaginatedResult<ParentResource>> {
  return apiFetchPaginated<ParentResource>(`/parents${buildQuery(filters)}`);
}

export async function getParent(id: number): Promise<ParentResource> {
  return apiFetch<ParentResource>(`/parents/${id}`);
}

export async function createParent(
  input: StoreParentRequest,
): Promise<ActionResponse<ParentResource>> {
  return performAction<ParentResource>("/parents", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateParent(
  id: number,
  input: UpdateParentRequest,
): Promise<ActionResponse<ParentResource>> {
  return performAction<ParentResource>(`/parents/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteParent(id: number): Promise<ActionResponse> {
  return performAction(`/parents/${id}`, { method: "DELETE" });
}

export interface CreatedAccount {
  name: string;
  email: string;
  /** Plaintext - only ever present in this one response, never retrievable again. */
  password: string;
}

export interface CreateParentAccountResult extends CreatedAccount {
  parent_id: number;
  /** The parent's phone, else a child's father/mother phone - for sending
   * the credentials over WhatsApp. Absent from older BE versions. */
  phone?: string | null;
}

export interface ParentBulkCreateAccountsResult {
  created_count: number;
  accounts: CreateParentAccountResult[];
}

/** POST /parents/{id}/create-account - needs users.create. 422s if the
 * parent already has an account. Returns the plaintext password once. */
export async function createParentAccount(
  id: number,
): Promise<ActionResponse<CreateParentAccountResult>> {
  return performAction<CreateParentAccountResult>(
    `/parents/${id}/create-account`,
    { method: "POST" },
  );
}

/** POST /parents/bulk-create-accounts - needs users.create. Omit `ids` to
 * create accounts for every parent that doesn't have one yet. */
export async function bulkCreateParentAccounts(
  ids?: number[],
): Promise<ActionResponse<ParentBulkCreateAccountsResult>> {
  return performAction<ParentBulkCreateAccountsResult>(
    "/parents/bulk-create-accounts",
    { method: "POST", body: JSON.stringify(ids ? { ids } : {}) },
  );
}

/** For a logged-in parent user: their own children. */
export async function getMyChildren(): Promise<StudentResource[]> {
  return apiFetch<StudentResource[]>("/parent/my-children");
}

// GET /parent/children/{student}/behavior returns the raw BehaviorIncident
// (+ raw BehaviorAction[] under "actions") models - ParentController::
// childBehavior() doesn't pass them through BehaviorIncidentResource like
// every other behavior endpoint does, so this is intentionally a smaller,
// separate shape from BehaviorIncidentResource (no nested student/
// academic_term/reported_by_user objects - the caller already knows which
// child this is).
export interface ChildBehaviorAction {
  id: number;
  behavior_incident_id: number;
  action_taken: string;
  action_date: string | null;
  notes: string | null;
  taken_by: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ChildBehaviorIncident {
  id: number;
  student_id: number;
  academic_term_id: number;
  title: string;
  description: string | null;
  type: "positive" | "negative";
  severity: "minor" | "moderate" | "severe";
  status: "pending" | "in_progress" | "resolved";
  incident_date: string;
  reported_by: number | null;
  actions: ChildBehaviorAction[];
  created_at: string | null;
  updated_at: string | null;
}

/** For a logged-in parent user (or super_admin/general_manager/
 * female_general_manager): a specific child's behavior incidents - needs
 * parent.children.view, and the BE enforces the child actually belongs to
 * this parent (403 otherwise). */
export async function getChildBehavior(
  studentId: number,
): Promise<ChildBehaviorIncident[]> {
  return apiFetch<ChildBehaviorIncident[]>(
    `/parent/children/${studentId}/behavior`,
  );
}

// GET /parent/children/{student}/session-notes - the teacher's per-session
// "ماذا أخذ الطلاب اليوم" write-up (WorkshopPreparation.parent_summary /
// QuranPreparation.parent_summary), for every session of this child's
// group/circle where the teacher actually wrote one. A hand-built response
// (ParentController::childSessionNotes(), not a Resource collection), so
// this is its own small shape rather than the full Workshop·/
// QuranPreparationResource types.
export interface ChildSessionNote {
  id: number;
  type: "educational" | "quran";
  date: string | null;
  group_name?: string | null;
  workshop_name?: string | null;
  circle_name?: string | null;
  topic: string | null;
  parent_summary: string;
  teacher_name: string | null;
}

/** For a logged-in parent user (or super_admin/general_manager/
 * female_general_manager): the teacher-written session summaries for this
 * child, needs parent.children.view, ownership-checked the same as
 * getChildBehavior. */
export async function getChildSessionNotes(
  studentId: number,
): Promise<ChildSessionNote[]> {
  return apiFetch<ChildSessionNote[]>(
    `/parent/children/${studentId}/session-notes`,
  );
}

/**
 * GET /parent/children/{id}/quran-profile - a parent's read-only view of
 * their own child's Quran profile (GET /students/{id}/quran-profile needs
 * quran_circles.view, which parents don't hold). null when there's none.
 */
export async function getChildQuranProfile(
  studentId: number,
): Promise<QuranStudentProfileResource | null> {
  return apiFetch<QuranStudentProfileResource | null>(
    `/parent/children/${studentId}/quran-profile`,
  );
}
