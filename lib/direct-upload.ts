import type {
  CurriculumDocumentResource,
  StoreCurriculumDocumentRequest,
} from "@/lib/api/resources/curriculum-documents";
import { getUploadUrl, type UploadTarget } from "@/lib/api/resources/uploads";
import type { ActionResponse } from "@/lib/api/types";
import { safeAction } from "@/lib/safe-action";

/*
 * Files go straight from the browser to the BE through a signed URL
 * (POST /upload-urls), instead of through a Server Action: the FE runs on
 * Vercel, which rejects any request body over 4.5MB before Next sees it.
 */

/** Posts one multipart body to a signed URL and maps the outcome to an ActionResponse. */
async function postToSignedUrl<T>(
  url: string,
  body: FormData,
  fileName: string,
): Promise<ActionResponse<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      body,
      headers: { Accept: "application/json" },
    });
  } catch {
    return {
      success: false,
      message: `انقطع الاتصال بخادم الأكاديمية أثناء رفع "${fileName}". تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.`,
    };
  }

  const json: { message?: string; errors?: Record<string, string[]>; data?: T } =
    await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 413) {
      return {
        success: false,
        message: `رفض خادم الأكاديمية الملف "${fileName}" لأن حجمه أكبر مما يقبله.`,
      };
    }
    const fieldError = Object.values(json.errors ?? {})[0]?.[0];
    return {
      success: false,
      errors: json.errors,
      message: `تعذر رفع "${fileName}": ${fieldError ?? json.message ?? "حدث خطأ أثناء رفع الملف."}`,
    };
  }
  return { success: true, message: json.message, data: json.data };
}

/**
 * Uploads preparation attachments. One request per file, so each stays
 * within the BE's 16MB-per-file rule and one bad file doesn't sink the
 * others. On failure, `data` still holds the preparation as of the last
 * file that did upload (if any), so the caller can show what got saved.
 */
export async function uploadPreparationFiles<T>(
  target: Exclude<UploadTarget, "curriculum_document">,
  id: number,
  files: File[],
): Promise<ActionResponse<T>> {
  const signed = await safeAction(() => getUploadUrl(target, id));
  if (!signed.success || !signed.data) {
    return { success: false, message: signed.message };
  }

  let data: T | undefined;
  for (const [index, file] of files.entries()) {
    const body = new FormData();
    body.append("attachments[]", file);

    const result = await postToSignedUrl<T>(signed.data.url, body, file.name);
    if (!result.success) {
      return {
        success: false,
        data,
        message:
          index > 0
            ? `${result.message} (تم رفع ${index} من ${files.length} ملفات قبل الخطأ)`
            : result.message,
      };
    }
    data = result.data;
  }

  return { success: true, data };
}

/** Creates a curriculum repository document: its fields and file in one request (up to 20MB). */
export async function uploadCurriculumDocument(
  input: StoreCurriculumDocumentRequest,
  file: File,
): Promise<ActionResponse<CurriculumDocumentResource>> {
  const signed = await safeAction(() => getUploadUrl("curriculum_document"));
  if (!signed.success || !signed.data) {
    return { success: false, message: signed.message };
  }

  const body = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        body.append(`${key}[]`, String(item));
      }
    } else {
      body.append(key, String(value));
    }
  }
  body.append("file", file);

  return postToSignedUrl<CurriculumDocumentResource>(signed.data.url, body, file.name);
}
