"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Bug,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import {
  listBugReports,
  type BugReportResource,
  type BugReportStatus,
} from "@/lib/api/resources/bug-reports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  bugReportStatusLabels,
  UpdateBugReportStatusDialog,
} from "./update-bug-report-status-dialog";

const PER_PAGE = 15;

export interface BugReportsManagementProps {
  /** bug_reports.manage - gates the status-update action only; viewing the list just needs the page's own bug_reports.view guard. */
  canManage?: boolean;
}

export function BugReportsManagement({
  canManage = false,
}: BugReportsManagementProps) {
  const [reports, setReports] = useState<BugReportResource[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [manageTarget, setManageTarget] = useState<BugReportResource | null>(
    null,
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchReports = useCallback(() => {
    setLoading(true);
    setError(null);
    listBugReports({
      search: search || undefined,
      status:
        statusFilter !== "all" ? (statusFilter as BugReportStatus) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        if (
          result.pagination.total > 0 &&
          page > result.pagination.totalPages
        ) {
          // The current page emptied out (e.g. the last report on it was
          // resolved off the list via a status filter) - step back instead
          // of showing a blank table.
          setPage(result.pagination.totalPages);
          return;
        }
        setReports(result.items);
        setPendingCount(result.pendingCount);
        setTotalPages(result.pagination.totalPages);
        setCurrentPage(result.pagination.currentPage);
        setTotal(result.pagination.total);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل البلاغات.");
      })
      .finally(() => setLoading(false));
  }, [search, statusFilter, page]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const columnCount = canManage ? 6 : 5;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-destructive/10 p-3 text-destructive">
            <Bug className="size-6" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">
              البلاغات قيد الانتظار
            </p>
            <p className="text-3xl font-bold text-primary">{pendingCount}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ابحث بالعنوان أو اسم المُرسل..."
            className="pr-9"
          />
        </div>
        <Select
          items={{ all: "كل الحالات", ...bugReportStatusLabels }}
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as string);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="كل الحالات" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الحالات</SelectItem>
            {Object.entries(bugReportStatusLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>العنوان</TableHead>
              <TableHead>المُرسل</TableHead>
              <TableHead>الصفحة</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>التاريخ</TableHead>
              {canManage ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: columnCount }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchReports}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : reports.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Bug className="size-6" />
                    لا يوجد بلاغات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              reports.map((report) => (
                <TableRow
                  key={report.id}
                  className={
                    canManage ? "cursor-pointer hover:bg-muted/50" : undefined
                  }
                  onClick={
                    canManage ? () => setManageTarget(report) : undefined
                  }
                >
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {report.title}
                  </TableCell>
                  <TableCell>{report.user.name ?? "-"}</TableCell>
                  <TableCell className="max-w-40 truncate text-xs text-muted-foreground">
                    {report.page_url ?? "-"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        report.status === "resolved" ? "default" : "outline"
                      }
                    >
                      {report.status_label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {report.created_at
                      ? new Date(report.created_at).toLocaleDateString("ar")
                      : "-"}
                  </TableCell>
                  {canManage ? (
                    <TableCell className="text-left">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setManageTarget(report);
                        }}
                      >
                        تحديث الحالة
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {total} بلاغ - صفحة {currentPage} من {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      {canManage ? (
        <UpdateBugReportStatusDialog
          report={manageTarget}
          onOpenChange={(open) => !open && setManageTarget(null)}
          onSuccess={fetchReports}
        />
      ) : null}
    </div>
  );
}
