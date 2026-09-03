"use server";

import { apiFetch, performAction } from "../http";
import type { ActionResponse } from "../types";

export interface QuranPathResource {
  id: number;
  key: string;
  name: string;
  weekly_target_pages: number | null;
  description: string | null;
  curriculum_notes: string | null;
  updated_at: string | null;
}

export interface StoreQuranPathRequest {
  key: string;
  name: string;
  weekly_target_pages?: number | null;
  description?: string | null;
  curriculum_notes?: string | null;
}

export interface UpdateQuranPathRequest {
  key?: string;
  name?: string;
  weekly_target_pages?: number | null;
  description?: string | null;
  curriculum_notes?: string | null;
}

export async function listQuranPaths(): Promise<QuranPathResource[]> {
  return apiFetch<QuranPathResource[]>("/quran-paths");
}

/** Accepts either the numeric id or the string key (e.g. "5_juz"). */
export async function getQuranPath(keyOrId: string | number): Promise<QuranPathResource> {
  return apiFetch<QuranPathResource>(`/quran-paths/${keyOrId}`);
}

export async function createQuranPath(
  input: StoreQuranPathRequest,
): Promise<ActionResponse<QuranPathResource>> {
  return performAction<QuranPathResource>("/quran-paths", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateQuranPath(
  keyOrId: string | number,
  input: UpdateQuranPathRequest,
): Promise<ActionResponse<QuranPathResource>> {
  return performAction<QuranPathResource>(`/quran-paths/${keyOrId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteQuranPath(keyOrId: string | number): Promise<ActionResponse> {
  return performAction(`/quran-paths/${keyOrId}`, { method: "DELETE" });
}
