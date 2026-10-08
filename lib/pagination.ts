import type { PaginationMeta } from "./api/types";

/**
 * After deleting the last item(s) on a page beyond page 1, the requested
 * page number outlives the result set - the list would otherwise render an
 * empty table instead of stepping back to the new last page. Returns the
 * page to step back to, or null when the current page is still valid (or
 * there's nothing at all, which is a legitimate empty state).
 */
export function pastLastPage(
  meta: PaginationMeta,
  page: number,
): number | null {
  return meta.total > 0 && page > meta.lastPage ? meta.lastPage : null;
}
