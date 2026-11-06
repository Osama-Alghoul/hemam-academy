import type { PaginatedResult } from "./types";

/**
 * Pure (no next/headers) helpers for the API's JSON envelopes, so a Client
 * Component can unwrap data the server already fetched - e.g. the sections
 * of GET /dashboard/me - the same way lib/api/http.ts unwraps a live call.
 */

export interface RawPaginatedEnvelope<T> {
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

export function toPaginatedResult<T>(
  json: RawPaginatedEnvelope<T>,
): PaginatedResult<T> {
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

/** One internal call inside GET /dashboard/me: its status and its JSON body. */
export interface SubResponse {
  status: number;
  body: unknown;
}

/** Server-fetched data handed to a Client Component, or why it failed. */
export type Prefetched<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

const FALLBACK_ERROR = "حدث خطأ غير متوقع أثناء الاتصال بالخادم.";

function failed(sub: SubResponse): Prefetched<never> {
  const message = (sub.body as { message?: unknown } | null)?.message;
  return {
    ok: false,
    status: sub.status,
    error: typeof message === "string" && message ? message : FALLBACK_ERROR,
  };
}

/** A `{success,message,data}` sub-response, unwrapped to its `data`. */
export function prefetched<T>(
  sub: SubResponse | null | undefined,
): Prefetched<T> | undefined {
  if (!sub) {
    return undefined;
  }
  if (sub.status !== 200) {
    return failed(sub);
  }
  return { ok: true, data: (sub.body as { data: T }).data };
}

/** A paginated sub-response, unwrapped like apiFetchPaginated(). */
export function prefetchedPage<T>(
  sub: SubResponse | null | undefined,
): Prefetched<PaginatedResult<T>> | undefined {
  if (!sub) {
    return undefined;
  }
  if (sub.status !== 200) {
    return failed(sub);
  }
  return { ok: true, data: toPaginatedResult(sub.body as RawPaginatedEnvelope<T>) };
}

/** Just the rows of a paginated sub-response, for lists shown without pages. */
export function prefetchedItems<T>(
  sub: SubResponse | null | undefined,
): Prefetched<T[]> | undefined {
  const page = prefetchedPage<T>(sub);
  if (!page) {
    return undefined;
  }
  return page.ok ? { ok: true, data: page.data.items } : page;
}

/** The data, or undefined when the call failed or wasn't made. */
export function dataOf<T>(value: Prefetched<T> | undefined): T | undefined {
  return value?.ok ? value.data : undefined;
}
