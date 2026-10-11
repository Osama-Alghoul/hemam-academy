"use server";

import { apiFetch, buildQuery } from "../http";

export interface ReportAbsentStudent {
  student_id: number;
  student_name: string | null;
  group_name?: string | null;
  circle_name?: string | null;
  notes: string | null;
}

export interface ReportAttendanceSummary {
  total_records: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  excused_count: number;
  attendance_rate: number;
  absent_students: ReportAbsentStudent[];
  excused_students?: ReportAbsentStudent[];
}

export interface ReportPersonRef {
  id: number;
  name: string;
}

export interface WorkshopPreparationReportEntry {
  id: number;
  workshop_id: number;
  workshop_name: string;
  group_id: number;
  group_name: string | null;
  session_number: number | null;
  topic: string | null;
  preparation_stage: string | null;
  deepening_stage: string | null;
  application_stage: string | null;
  status: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  prepared_by: ReportPersonRef | null;
  reviewed_by: ReportPersonRef | null;
  notes: string | null;
  parent_summary: string | null;
}

export interface BehaviorIncidentActionEntry {
  id: number;
  action_taken: string;
  action_date: string | null;
  taken_by: string | null;
  notes: string | null;
}

export interface BehaviorIncidentReportEntry {
  id: number;
  student_id: number;
  student_name: string | null;
  group_name: string | null;
  title: string;
  type: string;
  severity: string;
  status: string;
  description: string | null;
  incident_date: string;
  reported_by: ReportPersonRef | null;
  actions: BehaviorIncidentActionEntry[];
}

export interface DailyEducationalReport {
  date: string;
  attendance_summary: ReportAttendanceSummary;
  workshop_preparations: WorkshopPreparationReportEntry[];
  behavior_incidents: BehaviorIncidentReportEntry[];
}

export interface SportsEvaluationReportEntry {
  student_id: number;
  student_name: string | null;
  fitness_score: number | null;
  skill_score: number | null;
  sportsmanship_score: number | null;
  notes: string | null;
}

export interface SportsActivityReportEntry {
  id: number;
  title: string;
  description: string | null;
  activity_type: string;
  location: string | null;
  activity_date: string;
  status: string;
  coach: ReportPersonRef | null;
  preparation: {
    id: number;
    warmup_plan: string | null;
    main_drills: string | null;
    required_equipment: string | null;
    notes: string | null;
    prepared_by: string | null;
  } | null;
  evaluations_summary: {
    evaluations_count: number;
    average_fitness_score: number;
    average_skill_score: number;
    average_sportsmanship: number;
    evaluations: SportsEvaluationReportEntry[];
  };
}

export interface DailySportsReport {
  date: string;
  attendance_summary: ReportAttendanceSummary;
  activities: SportsActivityReportEntry[];
}

export interface MemorizationReportEntry {
  id: number;
  student_id: number;
  student_name: string | null;
  circle_name: string | null;
  surah_number: number;
  from_verse: number;
  to_verse: number;
  pages_count: number;
  teacher_name: string | null;
  notes: string | null;
}

export interface QuranPreparationReportEntry {
  id: number;
  quran_circle_id: number;
  circle_name: string | null;
  session_number: number | null;
  topic: string | null;
  taqeen_verses: string | null;
  tadabbur_notes: string | null;
  majlis_quran: string | null;
  status: string;
  prepared_by: string | null;
  reviewed_by: string | null;
  notes: string | null;
  parent_summary: string | null;
}

export interface DailyQuranReport {
  date: string;
  attendance_summary: ReportAttendanceSummary;
  total_pages_memorized: number;
  memorization_records_count: number;
  memorization_records: MemorizationReportEntry[];
  preparations: QuranPreparationReportEntry[];
}

export interface WeeklyGroupBreakdownEntry {
  group_id: number;
  group_name: string;
  guide_name: string | null;
  students_count: number;
  attendance_rate: number;
  workshops_count: number;
}

export interface WeeklyEducationalReport {
  period: { start_date: string; end_date: string };
  total_groups: number;
  workshops_prepared: number;
  workshops_approved: number;
  weekly_attendance_rate: number;
  behavior_incidents_total: number;
  positive_incidents_count: number;
  negative_incidents_count: number;
  groups_breakdown: WeeklyGroupBreakdownEntry[];
}

export interface WeeklyCircleBreakdownEntry {
  circle_id: number;
  circle_name: string;
  teacher_name: string | null;
  quran_path: string | null;
  students_count: number;
  pages_memorized: number;
  attendance_rate: number;
}

export interface WeeklyQuranReport {
  period: { start_date: string; end_date: string };
  total_circles: number;
  total_pages_memorized: number;
  sessions_count: number;
  weekly_attendance_rate: number;
  circles_breakdown: WeeklyCircleBreakdownEntry[];
}

export interface TermSummaryReport {
  term: {
    id: number | null;
    name: string;
    code: string | null;
    is_current: boolean;
  };
  tabs: {
    educational: {
      title: string;
      groups_count: number;
      workshops_prepared: number;
      workshops_approved: number;
      overall_attendance_rate: number;
    };
    quranic: {
      title: string;
      circles_count: number;
      total_pages_memorized: number;
      overall_attendance_rate: number;
    };
    sports: {
      title: string;
      activities_count: number;
      evaluations_count: number;
      average_physical_score: number;
    };
    behavior: {
      title: string;
      total_incidents: number;
      resolved_incidents: number;
      positive_notes: number;
      negative_incidents: number;
    };
    students: {
      title: string;
      total_students: number;
      active_students: number;
      general_track_count: number;
      special_track_count: number;
    };
    staff: {
      title: string;
      total_staff: number;
      supervisors_count: number;
      quran_teachers_count: number;
      group_guides_count: number;
    };
  };
}

export interface FinancialReportStudentEntry {
  student_id: number;
  student_name: string;
  quran_path: string;
  educational_stage: string;
  subscription_fee: number;
  amount_paid: number;
  discount_name: string | null;
  discount_value: number;
  net_due: number;
  outstanding: number;
  is_paid: boolean;
}

export interface FinancialReport {
  term: {
    id: number | null;
    name: string;
    default_subscription_fee: number;
  };
  summary: {
    total_students: number;
    paid_count: number;
    unpaid_count: number;
    total_expected: number;
    total_collected: number;
    total_discounted: number;
    total_outstanding: number;
  };
  students: FinancialReportStudentEntry[];
}

export interface DailyEducationalReportFilters {
  date?: string;
  group_id?: number;
}

export interface DailyReportFilters {
  date?: string;
}

export interface DailyQuranReportFilters {
  date?: string;
  quran_circle_id?: number;
}

export interface WeeklyReportFilters {
  start_date?: string;
  end_date?: string;
}

export interface TermSummaryFilters {
  academic_term_id?: number;
}

export async function getDailyEducationalReport(
  filters?: DailyEducationalReportFilters,
): Promise<DailyEducationalReport> {
  return apiFetch<DailyEducationalReport>(
    `/reports/daily/educational${buildQuery(filters)}`,
  );
}

export async function getDailySportsReport(
  filters?: DailyReportFilters,
): Promise<DailySportsReport> {
  return apiFetch<DailySportsReport>(
    `/reports/daily/sports${buildQuery(filters)}`,
  );
}

export async function getDailyQuranReport(
  filters?: DailyQuranReportFilters,
): Promise<DailyQuranReport> {
  return apiFetch<DailyQuranReport>(
    `/reports/daily/quran${buildQuery(filters)}`,
  );
}

export async function getWeeklyEducationalReport(
  filters?: WeeklyReportFilters,
): Promise<WeeklyEducationalReport> {
  return apiFetch<WeeklyEducationalReport>(
    `/reports/weekly/educational${buildQuery(filters)}`,
  );
}

export async function getWeeklyQuranReport(
  filters?: WeeklyReportFilters,
): Promise<WeeklyQuranReport> {
  return apiFetch<WeeklyQuranReport>(
    `/reports/weekly/quran${buildQuery(filters)}`,
  );
}

export async function getTermSummaryReport(
  filters?: TermSummaryFilters,
): Promise<TermSummaryReport> {
  return apiFetch<TermSummaryReport>(
    `/reports/term/summary${buildQuery(filters)}`,
  );
}

/** GET /reports/financial - gated on financial.view, not reports.view. */
export async function getFinancialReport(): Promise<FinancialReport> {
  return apiFetch<FinancialReport>("/reports/financial");
}

export type AbsenceAttendanceType = "educational" | "quran" | "sports";

export interface RepeatedAbsenceEntry {
  date: string | null;
  type: AbsenceAttendanceType;
  group_name: string | null;
  circle_name: string | null;
  notes: string | null;
}

export interface RepeatedAbsenceStudent {
  student_id: number;
  student_name: string | null;
  absences_count: number;
  last_absence_date: string | null;
  absences: RepeatedAbsenceEntry[];
  group_name: string | null;
  circle_name: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  father_phone: string | null;
  mother_phone: string | null;
}

export interface RepeatedAbsencesReport {
  start_date: string;
  end_date: string;
  min_absences: number;
  type: AbsenceAttendanceType | null;
  students_count: number;
  students: RepeatedAbsenceStudent[];
}

export interface RepeatedAbsencesFilters {
  min_absences?: number;
  start_date?: string;
  end_date?: string;
  type?: AbsenceAttendanceType;
  group_id?: number;
  quran_circle_id?: number;
}

/**
 * GET /reports/repeated-absences - students absent (unexcused) at least
 * `min_absences` times (default 2) in the period (default: current term so
 * far), with parent contacts. Scoped BE-side to the viewer's own students.
 */
export async function getRepeatedAbsencesReport(
  filters?: RepeatedAbsencesFilters,
): Promise<RepeatedAbsencesReport> {
  return apiFetch<RepeatedAbsencesReport>(
    `/reports/repeated-absences${buildQuery(filters)}`,
  );
}
