"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getFinancialReport,
  type FinancialReport,
} from "@/lib/api/resources/reports";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { XlsSheet } from "@/lib/export-xls";
import { n } from "@/lib/report-utils";
import { ExportReportButton } from "./export-report-button";
import { ReportStatCard } from "./report-stat-card";

function buildFinancialSheets(report: FinancialReport): XlsSheet[] {
  return [
    {
      name: "التقرير المالي",
      rows: [
        [
          "الطالب",
          "المسار القرآني",
          "المرحلة",
          "الاشتراك",
          "المدفوع",
          "اسم الخصم",
          "قيمة الخصم",
          "المتبقي",
          "الحالة",
        ],
        ...report.students.map((s) => [
          s.student_name,
          s.quran_path,
          s.educational_stage,
          n(s.subscription_fee),
          n(s.amount_paid),
          s.discount_name ?? "-",
          n(s.discount_value),
          n(s.outstanding),
          s.is_paid ? "مدفوع" : "غير مدفوع",
        ]),
      ],
    },
  ];
}

export interface FinancialReportTabProps {
  canExport: boolean;
}

export function FinancialReportTab({ canExport }: FinancialReportTabProps) {
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(() => {
    setLoading(true);
    setError(null);
    getFinancialReport()
      .then(setReport)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل التقرير المالي.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-5">
      {canExport ? (
        <div className="flex flex-wrap items-center gap-2">
          <ExportReportButton
            fileName={`تقرير-مالي-${report?.term.name ?? ""}`}
            disabled={loading || !!error || !report}
            sheets={report ? buildFinancialSheets(report) : []}
          />
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive">
          {error}
        </p>
      ) : report ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-foreground">
              {report.term.name}
            </h3>
            <Badge variant="outline">
              الاشتراك الافتراضي: {n(report.term.default_subscription_fee)}
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ReportStatCard
              label="إجمالي الطلاب"
              value={String(n(report.summary.total_students))}
            />
            <ReportStatCard
              label="دافعون بالكامل"
              value={String(n(report.summary.paid_count))}
            />
            <ReportStatCard
              label="غير مكتملي الدفع"
              value={String(n(report.summary.unpaid_count))}
            />
            <ReportStatCard
              label="إجمالي المتبقي"
              value={String(n(report.summary.total_outstanding))}
            />
            <ReportStatCard
              label="إجمالي المتوقَّع"
              value={String(n(report.summary.total_expected))}
            />
            <ReportStatCard
              label="إجمالي المحصَّل"
              value={String(n(report.summary.total_collected))}
            />
            <ReportStatCard
              label="إجمالي الخصومات"
              value={String(n(report.summary.total_discounted))}
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الطالب</TableHead>
                  <TableHead>الاشتراك</TableHead>
                  <TableHead>المدفوع</TableHead>
                  <TableHead>الخصم</TableHead>
                  <TableHead>المتبقي</TableHead>
                  <TableHead>الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.students.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      لا يوجد طلاب.
                    </TableCell>
                  </TableRow>
                ) : (
                  report.students.map((s) => (
                    <TableRow key={s.student_id}>
                      <TableCell className="font-semibold text-foreground">
                        {s.student_name}
                      </TableCell>
                      <TableCell>{n(s.subscription_fee)}</TableCell>
                      <TableCell>{n(s.amount_paid)}</TableCell>
                      <TableCell>
                        {s.discount_name
                          ? `${s.discount_name} (${n(s.discount_value)})`
                          : "-"}
                      </TableCell>
                      <TableCell>{n(s.outstanding)}</TableCell>
                      <TableCell>
                        <Badge variant={s.is_paid ? "default" : "destructive"}>
                          {s.is_paid ? "مدفوع" : "غير مدفوع"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
