"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileClock,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  listStudentActivityLogs,
  type StudentActivityAction,
  type StudentActivityLogResource,
} from "@/lib/api/resources/student-logs";
import { downloadXlsWorkbook, type XlsSheet } from "@/lib/export-xls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PER_PAGE = 20;

const actionLabels: Record<StudentActivityAction, string> = {
  created: "إضافة",
  updated: "تعديل",
  deleted: "حذف",
};

const actionFilterItems: Record<string, string> = {
  all: "كل العمليات",
  ...actionLabels,
};

// Matches the fields StudentController logs - keep in sync if the BE
// snapshot changes.
const fieldLabels: Record<string, string> = {
  first_name: "الاسم الأول",
  last_name: "اسم العائلة",
  national_id: "رقم الهوية",
  gender: "الجنس",
  quran_path: "المسار القرآني",
  educational_stage: "الفئة",
  parent_profile_id: "معرف ولي الأمر",
  is_active: "نشط",
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "-";
  }
  if (typeof value === "boolean") {
    return value ? "نعم" : "لا";
  }
  return String(value);
}

function formatDateTime(value: string | null): string {
  return value ? new Date(value).toLocaleString("ar") : "-";
}

function ChangesDetailDialog({
  log,
  open,
  onOpenChange,
}: {
  log: StudentActivityLogResource | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const before = log?.changes?.before ?? {};
  const after = log?.changes?.after ?? {};
  const keys = Array.from(
    new Set([...Object.keys(before), ...Object.keys(after)]),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{log?.student_name}</DialogTitle>
          <DialogDescription>
            {log ? actionLabels[log.action] : ""} -{" "}
            {formatDateTime(log?.created_at ?? null)}
          </DialogDescription>
        </DialogHeader>
        {keys.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            لا توجد تفاصيل مسجّلة.
          </p>
        ) : (
          <div className="space-y-3">
            {keys.map((key) => (
              <div key={key} className="rounded-lg border border-border p-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  {fieldLabels[key] ?? key}
                </p>
                {log?.action === "updated" ? (
                  <p className="mt-1 text-sm text-foreground">
                    {formatValue(before[key])}
                    {" ← "}
                    <span className="font-semibold">
                      {formatValue(after[key])}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-foreground">
                    {formatValue(after[key] ?? before[key])}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function StudentActivityLogsManagement() {
  const [logs, setLogs] = useState<StudentActivityLogResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [detailLog, setDetailLog] = useState<StudentActivityLogResource | null>(
    null,
  );

  const fetchLogs = useCallback(() => {
    setLoading(true);
    setError(null);
    listStudentActivityLogs({
      action:
        actionFilter !== "all"
          ? (actionFilter as StudentActivityAction)
          : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setLogs(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل السجل.");
      })
      .finally(() => setLoading(false));
  }, [actionFilter, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Exports only the page currently loaded on screen - deliberately, per
  // the admin's request: this is a page-by-page log viewer, never a
  // "download everything" export.
  function exportCurrentPage() {
    const sheet: XlsSheet = {
      name: "سجل التعديلات",
      rows: [
        ["التاريخ والوقت", "العملية", "الطالب", "من قام بها"],
        ...logs.map((log) => [
          formatDateTime(log.created_at),
          actionLabels[log.action] ?? log.action,
          log.student_name,
          log.performed_by_user?.name ?? "-",
        ]),
      ],
    };
    downloadXlsWorkbook(
      `سجل-تعديلات-الطلاب-صفحة-${meta?.currentPage ?? page}`,
      [sheet],
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
        يعرض هذا السجل عمليات إضافة/تعديل/حذف الطلاب لآخر 30 يوماً فقط - يُحذف
        ما هو أقدم تلقائياً.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          items={actionFilterItems}
          value={actionFilter}
          onValueChange={(v) => {
            setActionFilter(v as string);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(actionFilterItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          disabled={logs.length === 0}
          onClick={exportCurrentPage}
        >
          تصدير هذه الصفحة
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>التاريخ والوقت</TableHead>
              <TableHead>العملية</TableHead>
              <TableHead>الطالب</TableHead>
              <TableHead>من قام بها</TableHead>
              <TableHead className="text-right">التفاصيل</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 5 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-28" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchLogs}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <FileClock className="size-6" />
                    لا يوجد سجلات مطابقة في آخر 30 يوماً.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>{formatDateTime(log.created_at)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        log.action === "deleted"
                          ? "destructive"
                          : log.action === "created"
                            ? "default"
                            : "outline"
                      }
                    >
                      {actionLabels[log.action] ?? log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {log.student_name}
                  </TableCell>
                  <TableCell>{log.performed_by_user?.name ?? "-"}</TableCell>
                  <TableCell className="text-left">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDetailLog(log)}
                      aria-label="عرض التفاصيل"
                    >
                      <Eye className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} سجل - صفحة {meta.currentPage} من {meta.lastPage}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage >= meta.lastPage}
              onClick={() => setPage((p) => p + 1)}
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <ChangesDetailDialog
        log={detailLog}
        open={detailLog !== null}
        onOpenChange={(open) => !open && setDetailLog(null)}
      />
    </div>
  );
}
