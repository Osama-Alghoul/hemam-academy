import {
  getExportUrl,
  type ExportParams,
  type ExportTarget,
} from "@/lib/api/resources/exports";
import type { ActionResponse } from "@/lib/api/types";
import { safeAction } from "@/lib/safe-action";

/*
 * Excel files are built by the BE (GET /exports/...) and downloaded by the
 * browser straight from it through a signed URL, not through a Server
 * Action: Vercel rejects function responses over 4.5MB.
 */

// The BE names the file (Arabic, so it's in the RFC 5987 filename* form).
function fileNameFrom(header: string | null): string | null {
  const encoded = header?.match(/filename\*=(?:UTF-8|utf-8)''([^;]+)/)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // fall through to the plain form
    }
  }
  return header?.match(/filename="?([^";]+)"?/)?.[1] ?? null;
}

/** Client-only - fetches an export from the BE and saves it. */
export async function downloadExport(
  target: ExportTarget,
  options: { id?: number; params?: ExportParams; fallbackName: string },
): Promise<ActionResponse> {
  const signed = await safeAction(() =>
    getExportUrl(target, { id: options.id, params: options.params }),
  );
  if (!signed.success || !signed.data) {
    return { success: false, message: signed.message };
  }

  let res: Response;
  try {
    res = await fetch(signed.data.url, {
      headers: { Accept: "application/json" },
    });
  } catch {
    return {
      success: false,
      message:
        "انقطع الاتصال بخادم الأكاديمية أثناء تنزيل الملف. تأكد من اتصالك بالإنترنت ثم حاول مرة أخرى.",
    };
  }
  if (!res.ok) {
    const json: { message?: string } = await res.json().catch(() => ({}));
    return {
      success: false,
      message: json.message ?? "تعذر إنشاء ملف Excel.",
    };
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    fileNameFrom(res.headers.get("Content-Disposition")) ??
    `${options.fallbackName}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { success: true };
}
