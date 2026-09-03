import { cookies } from "next/headers";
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

  return fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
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
  if (!res.ok) throw new ApiError(await parseErrorBody(res));
  const json: ApiEnvelope<T> = await res.json();
  return json.data;
}

/** For GET requests that return a paginated list. Throws ApiError on failure. */
export async function apiFetchPaginated<T>(
  path: string,
  init?: RequestInit,
): Promise<PaginatedResult<T>> {
  const res = await request(path, init);
  if (!res.ok) throw new ApiError(await parseErrorBody(res));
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
 * For POST/PUT/DELETE/PATCH requests. Never throws — mirrors loginAction's
 * ActionResponse contract so forms can drive it via useTransition.
 */
export async function performAction<T = undefined>(
  path: string,
  init?: RequestInit,
): Promise<ActionResponse<T>> {
  try {
    const res = await request(path, init);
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
  } catch (err) {
    console.error("API action error:", err);
    return {
      success: false,
      message: "حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
    };
  }
}

/** Builds a query string from a filters object, dropping empty/undefined values. */
export function buildQuery<T extends object>(params?: T): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(
    params as Record<string, unknown>,
  )) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
