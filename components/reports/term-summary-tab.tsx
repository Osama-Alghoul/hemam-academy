"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import {
  getTermSummaryReport,
  type TermSummaryReport,
} from "@/lib/api/resources/reports";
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
import type { XlsSheet } from "@/lib/export-xls";
import { ExportReportButton } from "./export-report-button";
import { ReportStatCard } from "./report-stat-card";

function buildTermSummarySheets(report: TermSummaryReport): XlsSheet[] {
  return [
    {
      name: "ملخص الفصل",
      rows: [
        ["القسم", "المؤشر", "القيمة"],
        [report.tabs.educational.title, "عدد المجموعات", report.tabs.educational.groups_count],
        [report.tabs.educational.title, "ورش تم إعدادها", report.tabs.educational.workshops_prepared],
        [report.tabs.educational.title, "ورش معتمدة", report.tabs.educational.workshops_approved],
        [report.tabs.educational.title, "نسبة الحضور (%)", report.tabs.educational.overall_attendance_rate],
        [report.tabs.quranic.title, "عدد الحلقات", report.tabs.quranic.circles_count],
        [report.tabs.quranic.title, "الصفحات المحفوظة", report.tabs.quranic.total_pages_memorized],
        [report.tabs.quranic.title, "نسبة الحضور (%)", report.tabs.quranic.overall_attendance_rate],
        [report.tabs.sports.title, "عدد الأنشطة", report.tabs.sports.activities_count],
        [report.tabs.sports.title, "عدد التقييمات", report.tabs.sports.evaluations_count],
        [report.tabs.sports.title, "متوسط الأداء البدني", report.tabs.sports.average_physical_score],
        [report.tabs.behavior.title, "إجمالي الملاحظات", report.tabs.behavior.total_incidents],
        [report.tabs.behavior.title, "تم حلها", report.tabs.behavior.resolved_incidents],
        [report.tabs.behavior.title, "إيجابية", report.tabs.behavior.positive_notes],
        [report.tabs.behavior.title, "سلبية", report.tabs.behavior.negative_incidents],
        [report.tabs.students.title, "إجمالي الطلاب", report.tabs.students.total_students],
        [report.tabs.students.title, "طلاب نشطون", report.tabs.students.active_students],
        [report.tabs.students.title, "المسار العام", report.tabs.students.general_track_count],
        [report.tabs.students.title, "المسار الخاص", report.tabs.students.special_track_count],
        [report.tabs.staff.title, "إجمالي الكادر", report.tabs.staff.total_staff],
        [report.tabs.staff.title, "المشرفون", report.tabs.staff.supervisors_count],
        [report.tabs.staff.title, "معلمو القرآن", report.tabs.staff.quran_teachers_count],
        [report.tabs.staff.title, "موجهو المجموعات", report.tabs.staff.group_guides_count],
      ],
    },
  ];
}

export interface TermSummaryTabProps {
  canPickTerm: boolean;
  canExport: boolean;
}

export function TermSummaryTab({ canPickTerm, canExport }: TermSummaryTabProps) {
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [termId, setTermId] = useState("current");
  const [report, setReport] = useState<TermSummaryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (canPickTerm) {
      listTerms({ per_page: 50 })
        .then((r) => setTerms(r.items))
        .catch(() => setTerms([]));
    }
  }, [canPickTerm]);

  const fetchReport = useCallback(() => {
    setLoading(true);
    setError(null);
    getTermSummaryReport({
      academic_term_id: termId !== "current" ? Number(termId) : undefined,
    })
      .then(setReport)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل التقرير.");
      })
      .finally(() => setLoading(false));
  }, [termId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-5">
      {canPickTerm || canExport ? (
        <div className="flex flex-wrap items-center gap-2">
          {canPickTerm ? (
            <Select
              items={{
                current: "الفصل الحالي",
                ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
              }}
              value={termId}
              onValueChange={(v) => setTermId(v as string)}
            >
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current">الفصل الحالي</SelectItem>
                {terms.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          {canExport ? (
            <ExportReportButton
              fileName={`تقرير-فصلي-${report?.term.code ?? termId}`}
              disabled={loading || !!error || !report}
              sheets={report ? buildTermSummarySheets(report) : []}
            />
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive">
          {error}
        </p>
      ) : report ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-foreground">{report.term.name}</h3>
            {report.term.is_current ? (
              <Badge variant="default">
                <Star className="size-3.5 fill-current" />
                الفصل الحالي
              </Badge>
            ) : report.term.code ? (
              <Badge variant="outline">{report.term.code}</Badge>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.educational.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="عدد المجموعات"
                  value={String(report.tabs.educational.groups_count)}
                />
                <ReportStatCard
                  label="ورش تم إعدادها"
                  value={String(report.tabs.educational.workshops_prepared)}
                />
                <ReportStatCard
                  label="ورش معتمدة"
                  value={String(report.tabs.educational.workshops_approved)}
                />
                <ReportStatCard
                  label="نسبة الحضور"
                  value={`${report.tabs.educational.overall_attendance_rate}%`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.quranic.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="عدد الحلقات"
                  value={String(report.tabs.quranic.circles_count)}
                />
                <ReportStatCard
                  label="الصفحات المحفوظة"
                  value={String(report.tabs.quranic.total_pages_memorized)}
                />
                <ReportStatCard
                  label="نسبة الحضور"
                  value={`${report.tabs.quranic.overall_attendance_rate}%`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.sports.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="عدد الأنشطة"
                  value={String(report.tabs.sports.activities_count)}
                />
                <ReportStatCard
                  label="عدد التقييمات"
                  value={String(report.tabs.sports.evaluations_count)}
                />
                <ReportStatCard
                  label="متوسط الأداء البدني"
                  value={String(report.tabs.sports.average_physical_score)}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.behavior.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="إجمالي الملاحظات"
                  value={String(report.tabs.behavior.total_incidents)}
                />
                <ReportStatCard
                  label="تم حلها"
                  value={String(report.tabs.behavior.resolved_incidents)}
                />
                <ReportStatCard
                  label="إيجابية"
                  value={String(report.tabs.behavior.positive_notes)}
                />
                <ReportStatCard
                  label="سلبية"
                  value={String(report.tabs.behavior.negative_incidents)}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.students.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="إجمالي الطلاب"
                  value={String(report.tabs.students.total_students)}
                />
                <ReportStatCard
                  label="طلاب نشطون"
                  value={String(report.tabs.students.active_students)}
                />
                <ReportStatCard
                  label="المسار العام"
                  value={String(report.tabs.students.general_track_count)}
                />
                <ReportStatCard
                  label="المسار الخاص"
                  value={String(report.tabs.students.special_track_count)}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.staff.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="إجمالي الكادر"
                  value={String(report.tabs.staff.total_staff)}
                />
                <ReportStatCard
                  label="المشرفون"
                  value={String(report.tabs.staff.supervisors_count)}
                />
                <ReportStatCard
                  label="معلمو القرآن"
                  value={String(report.tabs.staff.quran_teachers_count)}
                />
                <ReportStatCard
                  label="موجهو المجموعات"
                  value={String(report.tabs.staff.group_guides_count)}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
