"use server";

import { getApiBaseUrl } from "@/lib/auth";
import { performAction } from "../http";
import type { ActionResponse } from "../types";

/**
 * What a signed upload URL is for. sports_preparation takes the activity id
 * and presenter_preparation the workshop id; the other preparation targets
 * take the preparation's own id. curriculum_document takes no id (it creates
 * a new document).
 */
export type UploadTarget =
  | "workshop_preparation"
  | "quran_preparation"
  | "sports_preparation"
  | "presenter_preparation"
  | "curriculum_document";

/**
 * POST /upload-urls - a 15-minute signed URL the browser posts files to
 * directly (Vercel caps requests through Next at 4.5MB). Permissions are
 * checked by the BE when the file arrives, not here.
 */
export async function getUploadUrl(
  target: UploadTarget,
  id?: number,
): Promise<ActionResponse<{ url: string; expires_at: string }>> {
  const result = await performAction<{ url: string; expires_at: string }>(
    "/upload-urls",
    { method: "POST", body: JSON.stringify({ target, id }) },
  );
  if (!result.success || !result.data) {
    return result;
  }
  // The signature covers only the path + query, so put it on the same
  // origin we already call; the BE's own idea of its scheme/host behind
  // the proxy may differ (e.g. http on an https page would be blocked).
  const signed = new URL(result.data.url);
  const origin = new URL(getApiBaseUrl()).origin;
  return {
    ...result,
    data: { ...result.data, url: `${origin}${signed.pathname}${signed.search}` },
  };
}
