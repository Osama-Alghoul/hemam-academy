"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getWeeklyEducationalReport,
  getWeeklyQuranReport,
  type WeeklyEducationalReport,
  type WeeklyQuranReport,
} from "@/lib/api/resources/reports";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { XlsSheet } from "@/lib/export-xls";
import { ExportReportButton } from "./export-report-button";
import { ReportStatCard } from "./report-stat-card";

type Domain = "educational" | "quran";

const domainLabels: Record<Domain, string> = {
  educational: "تربوي",
  quran: "قرآني",
};

function buildEducationalSheets(report: WeeklyEducationalReport): XlsSheet[] {
  return [
    {
      name: "الملخص الأسبوعي",
      rows: [
        ["المؤشر", "القيمة"],
        ["الفترة", `${report.period.start_date} — ${report.period.end_date}`],
        ["عدد المجموعات", report.total_groups],
        ["ورش تم إعدادها", report.workshops_prepared],
        ["ورش معتمدة", report.workshops_approved],
        ["نسبة الحضور الأسبوعية (%)", report.weekly_attendance_rate],
        ["إجمالي الملاحظات السلوكية", report.behavior_incidents_total],
        ["ملاحظات إيجابية", report.positive_incidents_count],
        ["ملاحظات سلبية", report.negative_incidents_count],
      ],
    },
    {
      name: "تفصيل المجموعات",
      rows: [
        ["المجموعة", "الموجه", "عدد الطلاب", "نسبة الحضور", "عدد الورش"],
        ...report.groups_breakdown.map((g) => [
          g.group_name,
          g.guide_name ?? "—",
          g.students_count,
          g.attendance_rate,
          g.workshops_count,
        ]),
      ],
    },
  ];
}

function buildQuranSheets(report: WeeklyQuranReport): XlsSheet[] {
  return [
    {
      name: "الملخص الأسبوعي",
      rows: [
        ["المؤشر", "القيمة"],
        ["الفترة", `${report.period.start_date} — ${report.period.end_date}`],
        ["عدد الحلقات", report.total_circles],
        ["إجمالي الصفحات المحفوظة", report.total_pages_memorized],
        ["عدد الجلسات", report.sessions_count],
        ["نسبة الحضور الأسبوعية (%)", report.weekly_attendance_rate],
      ],
    },
    {
      name: "تفصيل الحلقات",
      rows: [
        ["الحلقة", "المعلم", "عدد الطلاب", "الصفحات المحفوظة", "نسبة الحضور"],
        ...report.circles_breakdown.map((c) => [
          c.circle_name,
          c.teacher_name ?? "—",
          c.students_count,
          c.pages_memorized,
          c.attendance_rate,
        ]),
      ],
    },
  ];
}

export interface WeeklyReportTabProps {
  canExport: boolean;
}

export function WeeklyReportTab({ canExport }: WeeklyReportTabProps) {
  const [domain, setDomain] = useState<Domain>("educational");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [educational, setEducational] = useState<WeeklyEducationalReport | null>(null);
  const [quran, setQuran] = useState<WeeklyQuranReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(() => {
    setLoading(true);
    setError(null);

    const filters = {
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    };

    const request =
      domain === "educational"
        ? getWeeklyEducationalReport(filters).then(setEducational)
        : getWeeklyQuranReport(filters).then(setQuran);

    request
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل التقرير.");
      })
      .finally(() => setLoading(false));
  }, [domain, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={domainLabels}
          value={domain}
          onValueChange={(v) => setDomain(v as Domain)}
        >
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(domainLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="w-40"
          placeholder="من تاريخ"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="w-40"
          placeholder="إلى تاريخ"
        />
        {canExport ? (
          <ExportReportButton
            fileName={`تقرير-أسبوعي-${domainLabels[domain]}`}
            disabled={loading || !!error}
            sheets={
              domain === "educational" && educational
                ? buildEducationalSheets(educational)
                : domain === "quran" && quran
                  ? buildQuranSheets(quran)
                  : []
            }
          />
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive">
          {error}
        </p>
      ) : domain === "educational" && educational ? (
        <EducationalWeeklyBody report={educational} />
      ) : domain === "quran" && quran ? (
        <QuranWeeklyBody report={quran} />
      ) : null}
    </div>
  );
}

function EducationalWeeklyBody({ report }: { report: WeeklyEducationalReport }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        الفترة: {report.period.start_date} — {report.period.end_date}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <ReportStatCard label="عدد المجموعات" value={String(report.total_groups)} />
        <ReportStatCard label="ورش تم إعدادها" value={String(report.workshops_prepared)} />
        <ReportStatCard label="ورش معتمدة" value={String(report.workshops_approved)} />
        <ReportStatCard
          label="نسبة الحضور الأسبوعية"
          value={`${report.weekly_attendance_rate}%`}
        />
        <ReportStatCard
          label="إجمالي الملاحظات السلوكية"
          value={String(report.behavior_incidents_total)}
        />
        <ReportStatCard
          label="إيجابية / سلبية"
          value={`${report.positive_incidents_count} / ${report.negative_incidents_count}`}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          تفصيل المجموعات
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>المجموعة</TableHead>
              <TableHead>الموجه</TableHead>
              <TableHead>عدد الطلاب</TableHead>
              <TableHead>نسبة الحضور</TableHead>
              <TableHead>عدد الورش</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.groups_breakdown.map((g) => (
              <TableRow key={g.group_id}>
                <TableCell className="font-medium text-foreground">{g.group_name}</TableCell>
                <TableCell>{g.guide_name ?? "—"}</TableCell>
                <TableCell>{g.students_count}</TableCell>
                <TableCell>{g.attendance_rate}%</TableCell>
                <TableCell>{g.workshops_count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function QuranWeeklyBody({ report }: { report: WeeklyQuranReport }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        الفترة: {report.period.start_date} — {report.period.end_date}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <ReportStatCard label="عدد الحلقات" value={String(report.total_circles)} />
        <ReportStatCard
          label="إجمالي الصفحات المحفوظة"
          value={String(report.total_pages_memorized)}
        />
        <ReportStatCard label="عدد الجلسات" value={String(report.sessions_count)} />
        <ReportStatCard
          label="نسبة الحضور الأسبوعية"
          value={`${report.weekly_attendance_rate}%`}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          تفصيل الحلقات
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الحلقة</TableHead>
              <TableHead>المعلم</TableHead>
              <TableHead>عدد الطلاب</TableHead>
              <TableHead>الصفحات المحفوظة</TableHead>
              <TableHead>نسبة الحضور</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.circles_breakdown.map((c) => (
              <TableRow key={c.circle_id}>
                <TableCell className="font-medium text-foreground">{c.circle_name}</TableCell>
                <TableCell>{c.teacher_name ?? "—"}</TableCell>
                <TableCell>{c.students_count}</TableCell>
                <TableCell>{c.pages_memorized}</TableCell>
                <TableCell>{c.attendance_rate}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
