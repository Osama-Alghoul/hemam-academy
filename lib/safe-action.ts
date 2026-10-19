import { unstable_rethrow } from "next/navigation";
import type { ActionResponse } from "@/lib/api/types";

// Kept in sync with the BE's preparation attachment rules (16MB per file)
// and `serverActions.bodySizeLimit` in next.config.mjs (whole request).
export const MAX_UPLOAD_FILE_BYTES = 16 * 1024 * 1024;
export const MAX_UPLOAD_TOTAL_BYTES = 45 * 1024 * 1024;

/**
 * Returns an Arabic error message when the files can't be sent in one
 * request, or null when they're fine.
 */
export function uploadSizeError(files: File[]): string | null {
  const tooLarge = files.filter((f) => f.size > MAX_UPLOAD_FILE_BYTES);
  if (tooLarge.length > 0) {
    return `يجب ألا يتجاوز حجم كل ملف 16 ميجابايت: ${tooLarge
      .map((f) => f.name)
      .join("، ")}`;
  }
  const total = files.reduce((sum, f) => sum + f.size, 0);
  if (total > MAX_UPLOAD_TOTAL_BYTES) {
    return "مجموع حجم الملفات يتجاوز 45 ميجابايت. ارفعها على دفعات.";
  }
  return null;
}

/**
 * Calls a Server Action from a Client Component and turns a thrown error
 * (request body over the size limit, dropped connection, server crash) into
 * a failed ActionResponse, so the form shows a toast instead of the app's
 * error page. Next's own redirect/notFound errors are rethrown untouched.
 */
export async function safeAction<T>(
  action: () => Promise<ActionResponse<T>>,
): Promise<ActionResponse<T>> {
  try {
    return await action();
  } catch (err) {
    unstable_rethrow(err);
    console.error("Server action failed:", err);
    const message = err instanceof Error ? err.message : "";
    return {
      success: false,
      message: /body exceeded|too large|413/i.test(message)
        ? "حجم الملفات المرفوعة كبير جدًا. يرجى تقليل حجمها أو رفعها على دفعات."
        : "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
    };
  }
}
