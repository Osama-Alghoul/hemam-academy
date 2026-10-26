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

export type BehaviorType = "positive" | "negative";
export type BehaviorSeverity = "minor" | "moderate" | "severe";
export type BehaviorStatus = "pending" | "in_progress" | "resolved";

export interface BehaviorActionResource {
  id: number;
  behavior_incident_id: number;
  action_taken: string;
  action_date: string;
  notes: string | null;
  taken_by: number | null;
  taken_by_user?: UserResource | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface BehaviorIncidentResource {
  id: number;
  student_id: number;
  student?: StudentResource;
  academic_term_id: number;
  academic_term?: AcademicTermResource;
  title: string;
  description: string | null;
  type: BehaviorType;
  severity: BehaviorSeverity;
  status: BehaviorStatus;
  incident_date: string;
  reported_by: number | null;
  reported_by_user?: UserResource | null;
  actions?: BehaviorActionResource[];
  /** Whether the viewer may edit/delete it (AccessScope::ownsBehaviorIncident). Absent before that API change is deployed. */
  can_manage?: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface BehaviorIncidentFilters {
  student_id?: number;
  academic_term_id?: number;
  type?: BehaviorType;
  severity?: BehaviorSeverity;
  status?: BehaviorStatus;
  date?: string;
  per_page?: number;
  page?: number;
}

export interface StoreBehaviorIncidentRequest {
  student_id: number;
  academic_term_id: number;
  title: string;
  description?: string | null;
  type?: BehaviorType | null;
  severity?: BehaviorSeverity | null;
  status?: BehaviorStatus | null;
  incident_date: string;
}

export interface UpdateBehaviorIncidentRequest {
  title?: string;
  description?: string | null;
  type?: BehaviorType;
  severity?: BehaviorSeverity;
  status?: BehaviorStatus;
  incident_date?: string;
}

export interface StoreBehaviorActionRequest {
  action_taken: string;
  action_date?: string | null;
  notes?: string | null;
}

export async function listBehaviorIncidents(
  filters?: BehaviorIncidentFilters,
): Promise<PaginatedResult<BehaviorIncidentResource>> {
  return apiFetchPaginated<BehaviorIncidentResource>(
    `/behavior-incidents${buildQuery(filters)}`,
  );
}

export async function getBehaviorIncident(
  id: number,
): Promise<BehaviorIncidentResource> {
  return apiFetch<BehaviorIncidentResource>(`/behavior-incidents/${id}`);
}

export async function createBehaviorIncident(
  input: StoreBehaviorIncidentRequest,
): Promise<ActionResponse<BehaviorIncidentResource>> {
  return performAction<BehaviorIncidentResource>("/behavior-incidents", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateBehaviorIncident(
  id: number,
  input: UpdateBehaviorIncidentRequest,
): Promise<ActionResponse<BehaviorIncidentResource>> {
  return performAction<BehaviorIncidentResource>(`/behavior-incidents/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteBehaviorIncident(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/behavior-incidents/${id}`, { method: "DELETE" });
}

export async function addBehaviorAction(
  incidentId: number,
  input: StoreBehaviorActionRequest,
): Promise<ActionResponse<BehaviorActionResource>> {
  return performAction<BehaviorActionResource>(
    `/behavior-incidents/${incidentId}/actions`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export interface GroupBehaviorStudentSummary {
  student_id: number;
  student_name: string;
  total_incidents: number;
  positive_count: number;
  negative_count: number;
  incidents: BehaviorIncidentResource[];
}

export interface GroupBehaviorSummary {
  group_id: number;
  group_name: string;
  group_code: string | null;
  guide: { id: number; name: string } | null;
  total_incidents: number;
  students: GroupBehaviorStudentSummary[];
}

/** Groups overview for the behavior list - each group with its guide and students' behavior records. */
export async function getBehaviorGroupsSummary(filters?: {
  academic_term_id?: number;
}): Promise<GroupBehaviorSummary[]> {
  return apiFetch<GroupBehaviorSummary[]>(
    `/behavior-incidents/groups-summary${buildQuery(filters)}`,
  );
}
