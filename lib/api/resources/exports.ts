"use server";

import { getApiBaseUrl } from "@/lib/auth";
import { performAction } from "../http";
import type { ActionResponse } from "../types";

/**
 * What an Excel export is of. The single-preparation targets take the
 * preparation's id, sports_preparation the activity's; the list targets
 * take the list's filters as `params`, and students its export options too.
 */
export type ExportTarget =
  | "students"
  | "workshop_preparations"
  | "workshop_preparation"
  | "quran_preparations"
  | "quran_preparation"
  | "sports_preparation";

export type ExportParams = Record<string, string | number | boolean | undefined>;

/**
 * POST /export-urls - a 5-minute signed URL the browser downloads the
 * .xlsx from directly (Vercel caps responses through Next at 4.5MB, and the
 * token cookie is httpOnly). Permissions and scope are checked by the BE on
 * the download itself, not here.
 */
export async function getExportUrl(
  target: ExportTarget,
  options: { id?: number; params?: ExportParams } = {},
): Promise<ActionResponse<{ url: string; expires_at: string }>> {
  const result = await performAction<{ url: string; expires_at: string }>(
    "/export-urls",
    {
      method: "POST",
      body: JSON.stringify({ target, id: options.id, params: options.params }),
    },
  );
  if (!result.success || !result.data) {
    return result;
  }
  // Same origin fix as getUploadUrl(): the signature covers only the path
  // + query, and the BE's own idea of its scheme/host behind the proxy may
  // differ from the origin we call.
  const signed = new URL(result.data.url);
  const origin = new URL(getApiBaseUrl()).origin;
  return {
    ...result,
    data: { ...result.data, url: `${origin}${signed.pathname}${signed.search}` },
  };
}
