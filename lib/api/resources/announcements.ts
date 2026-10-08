"use server";

import type { UserResource } from "@/lib/auth";
import { apiFetchPaginated, buildQuery, performAction } from "../http";
import type { ActionResponse, PaginatedResult } from "../types";

export interface AnnouncementResource {
  id: number;
  title: string;
  // Rich HTML from the posting teacher's editor - render through the
  // SafeHtml component (sanitizes before dangerouslySetInnerHTML), never
  // render this raw.
  description: string;
  image_url: string | null;
  image_name: string | null;
  expires_at: string | null;
  is_expired: boolean;
  created_by: number | null;
  created_by_user?: UserResource | null;
  created_at: string | null;
}

export interface AnnouncementFilters {
  // announcements.manage only - ignored (server always scopes to
  // non-expired) for everyone else.
  status?: "active" | "expired";
  per_page?: number;
  page?: number;
}

export interface StoreAnnouncementRequest {
  title: string;
  description: string;
  // ISO datetime string; omit/null for "never expires".
  expires_at?: string | null;
}

export async function listAnnouncements(
  filters?: AnnouncementFilters,
): Promise<PaginatedResult<AnnouncementResource>> {
  return apiFetchPaginated<AnnouncementResource>(
    `/announcements${buildQuery(filters)}`,
  );
}

/** POST /announcements - needs announcements.create. Multipart only when an image is attached. */
export async function createAnnouncement(
  input: StoreAnnouncementRequest,
  image?: File | null,
): Promise<ActionResponse<AnnouncementResource>> {
  if (!image) {
    return performAction<AnnouncementResource>("/announcements", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) {
      continue;
    }
    formData.append(key, String(value));
  }
  formData.append("image", image);

  return performAction<AnnouncementResource>("/announcements", {
    method: "POST",
    body: formData,
  });
}

/**
 * PUT /announcements/{id} - needs announcements.manage. The only supported
 * update is expires_at: pass null to "republish" (clear the expiry, visible
 * again indefinitely) or a new future date to re-schedule it.
 */
export async function updateAnnouncementExpiry(
  id: number,
  expiresAt: string | null,
): Promise<ActionResponse<AnnouncementResource>> {
  return performAction<AnnouncementResource>(`/announcements/${id}`, {
    method: "PUT",
    body: JSON.stringify({ expires_at: expiresAt }),
  });
}

/** DELETE /announcements/{id} - needs announcements.manage. */
export async function deleteAnnouncement(id: number): Promise<ActionResponse> {
  return performAction(`/announcements/${id}`, { method: "DELETE" });
}
