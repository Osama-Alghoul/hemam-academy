"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ClipboardList } from "lucide-react";
import {
  listStaffEvaluations,
  type StaffEvaluationResource,
} from "@/lib/api/resources/staff-evaluations";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult } from "@/lib/api/types";
import { Skeleton } from "@/components/ui/skeleton";

export interface StaffEvaluationsListProps {
  /** Bump to force a refetch after a new evaluation is saved. */
  refreshKey?: number;
  /** The first load, already fetched by the page (GET /dashboard/me). */
  initial?: Prefetched<PaginatedResult<StaffEvaluationResource>>;
}

export function StaffEvaluationsList({
  refreshKey = 0,
  initial,
}: StaffEvaluationsListProps) {
  const [evaluations, setEvaluations] = useState<StaffEvaluationResource[]>(
    initial?.ok ? initial.data.items : [],
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );
  // Last loaded refreshKey (see NextAssignmentsList for why it's by value).
  const loadedKey = useRef<number | null>(initial ? refreshKey : null);

  useEffect(() => {
    if (loadedKey.current === refreshKey) {
      return;
    }
    loadedKey.current = refreshKey;
    setLoading(true);
    setError(null);
    listStaffEvaluations({ per_page: 10 })
      .then((r) => setEvaluations(r.items))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل التقييمات.");
      })
      .finally(() => setLoading(false));
  }, [refreshKey]);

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

  if (evaluations.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
        <ClipboardList className="size-6" />
        لا يوجد تقييمات مسجّلة بعد.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {evaluations.map((evaluation) => (
        <div
          key={evaluation.id}
          className="rounded-lg border border-border p-3 text-sm"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">
              {evaluation.evaluated_user?.name ??
                `#${evaluation.evaluated_user_id}`}
            </p>
            <p className="text-xs text-muted-foreground">
              {evaluation.evaluation_date}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            جودة الأداء: {evaluation.quality_score ?? "-"} - الالتزام:{" "}
            {evaluation.commitment_score ?? "-"}
            {evaluation.average_score !== null
              ? ` - المتوسط: ${evaluation.average_score}`
              : ""}
          </p>
          {evaluation.notes ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {evaluation.notes}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
