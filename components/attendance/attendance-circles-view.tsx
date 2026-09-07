"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ChevronLeft, Users } from "lucide-react";
import {
  getAttendanceCirclesSummary,
  type CircleAttendanceSummary,
} from "@/lib/api/resources/attendance";
import { listTerms, type AcademicTermResource } from "@/lib/api/resources/terms";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AttendanceMatrixView } from "./attendance-matrix";

export function AttendanceCirclesView() {
  const [circles, setCircles] = useState<CircleAttendanceSummary[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [termFilter, setTermFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCircle, setSelectedCircle] =
    useState<CircleAttendanceSummary | null>(null);

  useEffect(() => {
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
  }, []);

  const fetchCircles = useCallback(() => {
    setLoading(true);
    setError(null);
    getAttendanceCirclesSummary({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
    })
      .then(setCircles)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل ملخص الحلقات.");
      })
      .finally(() => setLoading(false));
  }, [termFilter]);

  useEffect(() => {
    fetchCircles();
  }, [fetchCircles]);

  if (selectedCircle) {
    return (
      <AttendanceMatrixView
        title={selectedCircle.circle_name}
        subtitle={
          selectedCircle.teacher ? `المعلم: ${selectedCircle.teacher.name}` : undefined
        }
        quranCircleId={selectedCircle.quran_circle_id}
        academicTermId={termFilter !== "all" ? Number(termFilter) : undefined}
        onBack={() => setSelectedCircle(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Select
          items={{
            all: "كل الفصول",
            ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
          }}
          value={termFilter}
          onValueChange={(v) => setTermFilter(v as string)}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="كل الفصول" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الفصول</SelectItem>
            {terms.map((t) => (
              <SelectItem key={t.id} value={String(t.id)}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
          <AlertCircle className="size-6 text-destructive" />
          {error}
        </div>
      ) : circles.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">لا يوجد حلقات بعد.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {circles.map((circle) => (
            <button
              key={circle.quran_circle_id}
              type="button"
              onClick={() => setSelectedCircle(circle)}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-right shadow-sm transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-base font-bold text-foreground">
                  {circle.circle_name}
                </h4>
                <Badge variant={circle.circle_attendance_rate >= 75 ? "default" : "outline"}>
                  {circle.circle_attendance_rate}%
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                المعلم: {circle.teacher?.name ?? "غير محدد"}
              </p>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="size-4" />
                  {circle.students_count} طالب
                </span>
                <span className="flex items-center gap-1 text-primary">
                  عرض التفاصيل
                  <ChevronLeft className="size-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
