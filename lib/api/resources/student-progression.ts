"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetch, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";
import {
  listStudents,
  type StudentFilters,
  type StudentResource,
} from "./students";

export type ProgressionLevel = "level_1" | "level_2" | "level_3" | "ambassador";

export interface LearnerAxis {
  points: number;
  max_stage_points: number;
  level: ProgressionLevel;
  level_label: string;
  next_threshold_points: number;
  progress_percentage: number;
  breakdown: {
    recitation_points: number;
    tajweed_points: number;
    commitment_points: number;
  };
  /** Signed - admin-added/subtracted points for this axis/term, see StudentPointAdjustment. */
  manual_adjustment_points: number;
  // A direct override (see overrideStudentProgressionAxis) replaces `points`
  // outright - when is_overridden is true, `points` IS override_points,
  // and the formula/adjustment breakdown above is shown for reference only.
  is_overridden: boolean;
  override_points: number | null;
  promotion_rules: {
    level_2_required: number;
    level_3_required: number;
    ambassador_required: number;
  };
}

export interface MaherAxis {
  points: number;
  max_stage_points: number;
  level: ProgressionLevel;
  level_label: string;
  next_threshold_points: number;
  progress_percentage: number;
  breakdown: {
    punctual_attendance_points: number;
    weekly_commitment_points: number;
    skill_mastery_points: number;
    physical_performance_points: number;
  };
  manual_adjustment_points: number;
  is_overridden: boolean;
  override_points: number | null;
  promotion_rules: {
    level_3_required: number;
    ambassador_required: number;
  };
}

export interface InitiatorAxis {
  points: number;
  max_stage_points: number;
  level: ProgressionLevel;
  level_label: string;
  next_threshold_points: number;
  progress_percentage: number;
  // Confirmed live: can come back null instead of 0 for a freshly-created
  // score row - treat as 0 when displaying.
  major_initiatives_count: number | null;
  initiative_positions_count: number | null;
  manual_adjustment_points: number;
  is_overridden: boolean;
  override_points: number | null;
  promotion_rules: {
    ambassador_required: number;
  };
}

export interface StudentProgressionSummary {
  student_id: number;
  student_name: string;
  quran_path: string;
  academic_term_id: number | null;
  academic_term_name: string | null;
  learner_axis: LearnerAxis;
  maher_axis: MaherAxis;
  initiator_axis: InitiatorAxis;
}

export type InitiativeType = "major" | "position";

export interface LogInitiativeRequest {
  type: InitiativeType;
  /** Default 1 on the BE, min 1, max 10. */
  count?: number;
}

/** GET /students/{id}/progression-summary - needs students.view (near-universal). */
export async function getStudentProgression(
  studentId: number,
): Promise<StudentProgressionSummary> {
  return apiFetch<StudentProgressionSummary>(
    `/students/${studentId}/progression-summary`,
  );
}

/** GET /students/progression-summaries?student_ids=1,2,3 - needs students.view.
 * Up to 100 ids per call; students outside the viewer's scope are silently
 * left out of the result. */
export async function getStudentProgressions(
  studentIds: number[],
): Promise<StudentProgressionSummary[]> {
  return apiFetch<StudentProgressionSummary[]>(
    `/students/progression-summaries?student_ids=${studentIds.join(",")}`,
  );
}

/**
 * One page of GET /students plus each student's progression, in a single
 * Server Action round trip (the client runs Server Actions one at a time,
 * so two separate calls would queue). Progressions are null if that
 * second request fails, so the list still shows.
 */
export async function listStudentsWithProgressions(
  filters?: StudentFilters,
): Promise<{
  result: PaginatedResult<StudentResource>;
  progressions: StudentProgressionSummary[] | null;
}> {
  const result = await listStudents(filters);
  const ids = result.items.map((s) => s.id);
  const progressions =
    ids.length === 0
      ? []
      : await getStudentProgressions(ids).catch(() => null);
  return { result, progressions };
}

/** POST /students/{id}/initiatives - needs behavior.create. Returns the recalculated summary. */
export async function logStudentInitiative(
  studentId: number,
  input: LogInitiativeRequest,
): Promise<ActionResponse<StudentProgressionSummary>> {
  return performAction<StudentProgressionSummary>(
    `/students/${studentId}/initiatives`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export type ProgressionAxis = "learner" | "maher" | "initiator";

export interface StudentPointAdjustmentResource {
  id: number;
  student_id: number;
  academic_term_id: number | null;
  axis: ProgressionAxis;
  points: number;
  reason: string;
  created_by: number | null;
  created_by_user?: UserResource | null;
  created_at: string | null;
}

export interface StorePointAdjustmentRequest {
  academic_term_id?: number | null;
  axis: ProgressionAxis;
  /** Positive only - nobody deducts points; a wrong entry is edited or deleted. */
  points: number;
  reason: string;
}

/** GET /students/{id}/point-adjustments - needs student_points.adjust or student_points.manage. */
export async function listPointAdjustments(
  studentId: number,
): Promise<StudentPointAdjustmentResource[]> {
  return apiFetch<StudentPointAdjustmentResource[]>(
    `/students/${studentId}/point-adjustments`,
  );
}

/** POST /students/{id}/point-adjustments - needs student_points.add or .adjust. Returns the recalculated summary. */
export async function addPointAdjustment(
  studentId: number,
  input: StorePointAdjustmentRequest,
): Promise<ActionResponse<StudentProgressionSummary>> {
  return performAction<StudentProgressionSummary>(
    `/students/${studentId}/point-adjustments`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export interface UpdatePointAdjustmentRequest {
  axis?: ProgressionAxis;
  points?: number;
  reason?: string;
}

/** PUT /point-adjustments/{id} - fix a wrong entry. Needs student_points.manage. */
export async function updatePointAdjustment(
  adjustmentId: number,
  input: UpdatePointAdjustmentRequest,
): Promise<ActionResponse<StudentPointAdjustmentResource>> {
  return performAction<StudentPointAdjustmentResource>(
    `/point-adjustments/${adjustmentId}`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

/** DELETE /point-adjustments/{id} - remove a wrong entry. Needs student_points.manage. */
export async function deletePointAdjustment(
  adjustmentId: number,
): Promise<ActionResponse> {
  return performAction(`/point-adjustments/${adjustmentId}`, {
    method: "DELETE",
  });
}

/** POST /students/{id}/progression-override - needs student_points.adjust
 * (super_admin only). Replaces the axis's final points outright, bypassing
 * the formula - pass points: null to clear the override and revert to the
 * computed value. Returns the recalculated summary. */
export async function overrideStudentProgressionAxis(
  studentId: number,
  axis: ProgressionAxis,
  points: number | null,
): Promise<ActionResponse<StudentProgressionSummary>> {
  return performAction<StudentProgressionSummary>(
    `/students/${studentId}/progression-override`,
    { method: "POST", body: JSON.stringify({ axis, points }) },
  );
}
