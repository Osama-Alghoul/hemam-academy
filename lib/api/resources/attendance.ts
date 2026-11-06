"use server";

import {
  apiFetch,
  apiFetchPaginated,
  buildQuery,
  performAction,
} from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export type AttendanceType = "educational" | "quranic" | "sports" | "general";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface AttendanceResource {
  id: number;
  academic_term_id: number;
  academic_term?: { id: number; name: string; code: string };
  student_id: number;
  student?: {
    id: number;
    full_name: string;
    gender: string;
    quran_path: string;
  };
  group_id: number | null;
  group?: { id: number; name: string; attendance_recorder_id?: number | null };
  quran_circle_id: number | null;
  quran_circle?: { id: number; name: string };
  /** The sports activity a sports row was recorded for (null on older rows). */
  sports_activity_id?: number | null;
  sports_activity?: { id: number; title: string } | null;
  type: AttendanceType;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
  recorded_by: number | null;
  recorder?: { id: number; name: string };
  created_at: string | null;
  updated_at: string | null;
}

export interface AttendanceFilters {
  academic_term_id?: number;
  student_id?: number;
  group_id?: number;
  quran_circle_id?: number;
  sports_activity_id?: number;
  type?: AttendanceType;
  status?: AttendanceStatus;
  date?: string;
  start_date?: string;
  end_date?: string;
  per_page?: number;
  page?: number;
}

export interface AttendanceSummaryFilters {
  academic_term_id?: number;
  group_id?: number;
  quran_circle_id?: number;
  student_id?: number;
  type?: AttendanceType;
  date?: string;
  start_date?: string;
  end_date?: string;
}

export interface AttendanceSummary {
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRatePct: number;
}

export interface StoreAttendanceRequest {
  academic_term_id: number;
  /** The meeting's day (ignored for sports: the activity's date is used). */
  date: string;
  type: AttendanceType;
  group_id?: number | null;
  quran_circle_id?: number | null;
  sports_activity_id?: number | null;
  attendances: {
    student_id: number;
    status: AttendanceStatus;
    notes?: string | null;
  }[];
}

export interface UpdateAttendanceRequest {
  status?: AttendanceStatus;
  type?: AttendanceType;
  notes?: string | null;
}

/**
 * One meeting attendance can be recorded for: a scheduled day of a group or
 * circle, a sports activity, or (general attendance) a day of the week.
 */
export interface AttendanceSession {
  date: string;
  time: string | null;
  day: string;
  /** Its day has come and, with a time, that time has passed. */
  started: boolean;
  /** Already has attendance; it can't be recorded again. */
  recorded: boolean;
  sports_activity_id?: number;
  title?: string;
  group_id?: number | null;
  group_name?: string | null;
  /** The activity's group roster (sports only). */
  students?: { id: number; full_name: string }[];
}

export interface AttendanceSessions {
  type: AttendanceType;
  week_start: string;
  week_end: string;
  today: string;
  /** False when a group/circle has no weekly schedule: only today is offered. */
  schedule_known: boolean;
  sessions: AttendanceSession[];
}

/** This week's meetings (Saturday to Friday) to record attendance for. */
export async function getAttendanceSessions(filters: {
  type: AttendanceType;
  group_id?: number;
  quran_circle_id?: number;
}): Promise<AttendanceSessions> {
  return apiFetch<AttendanceSessions>(
    `/attendance/sessions${buildQuery(filters)}`,
  );
}

export async function listAttendance(
  filters?: AttendanceFilters,
): Promise<PaginatedResult<AttendanceResource>> {
  return apiFetchPaginated<AttendanceResource>(
    `/attendance${buildQuery(filters)}`,
  );
}

export async function getAttendance(id: number): Promise<AttendanceResource> {
  return apiFetch<AttendanceResource>(`/attendance/${id}`);
}

/** Bulk-records attendance for a group/circle session in one call. */
export async function recordAttendance(
  input: StoreAttendanceRequest,
): Promise<ActionResponse<AttendanceResource[]>> {
  return performAction<AttendanceResource[]>("/attendance", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAttendance(
  id: number,
  input: UpdateAttendanceRequest,
): Promise<ActionResponse<AttendanceResource>> {
  return performAction<AttendanceResource>(`/attendance/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteAttendance(id: number): Promise<ActionResponse> {
  return performAction(`/attendance/${id}`, { method: "DELETE" });
}

export async function getAttendanceSummary(
  filters?: AttendanceSummaryFilters,
): Promise<AttendanceSummary> {
  const raw = await apiFetch<{
    total_records: string | number;
    present_count: string | number;
    absent_count: string | number;
    late_count: string | number;
    excused_count: string | number;
    attendance_rate_pct: number;
  }>(`/attendance/summary${buildQuery(filters)}`);

  return {
    totalRecords: Number(raw.total_records),
    presentCount: Number(raw.present_count),
    absentCount: Number(raw.absent_count),
    lateCount: Number(raw.late_count),
    excusedCount: Number(raw.excused_count),
    attendanceRatePct: raw.attendance_rate_pct,
  };
}

export interface GroupAttendanceStudentSummary {
  student_id: number;
  student_name: string;
  total_days: number;
  present_days: number;
  absent_days: number;
  excused_days: number;
  attendance_rate: number;
}

export interface GroupAttendanceSummary {
  group_id: number;
  group_name: string;
  group_code: string | null;
  guide: { id: number; name: string } | null;
  students_count: number;
  group_attendance_rate: number;
  students: GroupAttendanceStudentSummary[];
}

/** Groups overview for the attendance homepage - each group with its guide, rate, and students. */
export async function getAttendanceGroupsSummary(filters?: {
  academic_term_id?: number;
}): Promise<GroupAttendanceSummary[]> {
  return apiFetch<GroupAttendanceSummary[]>(
    `/attendance/groups-summary${buildQuery(filters)}`,
  );
}

export interface CircleAttendanceStudentSummary {
  student_id: number;
  student_name: string;
  total_days: number;
  present_days: number;
  absent_days: number;
  excused_days: number;
  attendance_rate: number;
}

export interface CircleAttendanceSummary {
  quran_circle_id: number;
  circle_name: string;
  quran_path: string | null;
  teacher: { id: number; name: string } | null;
  students_count: number;
  circle_attendance_rate: number;
  students: CircleAttendanceStudentSummary[];
}

// Quran circles are a separate concept from educational groups (a student
// can belong to a circle without belonging to any group, and vice versa),
// so attendance recorded against a circle never shows up in
// getAttendanceGroupsSummary - this is the circle-scoped counterpart, backed
// by its own BE endpoint.
/** Circles overview for the attendance homepage - each circle with its teacher, rate, and students. */
export async function getAttendanceCirclesSummary(filters?: {
  academic_term_id?: number;
}): Promise<CircleAttendanceSummary[]> {
  return apiFetch<CircleAttendanceSummary[]>(
    `/attendance/circles-summary${buildQuery(filters)}`,
  );
}

export interface AttendanceMatrixDay {
  date: string;
  status: AttendanceStatus | "unrecorded";
  color_code: string;
  notes: string | null;
}

export interface AttendanceMatrixStudent {
  student_id: number;
  student_name: string;
  attendance_rate: number;
  days: AttendanceMatrixDay[];
}

export interface AttendanceMatrix {
  total_days: number;
  dates: string[];
  students: AttendanceMatrixStudent[];
}

export interface AttendanceMatrixFilters {
  group_id?: number;
  quran_circle_id?: number;
  academic_term_id?: number;
}

/** GitHub-style day-by-day attendance heatmap for a group/circle over the term. */
export async function getAttendanceMatrix(
  filters?: AttendanceMatrixFilters,
): Promise<AttendanceMatrix> {
  return apiFetch<AttendanceMatrix>(`/attendance/matrix${buildQuery(filters)}`);
}

/** One recorded meeting in the attendance archive (GET /attendance/meetings). */
export interface AttendanceMeeting {
  date: string;
  type: AttendanceType;
  group_id: number | null;
  group_name: string | null;
  quran_circle_id: number | null;
  quran_circle_name: string | null;
  sports_activity_id: number | null;
  sports_activity_name: string | null;
  recorded_by_name: string | null;
  total_count: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  excused_count: number;
  attendance_rate: number;
}

export interface AttendanceMeetingFilters {
  academic_term_id?: number;
  type?: AttendanceType;
  group_id?: number;
  quran_circle_id?: number;
  sports_activity_id?: number;
  start_date?: string;
  end_date?: string;
  per_page?: number;
  page?: number;
}

/**
 * The attendance archive: one row per recorded meeting, newest first, with
 * per-status counts. Scoped like GET /attendance (attendance.view): own
 * groups/circles/activities for field roles, the area for a supervisor,
 * everything for a manager.
 */
export async function listAttendanceMeetings(
  filters?: AttendanceMeetingFilters,
): Promise<PaginatedResult<AttendanceMeeting>> {
  return apiFetchPaginated<AttendanceMeeting>(
    `/attendance/meetings${buildQuery(filters)}`,
  );
}
