"use server";

import type { UserResource } from "@/lib/auth";
import { performAction } from "../http";
import type { ActionResponse } from "../types";

export interface PreparationAttachmentResource {
  id: number;
  file_url: string | null;
  file_name: string;
  file_size: number | null;
  file_type: string | null;
  uploaded_by: number | null;
  uploaded_by_user?: UserResource | null;
  created_at: string | null;
}

/**
 * DELETE /preparation-attachments/{id} - shared across workshop/quran/sports
 * preparation attachments (the BE resolves which `.delete` permission to
 * require from the attachment's own attachable_type), so one function here
 * covers all three callers.
 */
export async function deletePreparationAttachment(
  id: number,
): Promise<ActionResponse> {
  return performAction(`/preparation-attachments/${id}`, {
    method: "DELETE",
  });
}
