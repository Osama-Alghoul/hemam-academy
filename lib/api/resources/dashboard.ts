"use server";

import { apiFetch } from "../http";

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
