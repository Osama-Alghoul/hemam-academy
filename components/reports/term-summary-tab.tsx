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
import { n } from "@/lib/report-utils";
import type { ReportDomain } from "@/lib/roles";
import { ExportReportButton } from "./export-report-button";
import { ReportStatCard } from "./report-stat-card";

function buildTermSummarySheets(report: TermSummaryReport): XlsSheet[] {
  return [
    {
      name: "ملخص الفصل",
      rows: [
        ["القسم", "المؤشر", "القيمة"],
        [report.tabs.educational.title, "عدد المجموعات", n(report.tabs.educational.groups_count)],
        [report.tabs.educational.title, "ورش تم إعدادها", n(report.tabs.educational.workshops_prepared)],
        [report.tabs.educational.title, "ورش معتمدة", n(report.tabs.educational.workshops_approved)],
        [report.tabs.educational.title, "نسبة الحضور (%)", n(report.tabs.educational.overall_attendance_rate)],
        [report.tabs.quranic.title, "عدد الحلقات", n(report.tabs.quranic.circles_count)],
        [report.tabs.quranic.title, "الصفحات المحفوظة", n(report.tabs.quranic.total_pages_memorized)],
        [report.tabs.quranic.title, "نسبة الحضور (%)", n(report.tabs.quranic.overall_attendance_rate)],
        [report.tabs.sports.title, "عدد الأنشطة", n(report.tabs.sports.activities_count)],
        [report.tabs.sports.title, "عدد التقييمات", n(report.tabs.sports.evaluations_count)],
        [report.tabs.sports.title, "متوسط الأداء البدني", n(report.tabs.sports.average_physical_score)],
        [report.tabs.behavior.title, "إجمالي الملاحظات", n(report.tabs.behavior.total_incidents)],
        [report.tabs.behavior.title, "تم حلها", n(report.tabs.behavior.resolved_incidents)],
        [report.tabs.behavior.title, "إيجابية", n(report.tabs.behavior.positive_notes)],
        [report.tabs.behavior.title, "سلبية", n(report.tabs.behavior.negative_incidents)],
        [report.tabs.students.title, "إجمالي الطلاب", n(report.tabs.students.total_students)],
        [report.tabs.students.title, "طلاب نشطون", n(report.tabs.students.active_students)],
        [report.tabs.students.title, "المسار العام", n(report.tabs.students.general_track_count)],
        [report.tabs.students.title, "المسار الخاص", n(report.tabs.students.special_track_count)],
        [report.tabs.staff.title, "إجمالي الكادر", n(report.tabs.staff.total_staff)],
        [report.tabs.staff.title, "المشرفون", n(report.tabs.staff.supervisors_count)],
        [report.tabs.staff.title, "معلمو القرآن", n(report.tabs.staff.quran_teachers_count)],
        [report.tabs.staff.title, "موجهو المجموعات", n(report.tabs.staff.group_guides_count)],
      ],
    },
  ];
}

export interface TermSummaryTabProps {
  canPickTerm: boolean;
  canExport: boolean;
  // Domains the viewer has a scope in, and whether that scope is their own
  // group/circle/activities only (lib/roles.ts reportScope). The BE zeroes
  // the academy-wide staff headcounts for a scoped viewer.
  domains: ReportDomain[];
  restricted: boolean;
}

export function TermSummaryTab({
  canPickTerm,
  canExport,
  domains,
  restricted,
}: TermSummaryTabProps) {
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
            {domains.includes("educational") ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="mb-3 font-semibold text-foreground">
                  {report.tabs.educational.title}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <ReportStatCard
                    label="عدد المجموعات"
                    value={String(n(report.tabs.educational.groups_count))}
                  />
                  <ReportStatCard
                    label="ورش تم إعدادها"
                    value={String(n(report.tabs.educational.workshops_prepared))}
                  />
                  <ReportStatCard
                    label="ورش معتمدة"
                    value={String(n(report.tabs.educational.workshops_approved))}
                  />
                  <ReportStatCard
                    label="نسبة الحضور"
                    value={`${n(report.tabs.educational.overall_attendance_rate)}%`}
                  />
                </div>
              </div>
            ) : null}

            {domains.includes("quran") ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="mb-3 font-semibold text-foreground">
                  {report.tabs.quranic.title}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <ReportStatCard
                    label="عدد الحلقات"
                    value={String(n(report.tabs.quranic.circles_count))}
                  />
                  <ReportStatCard
                    label="الصفحات المحفوظة"
                    value={String(n(report.tabs.quranic.total_pages_memorized))}
                  />
                  <ReportStatCard
                    label="نسبة الحضور"
                    value={`${n(report.tabs.quranic.overall_attendance_rate)}%`}
                  />
                </div>
              </div>
            ) : null}

            {domains.includes("sports") ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="mb-3 font-semibold text-foreground">
                  {report.tabs.sports.title}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <ReportStatCard
                    label="عدد الأنشطة"
                    value={String(n(report.tabs.sports.activities_count))}
                  />
                  <ReportStatCard
                    label="عدد التقييمات"
                    value={String(n(report.tabs.sports.evaluations_count))}
                  />
                  <ReportStatCard
                    label="متوسط الأداء البدني"
                    value={String(n(report.tabs.sports.average_physical_score))}
                  />
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="mb-3 font-semibold text-foreground">
                {report.tabs.behavior.title}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <ReportStatCard
                  label="إجمالي الملاحظات"
                  value={String(n(report.tabs.behavior.total_incidents))}
                />
                <ReportStatCard
                  label="تم حلها"
                  value={String(n(report.tabs.behavior.resolved_incidents))}
                />
                <ReportStatCard
                  label="إيجابية"
                  value={String(n(report.tabs.behavior.positive_notes))}
                />
                <ReportStatCard
                  label="سلبية"
                  value={String(n(report.tabs.behavior.negative_incidents))}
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
                  value={String(n(report.tabs.students.total_students))}
                />
                <ReportStatCard
                  label="طلاب نشطون"
                  value={String(n(report.tabs.students.active_students))}
                />
                <ReportStatCard
                  label="المسار العام"
                  value={String(n(report.tabs.students.general_track_count))}
                />
                <ReportStatCard
                  label="المسار الخاص"
                  value={String(n(report.tabs.students.special_track_count))}
                />
              </div>
            </div>

            {!restricted ? (
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="mb-3 font-semibold text-foreground">
                  {report.tabs.staff.title}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <ReportStatCard
                    label="إجمالي الكادر"
                    value={String(n(report.tabs.staff.total_staff))}
                  />
                  <ReportStatCard
                    label="المشرفون"
                    value={String(n(report.tabs.staff.supervisors_count))}
                  />
                  <ReportStatCard
                    label="معلمو القرآن"
                    value={String(n(report.tabs.staff.quran_teachers_count))}
                  />
                  <ReportStatCard
                    label="موجهو المجموعات"
                    value={String(n(report.tabs.staff.group_guides_count))}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
