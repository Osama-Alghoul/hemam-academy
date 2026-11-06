"use server";

import { apiFetch } from "../http";
import type { SubResponse } from "../envelope";

export interface AdminDashboardResource {
  students_summary: { total: number; active: number; inactive: number };
  parents_summary: { total: number };
  users_summary: {
    total: number;
    active: number;
    inactive: number;
    by_role: { role: string; count: number }[];
  };
  academic_terms_summary: {
    current_term: {
      id: number;
      name: string;
      code: string;
      start_date: string | null;
      end_date: string | null;
      total_sessions: number;
      status: string;
    } | null;
    total_terms: number;
  };
  educational_groups_summary: {
    total_groups: number;
    active_groups: number;
    total_students_in_groups: number;
  };
  quran_circles_summary: {
    total_circles: number;
    active_circles: number;
    total_students_in_circles: number;
  };
  quran_paths_distribution: { quran_path: string; count: number }[];
  recent_activity: {
    recent_students: {
      id: number;
      full_name: string;
      gender: string;
      quran_path: string;
      created_at: string;
    }[];
    recent_enrollments: {
      id: number;
      student_name: string;
      term_name: string;
      status: string;
      enrolled_at: string;
    }[];
  };
}

export async function getAdminDashboard(): Promise<AdminDashboardResource> {
  return apiFetch<AdminDashboardResource>("/dashboard/admin");
}

/**
 * GET /dashboard/me - the whole home page in one call. Every leaf is one
 * internal call to the endpoint the dashboard used to fetch by itself, kept
 * as {status, body} (unwrap with lib/api/envelope.ts). A section is null
 * when the account doesn't hold the role it belongs to.
 */
export interface MyDashboardResource {
  admin?: {
    dashboard: SubResponse;
    weekly_attendance: { date: string; summary: SubResponse }[];
    pending_bug_reports: SubResponse;
  };
  my_workshops?: SubResponse | null;
  announcements?: SubResponse | null;
  staff_evaluations?: SubResponse | null;
  educational_supervisor?: {
    overview: SubResponse;
    pending_preparations: SubResponse;
    incidents: SubResponse;
  } | null;
  quran_supervisor?: {
    overview: SubResponse;
    pending_preparations: SubResponse;
    next_assignments: SubResponse;
    supervisor_notes: SubResponse;
  } | null;
  quran_teacher?: {
    circle: SubResponse;
    preparation_status?: PreparationStatusResource | null;
    records?: SubResponse;
    next_assignments?: SubResponse;
    preparations?: SubResponse;
    terms?: SubResponse | null;
  } | null;
  group_guide?: {
    group: SubResponse;
    students?: SubResponse;
    preparation_status?: PreparationStatusResource | null;
  } | null;
  sports_officer?: { activities: SubResponse } | null;
  parent?: {
    children: SubResponse;
    quran_profiles: Record<string, SubResponse>;
    behavior: Record<string, SubResponse>;
    session_notes: Record<string, SubResponse>;
  } | null;
}

/** Whether the next meeting already has a تحضير, as computed by the BE. */
export interface PreparationStatusResource {
  needed: boolean;
  date: string;
  next_session_number: number;
  term_id: number;
}

export async function getMyDashboard(): Promise<MyDashboardResource> {
  return apiFetch<MyDashboardResource>("/dashboard/me");
}
