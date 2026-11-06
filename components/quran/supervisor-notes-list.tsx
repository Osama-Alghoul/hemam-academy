"use client";

import { useEffect, useState } from "react";
import { AlertCircle, MessageSquareText } from "lucide-react";
import {
  listMemorizationRecords,
  type MemorizationRecordResource,
} from "@/lib/api/resources/memorization-records";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult } from "@/lib/api/types";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Recent تسميع records where the teacher left a note specifically flagged
 * for the Qur'anic supervisor's attention (distinct from the general
 * `notes` field) - GET /memorization-records?has_supervisor_note=true.
 */
export function SupervisorNotesList({
  initial,
}: {
  /** Already fetched by the page (GET /dashboard/me); skips the fetch. */
  initial?: Prefetched<PaginatedResult<MemorizationRecordResource>>;
} = {}) {
  const [records, setRecords] = useState<MemorizationRecordResource[]>(
    initial?.ok ? initial.data.items : [],
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );

  useEffect(() => {
    if (initial) {
      return;
    }
    setLoading(true);
    setError(null);
    listMemorizationRecords({ has_supervisor_note: true, per_page: 10 })
      .then((r) => setRecords(r.items))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل الملاحظات.");
      })
      .finally(() => setLoading(false));
  }, [initial]);

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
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

  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
        <MessageSquareText className="size-6" />
        لا يوجد ملاحظات موجّهة من المربين حاليًا.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {records.map((record) => (
        <div
          key={record.id}
          className="rounded-lg border border-border p-3 text-sm"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">
              {record.student?.full_name ?? `#${record.student_id}`}
            </p>
            <p className="text-xs text-muted-foreground">{record.date}</p>
          </div>
          <p className="mt-1 text-xs text-foreground">
            {record.supervisor_note}
          </p>
          {record.teacher?.name ? (
            <p className="mt-1 text-[0.7rem] text-muted-foreground">
              بواسطة المربي - {record.teacher.name}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
