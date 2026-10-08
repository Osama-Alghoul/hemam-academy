"use server";

import { apiFetch, buildQuery } from "../http";

export interface EducationalOverviewGroup {
  group_id: number;
  group_name: string;
  guide_name: string | null;
  students_count: number;
  workshop_status: "draft" | "submitted" | "approved" | "rejected" | null;
  sports_activity_status: "scheduled" | "completed" | "cancelled" | null;
  attendance_rate: number;
  completion_percentage: number;
}

export interface EducationalOverview {
  date: string;
  term: { id: number | null; name: string };
  groups: EducationalOverviewGroup[];
  summary: {
    groups_count: number;
    average_completion: number;
    fully_completed_count: number;
  };
}

export interface QuranLaggingStudent {
  student_id: number;
  student_name: string;
  actual_pages: number;
  target_pages: number;
}

export interface QuranWeeklyPaceCircle {
  circle_id: number;
  circle_name: string;
  quran_path: string;
  teacher_name: string | null;
  students_count: number;
  students_with_target: number;
  students_on_pace: number;
  pace_rate: number | null;
  /** Only true once this week's session has happened (session_held). */
  is_lagging: boolean;
  // Whether the circle has a meeting day + time configured. Without one the
  // BE can't tell if this week's session happened yet, so it never flags
  // the circle as lagging. Optional: older API deploys don't send these.
  schedule_known?: boolean;
  session_held?: boolean;
  /** "YYYY-MM-DD HH:mm" of this week's meeting, null when unknown. */
  meeting_at?: string | null;
  lagging_students: QuranLaggingStudent[];
}

export interface QuranWeeklyPaceOverview {
  week: { start_date: string; end_date: string };
  term: { id: number | null; name: string };
  circles: QuranWeeklyPaceCircle[];
  summary: {
    circles_count: number;
    lagging_count: number;
    general_track_circles: number;
    special_track_circles: number;
  };
}

export interface EducationalOverviewFilters {
  date?: string;
  academic_term_id?: number;
}

export interface QuranWeeklyPaceFilters {
  academic_term_id?: number;
}

/** GET /supervisor/educational-overview - needs workshop_preparations.view. */
export async function getEducationalOverview(
  filters?: EducationalOverviewFilters,
): Promise<EducationalOverview> {
  return apiFetch<EducationalOverview>(
    `/supervisor/educational-overview${buildQuery(filters)}`,
  );
}

/** GET /supervisor/quran-weekly-pace - needs quran_preparations.view. */
export async function getQuranWeeklyPaceOverview(
  filters?: QuranWeeklyPaceFilters,
): Promise<QuranWeeklyPaceOverview> {
  return apiFetch<QuranWeeklyPaceOverview>(
    `/supervisor/quran-weekly-pace${buildQuery(filters)}`,
  );
}
