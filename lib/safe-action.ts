import { unstable_rethrow } from "next/navigation";
import type { ActionResponse } from "@/lib/api/types";

// Kept in sync with the BE's preparation attachment rule (16MB per file).
// تحضير files go straight from the browser to the BE (lib/direct-upload.ts),
// one request per file, so there's no total cap. Anything else still sent
// through a Server Action is capped by Vercel at 4.5MB per request.
export const MAX_UPLOAD_FILE_BYTES = 16 * 1024 * 1024;
const MAX_ACTION_BODY_LABEL = "4.5 ميجابايت";

/**
 * Returns an Arabic error message when a file is over the BE's limit, or
 * null when they're all fine.
 */
export function uploadSizeError(files: File[]): string | null {
  const tooLarge = files.filter((f) => f.size > MAX_UPLOAD_FILE_BYTES);
  if (tooLarge.length === 0) {
    return null;
  }
  return `يجب ألا يتجاوز حجم كل ملف 16 ميجابايت: ${tooLarge
    .map((f) => f.name)
    .join("، ")}`;
}

/**
 * Maps a thrown Server Action error to a message that says which hop
 * failed, so "the file is too big", "your internet dropped" and "the
 * server broke" don't all read as the same connection error.
 */
function messageForActionError(message: string): string {
  // Next's own bodySizeLimit, or Vercel's 4.5MB limit when it answers
  // with text/plain (FUNCTION_PAYLOAD_TOO_LARGE).
  if (/body exceeded|too large|payload_too_large|413/i.test(message)) {
    return `حجم الملفات المرفوعة كبير جدًا (الحد الأقصى ${MAX_ACTION_BODY_LABEL} للطلب الواحد). يرجى تقليل حجمها أو رفعها على دفعات.`;
  }
  if (/timeout|timed out|504/i.test(message)) {
    return "استغرق الخادم وقتًا طويلًا في الرد. يرجى المحاولة مرة أخرى.";
  }
  // Browser-level network failure (Chrome / Firefox / Safari wording):
  // the request never got an answer at all.
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return "تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.";
  }
  // A non-Next response (e.g. a hosting error page) instead of the action's
  // result. On Vercel this is most often an oversized upload.
  if (/unexpected response/i.test(message)) {
    return `رفض الخادم الطلب قبل معالجته، وغالبًا يكون السبب حجم الملفات (الحد الأقصى ${MAX_ACTION_BODY_LABEL}). يرجى تقليل حجمها والمحاولة مرة أخرى.`;
  }
  return "حدث خطأ غير متوقع في خادم الموقع أثناء تنفيذ العملية. يرجى المحاولة مرة أخرى.";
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
    const message = err instanceof Error ? err.message : String(err ?? "");
    return { success: false, message: messageForActionError(message) };
  }
}
