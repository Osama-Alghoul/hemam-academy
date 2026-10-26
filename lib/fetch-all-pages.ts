import type { PaginatedResult } from "@/lib/api/types";

/**
 * Every item of a paginated list endpoint, page by page (for exports, which
 * need the whole filtered set rather than the page on screen).
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number, perPage: number) => Promise<PaginatedResult<T>>,
  perPage = 100,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await fetchPage(page, perPage);
    items.push(...result.items);
    if (result.items.length === 0 || page >= result.meta.lastPage) {
      return items;
    }
  }
}
