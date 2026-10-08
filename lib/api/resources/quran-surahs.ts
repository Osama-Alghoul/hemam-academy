"use server";

import { apiFetch, buildQuery } from "../http";

export interface QuranSurah {
  number: number;
  name_ar: string;
  name_en: string;
  total_verses: number;
  type: "meccan" | "medinan";
}

/** GET /quran/surahs - all 114 surahs, for the surah picker on memorization records/next assignments. No permission required. */
export async function listQuranSurahs(search?: string): Promise<QuranSurah[]> {
  return apiFetch<QuranSurah[]>(`/quran/surahs${buildQuery({ search })}`);
}
