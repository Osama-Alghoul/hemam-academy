"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import {
  getDailyEducationalReport,
  getDailyQuranReport,
  getDailySportsReport,
  type DailyEducationalReport,
  type DailyQuranReport,
  type DailySportsReport,
  type QuranPreparationReportEntry,
  type WorkshopPreparationReportEntry,
} from "@/lib/api/resources/reports";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import { n } from "@/lib/report-utils";
import {
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { XlsSheet } from "@/lib/export-xls";
import type { ReportDomain } from "@/lib/roles";
import {
  absentStudentsSheet,
  attendanceSummarySheet,
  AttendanceSummaryPanel,
  excusedStudentsSheet,
} from "./attendance-summary-panel";
import { ExportReportButton } from "./export-report-button";
import { ExportXlsButton } from "@/components/shared/export-xls-button";
import { useUser } from "@/components/user-context";
import { ReportStatCard } from "./report-stat-card";

type Domain = ReportDomain;

const domainLabels: Record<Domain, string> = {
  educational: "تربوي",
  sports: "رياضي",
  quran: "قرآني",
};

const workshopStatusLabels: Record<string, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

const incidentTypeLabels: Record<string, string> = {
  positive: "إيجابي",
  negative: "سلبي",
};

const incidentSeverityLabels: Record<string, string> = {
  minor: "بسيط",
  moderate: "متوسط",
  severe: "شديد",
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

interface DetailField {
  label: string;
  value: string | null;
}

function PreparationDetailDialog({
  title,
  subtitle,
  fields,
  parentSummary,
  exportTarget,
  exportId,
  canExport,
  open,
  onOpenChange,
}: {
  title: string;
  subtitle: string;
  fields: DetailField[];
  parentSummary: string | null;
  exportTarget: "workshop_preparation" | "quran_preparation";
  exportId: number;
  canExport: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {canExport ? (
            <ExportXlsButton
              size="sm"
              target={exportTarget}
              id={exportId}
              fallbackName={`تحضير - ${title}`}
            />
          ) : null}
          {fields.map((field) => (
            <div key={field.label}>
              <p className="text-xs font-semibold text-muted-foreground">
                {field.label}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {field.value?.trim() ? field.value : "-"}
              </p>
            </div>
          ))}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
            <p className="text-xs font-semibold text-primary">ملخص للأهالي</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
              {parentSummary?.trim()
                ? parentSummary
                : "لم يكتب المعلم ملخصاً للأهالي لهذه الجلسة."}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export interface DailyReportTabProps {
  canFilterByGroup: boolean;
  canFilterByCircle: boolean;
  canExport: boolean;
  // The domains this viewer has a scope in (see lib/roles.ts reportScope).
  domains: Domain[];
  // A scoped viewer only ever gets their own group/circle back from the BE,
  // so an academy-wide group/circle filter would offer options that come
  // back empty.
  restricted: boolean;
}

function buildEducationalSheets(report: DailyEducationalReport): XlsSheet[] {
  const sheets: XlsSheet[] = [
    attendanceSummarySheet(report.attendance_summary),
  ];
  const absent = absentStudentsSheet(report.attendance_summary);
  if (absent) {
    sheets.push(absent);
  }
  const excused = excusedStudentsSheet(report.attendance_summary);
  if (excused) {
    sheets.push(excused);
  }
  sheets.push({
    name: "تحضيرات الورش",
    rows: [
      [
        "الورشة",
        "المجموعة",
        "الموضوع",
        "الحالة",
        "أعدها",
        "راجعها",
        "مرحلة التحضير",
        "مرحلة التعميق",
        "مرحلة التطبيق",
        "ملاحظات",
        "ملخص للأهالي",
      ],
      ...report.workshop_preparations.map((p) => [
        p.workshop_name,
        p.group_name ?? "-",
        p.topic ?? "-",
        workshopStatusLabels[p.status] ?? p.status,
        p.prepared_by?.name ?? "-",
        p.reviewed_by?.name ?? "-",
        p.preparation_stage ?? "-",
        p.deepening_stage ?? "-",
        p.application_stage ?? "-",
        p.notes ?? "-",
        p.parent_summary ?? "-",
      ]),
    ],
  });
  sheets.push({
    name: "الملاحظات السلوكية",
    rows: [
      ["الطالب", "المجموعة", "العنوان", "النوع", "الشدة", "الحالة", "الوصف"],
      ...report.behavior_incidents.map((i) => [
        i.student_name ?? `#${i.student_id}`,
        i.group_name ?? "-",
        i.title,
        incidentTypeLabels[i.type] ?? i.type,
        incidentSeverityLabels[i.severity] ?? i.severity,
        i.status,
        i.description ?? "-",
      ]),
    ],
  });
  return sheets;
}

function buildSportsSheets(report: DailySportsReport): XlsSheet[] {
  const sheets: XlsSheet[] = [
    attendanceSummarySheet(report.attendance_summary),
  ];
  const absent = absentStudentsSheet(report.attendance_summary);
  if (absent) {
    sheets.push(absent);
  }
  sheets.push({
    name: "الأنشطة الرياضية",
    rows: [
      [
        "العنوان",
        "النوع",
        "المكان",
        "المدرّب",
        "الحالة",
        "عدد التقييمات",
        "متوسط اللياقة",
        "متوسط المهارة",
        "متوسط الروح الرياضية",
      ],
      ...report.activities.map((a) => [
        a.title,
        a.activity_type || "-",
        a.location ?? "-",
        a.coach?.name ?? "-",
        a.status,
        a.evaluations_summary.evaluations_count,
        a.evaluations_summary.average_fitness_score,
        a.evaluations_summary.average_skill_score,
        a.evaluations_summary.average_sportsmanship,
      ]),
    ],
  });
  return sheets;
}

function buildQuranSheets(report: DailyQuranReport): XlsSheet[] {
  const sheets: XlsSheet[] = [
    attendanceSummarySheet(report.attendance_summary),
  ];
  const absent = absentStudentsSheet(report.attendance_summary);
  if (absent) {
    sheets.push(absent);
  }
  sheets.push({
    name: "سجلات الحفظ",
    rows: [
      [
        "الطالب",
        "الحلقة",
        "السورة",
        "من آية",
        "إلى آية",
        "عدد الصفحات",
        "المعلم",
      ],
      ...report.memorization_records.map((m) => [
        m.student_name ?? `#${m.student_id}`,
        m.circle_name ?? "-",
        m.surah_number,
        m.from_verse,
        m.to_verse,
        m.pages_count,
        m.teacher_name ?? "-",
      ]),
    ],
  });
  sheets.push({
    name: "تحضيرات الحلقات",
    rows: [
      [
        "الحلقة",
        "الموضوع",
        "الحالة",
        "أعدها",
        "راجعها",
        "آيات التلقين",
        "الوقفات التدبرية",
        "مجلس القرآن",
        "ملاحظات",
        "ملخص للأهالي",
      ],
      ...report.preparations.map((p) => [
        p.circle_name ?? "-",
        p.topic ?? "-",
        workshopStatusLabels[p.status] ?? p.status,
        p.prepared_by ?? "-",
        p.reviewed_by ?? "-",
        p.taqeen_verses ?? "-",
        p.tadabbur_notes ?? "-",
        p.majlis_quran ?? "-",
        p.notes ?? "-",
        p.parent_summary ?? "-",
      ]),
    ],
  });
  return sheets;
}

export function DailyReportTab({
  canFilterByGroup,
  canFilterByCircle,
  canExport,
  domains,
  restricted,
}: DailyReportTabProps) {
  const [domain, setDomain] = useState<Domain>(domains[0] ?? "educational");
  const [date, setDate] = useState(todayIso());
  const [groupId, setGroupId] = useState("all");
  const [circleId, setCircleId] = useState("all");
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [circles, setCircles] = useState<QuranCircleResource[]>([]);

  const [educational, setEducational] = useState<DailyEducationalReport | null>(
    null,
  );
  const [sports, setSports] = useState<DailySportsReport | null>(null);
  const [quran, setQuran] = useState<DailyQuranReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const showGroupFilter = canFilterByGroup && !restricted;
  const showCircleFilter = canFilterByCircle && !restricted;

  useEffect(() => {
    if (showGroupFilter) {
      listGroups({ per_page: 100 })
        .then((r) => setGroups(r.items))
        .catch(() => setGroups([]));
    }
  }, [showGroupFilter]);

  useEffect(() => {
    if (showCircleFilter) {
      listQuranCircles({ per_page: 100 })
        .then((r) => setCircles(r.items))
        .catch(() => setCircles([]));
    }
  }, [showCircleFilter]);

  const fetchReport = useCallback(() => {
    setLoading(true);
    setError(null);

    const request =
      domain === "educational"
        ? getDailyEducationalReport({
            date,
            group_id: groupId !== "all" ? Number(groupId) : undefined,
          }).then(setEducational)
        : domain === "sports"
          ? getDailySportsReport({ date }).then(setSports)
          : getDailyQuranReport({
              date,
              quran_circle_id:
                circleId !== "all" ? Number(circleId) : undefined,
            }).then(setQuran);

    request
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل التقرير.");
      })
      .finally(() => setLoading(false));
  }, [domain, date, groupId, circleId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={Object.fromEntries(domains.map((d) => [d, domainLabels[d]]))}
          value={domain}
          onValueChange={(v) => setDomain(v as Domain)}
        >
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {domains.map((value) => (
              <SelectItem key={value} value={value}>
                {domainLabels[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-40"
        />
        {domain === "educational" && showGroupFilter ? (
          <Select
            items={{
              all: "كل المجموعات",
              ...Object.fromEntries(groups.map((g) => [String(g.id), g.name])),
            }}
            value={groupId}
            onValueChange={(v) => setGroupId(v as string)}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المجموعات</SelectItem>
              {groups.map((g) => (
                <SelectItem key={g.id} value={String(g.id)}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {domain === "quran" && showCircleFilter ? (
          <Select
            items={{
              all: "كل الحلقات",
              ...Object.fromEntries(circles.map((c) => [String(c.id), c.name])),
            }}
            value={circleId}
            onValueChange={(v) => setCircleId(v as string)}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحلقات</SelectItem>
              {circles.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {canExport ? (
          <ExportReportButton
            fileName={`تقرير-يومي-${domainLabels[domain]}-${date}`}
            disabled={loading || !!error}
            sheets={
              domain === "educational" && educational
                ? buildEducationalSheets(educational)
                : domain === "sports" && sports
                  ? buildSportsSheets(sports)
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
        <EducationalDailyBody
          report={educational}
          canFilterByGroup={canFilterByGroup}
          canExport={canExport}
        />
      ) : domain === "sports" && sports ? (
        <SportsDailyBody report={sports} />
      ) : domain === "quran" && quran ? (
        <QuranDailyBody
          report={quran}
          canFilterByCircle={canFilterByCircle}
          canExport={canExport}
        />
      ) : null}
    </div>
  );
}

function EducationalDailyBody({
  report,
  canFilterByGroup,
  canExport,
}: {
  report: DailyEducationalReport;
  canFilterByGroup: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const { user } = useUser();
  // The single-تحضير export (GET /exports/workshop-preparations/{id}) needs
  // the list's own view permission, which reports.view doesn't imply.
  const canExportPreparation =
    canExport &&
    (user?.permissions.includes("workshop_preparations.view") ?? false);
  const [detailPrep, setDetailPrep] =
    useState<WorkshopPreparationReportEntry | null>(null);

  return (
    <div className="space-y-5">
      <AttendanceSummaryPanel summary={report.attendance_summary} />

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          تحضيرات الورش ({report.workshop_preparations.length})
        </p>
        {report.workshop_preparations.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            لا توجد تحضيرات مسجلة لهذا اليوم.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الورشة</TableHead>
                <TableHead>المجموعة</TableHead>
                <TableHead>الموضوع</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>أعدها</TableHead>
                <TableHead className="text-right">التفاصيل</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.workshop_preparations.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-foreground">
                    {p.workshop_name}
                  </TableCell>
                  <TableCell>
                    {canFilterByGroup && p.group_id && p.group_name ? (
                      <button
                        type="button"
                        className="hover:text-primary hover:underline"
                        onClick={() => router.push(`/groups/${p.group_id}`)}
                      >
                        {p.group_name}
                      </button>
                    ) : (
                      (p.group_name ?? "-")
                    )}
                  </TableCell>
                  <TableCell>{p.topic ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {workshopStatusLabels[p.status] ?? p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{p.prepared_by?.name ?? "-"}</TableCell>
                  <TableCell className="text-left">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDetailPrep(p)}
                      aria-label="عرض تفاصيل التحضير"
                    >
                      <Eye className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {detailPrep ? (
        <PreparationDetailDialog
          title={detailPrep.workshop_name}
          subtitle={`${detailPrep.group_name ?? "-"} - ${detailPrep.topic ?? "-"}`}
          fields={[
            { label: "مرحلة التحضير", value: detailPrep.preparation_stage },
            { label: "مرحلة التعميق", value: detailPrep.deepening_stage },
            { label: "مرحلة التطبيق", value: detailPrep.application_stage },
            { label: "ملاحظات", value: detailPrep.notes },
          ]}
          parentSummary={detailPrep.parent_summary}
          exportTarget="workshop_preparation"
          exportId={detailPrep.id}
          canExport={canExportPreparation}
          open={detailPrep !== null}
          onOpenChange={(open) => !open && setDetailPrep(null)}
        />
      ) : null}

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          الملاحظات السلوكية ({report.behavior_incidents.length})
        </p>
        {report.behavior_incidents.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            لا توجد ملاحظات سلوكية لهذا اليوم.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {report.behavior_incidents.map((incident) => (
              <div key={incident.id} className="space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">
                    {incident.title}
                  </p>
                  <Badge
                    variant={
                      incident.type === "positive" ? "default" : "destructive"
                    }
                  >
                    {incidentTypeLabels[incident.type] ?? incident.type}
                  </Badge>
                  <Badge variant="outline">
                    {incidentSeverityLabels[incident.severity] ??
                      incident.severity}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  {incident.student_name ?? `#${incident.student_id}`}
                  {incident.group_name ? ` - ${incident.group_name}` : ""}
                </p>
                {incident.description ? <p>{incident.description}</p> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SportsDailyBody({ report }: { report: DailySportsReport }) {
  return (
    <div className="space-y-5">
      <AttendanceSummaryPanel summary={report.attendance_summary} />

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          الأنشطة الرياضية ({report.activities.length})
        </p>
        {report.activities.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            لا توجد أنشطة رياضية مسجلة لهذا اليوم.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {report.activities.map((activity) => (
              <div key={activity.id} className="space-y-3 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {activity.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {activity.activity_type || "-"}
                      {activity.location ? ` - ${activity.location}` : ""}
                      {activity.coach
                        ? ` - المدرّب: ${activity.coach.name}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant="outline">{activity.status}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ReportStatCard
                    label="عدد التقييمات"
                    value={String(
                      n(activity.evaluations_summary?.evaluations_count),
                    )}
                  />
                  <ReportStatCard
                    label="متوسط اللياقة"
                    value={String(
                      n(activity.evaluations_summary?.average_fitness_score),
                    )}
                  />
                  <ReportStatCard
                    label="متوسط المهارة"
                    value={String(
                      n(activity.evaluations_summary?.average_skill_score),
                    )}
                  />
                  <ReportStatCard
                    label="متوسط الروح الرياضية"
                    value={String(
                      n(activity.evaluations_summary?.average_sportsmanship),
                    )}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QuranDailyBody({
  report,
  canFilterByCircle,
  canExport,
}: {
  report: DailyQuranReport;
  canFilterByCircle: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const { user } = useUser();
  // See EducationalDailyBody: the export needs quran_preparations.view.
  const canExportPreparation =
    canExport &&
    (user?.permissions.includes("quran_preparations.view") ?? false);
  const [detailPrep, setDetailPrep] =
    useState<QuranPreparationReportEntry | null>(null);

  return (
    <div className="space-y-5">
      <AttendanceSummaryPanel summary={report.attendance_summary} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <ReportStatCard
          label="إجمالي الصفحات المحفوظة"
          value={String(n(report.total_pages_memorized))}
        />
        <ReportStatCard
          label="عدد سجلات الحفظ"
          value={String(n(report.memorization_records_count))}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          سجلات الحفظ ({report.memorization_records.length})
        </p>
        {report.memorization_records.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            لا توجد سجلات حفظ لهذا اليوم.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الطالب</TableHead>
                <TableHead>الحلقة</TableHead>
                <TableHead>السورة</TableHead>
                <TableHead>من - إلى</TableHead>
                <TableHead>عدد الصفحات</TableHead>
                <TableHead>المعلم</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.memorization_records.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium text-foreground">
                    {m.student_name ?? `#${m.student_id}`}
                  </TableCell>
                  <TableCell>{m.circle_name ?? "-"}</TableCell>
                  <TableCell>{m.surah_number}</TableCell>
                  <TableCell>
                    {m.from_verse} - {m.to_verse}
                  </TableCell>
                  <TableCell>{m.pages_count}</TableCell>
                  <TableCell>{m.teacher_name ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
          تحضيرات الحلقات ({report.preparations.length})
        </p>
        {report.preparations.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            لا توجد تحضيرات مسجلة لهذا اليوم.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الحلقة</TableHead>
                <TableHead>الموضوع</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>أعدها</TableHead>
                <TableHead className="text-right">التفاصيل</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.preparations.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-foreground">
                    {canFilterByCircle && p.quran_circle_id && p.circle_name ? (
                      <button
                        type="button"
                        className="hover:text-primary hover:underline"
                        onClick={() =>
                          router.push(`/quran/circles/${p.quran_circle_id}`)
                        }
                      >
                        {p.circle_name}
                      </button>
                    ) : (
                      (p.circle_name ?? "-")
                    )}
                  </TableCell>
                  <TableCell>{p.topic ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {workshopStatusLabels[p.status] ?? p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{p.prepared_by ?? "-"}</TableCell>
                  <TableCell className="text-left">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDetailPrep(p)}
                      aria-label="عرض تفاصيل التحضير"
                    >
                      <Eye className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {detailPrep ? (
        <PreparationDetailDialog
          title={detailPrep.circle_name ?? "الحلقة"}
          subtitle={detailPrep.topic ?? "-"}
          fields={[
            { label: "آيات التلقين", value: detailPrep.taqeen_verses },
            { label: "الوقفات التدبرية", value: detailPrep.tadabbur_notes },
            { label: "مجلس القرآن", value: detailPrep.majlis_quran },
            { label: "ملاحظات", value: detailPrep.notes },
          ]}
          parentSummary={detailPrep.parent_summary}
          exportTarget="quran_preparation"
          exportId={detailPrep.id}
          canExport={canExportPreparation}
          open={detailPrep !== null}
          onOpenChange={(open) => !open && setDetailPrep(null)}
        />
      ) : null}
    </div>
  );
}
