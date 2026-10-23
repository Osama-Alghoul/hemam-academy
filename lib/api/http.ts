import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getApiBaseUrl } from "@/lib/auth";
import type { ActionResponse, ApiErrorBody, PaginatedResult } from "./types";

export class ApiError extends Error {
  status: number;
  body: ApiErrorBody;

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = body.status;
    this.body = body;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

interface RawPaginatedEnvelope<T> {
  success: boolean;
  message: string;
  data: T[];
  meta: {
    current_page: string | number;
    last_page: string | number;
    per_page: string | number;
    total: string | number;
    from: string | number;
    to: string | number;
  };
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  // A FormData body (file uploads, e.g. the memorization-record audio
  // recording) must NOT get an explicit Content-Type - fetch sets its own
  // multipart/form-data boundary automatically, and a hardcoded
  // "application/json" here would silently break the upload.
  const isFormData = init?.body instanceof FormData;

  return fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
}

/**
 * The BE returns 401 for a missing/expired/revoked Sanctum token (not for
 * "authenticated but lacks permission", which is 403). proxy.ts already
 * catches the no-cookie-at-all case at the edge; this catches the case
 * where the cookie is present but the backend no longer accepts it.
 */
async function redirectIfUnauthenticated(res: Response): Promise<void> {
  if (res.status !== 401) {
    return;
  }
  try {
    const cookieStore = await cookies();
    cookieStore.delete("auth_token");
    cookieStore.delete("user_data");
  } catch {
    // Cookie mutation is only allowed in a Server Action/Route Handler -
    // when this runs during a plain Server Component render instead, the
    // delete is skipped, but the redirect below still fires either way.
  }
  redirect("/login");
}

async function parseErrorBody(res: Response): Promise<ApiErrorBody> {
  let body: { message?: string; errors?: Record<string, string[]> } = {};
  try {
    body = await res.json();
  } catch {
    // response had no JSON body
  }
  const message = body.message ?? "حدث خطأ غير متوقع أثناء الاتصال بالخادم.";
  if (res.status === 422) {
    return { status: 422, message, errors: body.errors ?? {} };
  }
  return { status: res.status, message };
}

/** For GET requests that return a single resource. Throws ApiError on failure. */
export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await request(path, init);
  await redirectIfUnauthenticated(res);
  if (!res.ok) {
    throw new ApiError(await parseErrorBody(res));
  }
  const json: ApiEnvelope<T> = await res.json();
  return json.data;
}

/**
 * For the rare endpoint whose JSON envelope doesn't match either the
 * standard `{success,message,data}` shape or the paginated
 * `{data,meta,links}` shape (e.g. `BugReportController::index()`'s
 * `{success,message,pending_count,data,pagination}` - a different
 * pagination key/shape than `apiFetchPaginated` expects, plus an extra
 * sibling field). Returns the whole parsed body so the caller destructures
 * whatever it needs. Throws ApiError on failure, same as apiFetch.
 */
export async function apiFetchRaw<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await request(path, init);
  await redirectIfUnauthenticated(res);
  if (!res.ok) {
    throw new ApiError(await parseErrorBody(res));
  }
  return res.json() as Promise<T>;
}

/** For GET requests that return a paginated list. Throws ApiError on failure. */
export async function apiFetchPaginated<T>(
  path: string,
  init?: RequestInit,
): Promise<PaginatedResult<T>> {
  const res = await request(path, init);
  await redirectIfUnauthenticated(res);
  if (!res.ok) {
    throw new ApiError(await parseErrorBody(res));
  }
  const json: RawPaginatedEnvelope<T> = await res.json();
  return {
    items: json.data,
    meta: {
      currentPage: Number(json.meta.current_page),
      lastPage: Number(json.meta.last_page),
      perPage: Number(json.meta.per_page),
      total: Number(json.meta.total),
      from: Number(json.meta.from),
      to: Number(json.meta.to),
    },
    links: json.links,
  };
}

/**
 * For POST/PUT/DELETE/PATCH requests. Never throws - mirrors loginAction's
 * ActionResponse contract so forms can drive it via useTransition.
 */
export async function performAction<T = undefined>(
  path: string,
  init?: RequestInit,
): Promise<ActionResponse<T>> {
  let res: Response;
  try {
    res = await request(path, init);
  } catch (err) {
    // The Next server couldn't reach the BE (DNS, TLS, or the API host
    // dropping the connection, e.g. on an upload over its PHP limits) -
    // distinct from the browser failing to reach Next (see safeAction).
    console.error("API action error:", err);
    return {
      success: false,
      message:
        "تعذر الوصول إلى خادم الأكاديمية أو انقطع الاتصال به أثناء الإرسال. يرجى المحاولة مرة أخرى بعد قليل.",
    };
  }

  // Outside the try/catch above on purpose - redirect() throws a special
  // Next.js error that a catch block would otherwise swallow.
  await redirectIfUnauthenticated(res);

  const json: {
    message?: string;
    errors?: Record<string, string[]>;
    data?: T;
  } = await res.json().catch(() => ({}));

  if (!res.ok) {
    return {
      success: false,
      message: json.message ?? "حدث خطأ أثناء تنفيذ العملية.",
      errors: json.errors,
    };
  }

  return { success: true, message: json.message, data: json.data };
}

/** Builds a query string from a filters object, dropping empty/undefined values. */
export function buildQuery<T extends object>(params?: T): string {
  if (!params) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(
    params as Record<string, unknown>,
  )) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
