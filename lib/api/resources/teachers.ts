"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetch } from "../http";
import type { StudentResource } from "./students";

export interface TeacherQuranCircleProfile {
  id: number;
  name: string;
  quran_path: string | null;
  max_capacity: number;
  students_count: number;
  academic_term: string | null;
  students: StudentResource[];
}

export interface TeacherEducationalGroupProfile {
  id: number;
  name: string;
  gender: string;
  max_capacity: number;
  students_count: number;
  academic_term: string | null;
  students: StudentResource[];
}

export interface TeacherProfile {
  teacher: UserResource;
  quran_circle: TeacherQuranCircleProfile | null;
  educational_group: TeacherEducationalGroupProfile | null;
}

/** GET /teachers/{id} - needs users.view, same as the /teachers list. */
export async function getTeacherProfile(id: number): Promise<TeacherProfile> {
  return apiFetch<TeacherProfile>(`/teachers/${id}`);
}
