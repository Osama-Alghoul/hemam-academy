"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CalendarClock } from "lucide-react";
import {
  listNextAssignments,
  type NextAssignmentFilters,
  type NextAssignmentResource,
} from "@/lib/api/resources/next-assignments";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult } from "@/lib/api/types";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export interface NextAssignmentsListProps {
  filters?: NextAssignmentFilters;
  /** Bump to force a refetch after a new assignment is saved. */
  refreshKey?: number;
  /** The first load, already fetched by the page (GET /dashboard/me). */
  initial?: Prefetched<PaginatedResult<NextAssignmentResource>>;
}

export function NextAssignmentsList({
  filters,
  refreshKey,
  initial,
}: NextAssignmentsListProps) {
  const [assignments, setAssignments] = useState<NextAssignmentResource[]>(
    initial?.ok ? initial.data.items : [],
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );

  // The query this list last loaded, seeded with the prefetched one so the
  // first effect run doesn't refetch it. Compared by value, so Strict Mode's
  // second run is a no-op too.
  const queryKey = JSON.stringify([refreshKey, filters]);
  const loadedKey = useRef(initial ? queryKey : null);

  useEffect(() => {
    if (loadedKey.current === queryKey) {
      return;
    }
    loadedKey.current = queryKey;
    setLoading(true);
    setError(null);
    listNextAssignments({ status: "pending", per_page: 10, ...filters })
      .then((r) => setAssignments(r.items))
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الورد القادم.",
        );
      })
      .finally(() => setLoading(false));
  }, [queryKey]);

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="flex items-center gap-2 text-sm text-destructive">
        <AlertCircle className="size-4" />
        {error}
      </p>
    );
  }

  if (assignments.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
        <CalendarClock className="size-6" />
        لا يوجد ورد قادم مُحدَّد حاليًا.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {assignments.map((assignment) => (
        <div
          key={assignment.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"
        >
          <div>
            <p className="font-semibold text-foreground">
              {assignment.student_name ?? `#${assignment.student_id}`}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {assignment.assignment_type_label}
              {assignment.surah_name ? ` - ${assignment.surah_name}` : ""}
              {assignment.pages_count ? ` - ${assignment.pages_count} وجه` : ""}
            </p>
          </div>
          <Badge variant="outline">{assignment.due_date ?? "-"}</Badge>
        </div>
      ))}
    </div>
  );
}
