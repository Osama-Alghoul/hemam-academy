"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Share2,
} from "lucide-react";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult, PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { whatsappLink } from "@/lib/phone";
import { formatRecordPortion } from "@/lib/recitation-range";
import {
  listMemorizationRecords,
  shareMemorizationReport,
  type MemorizationRecordFilters,
  type MemorizationRecordResource,
} from "@/lib/api/resources/memorization-records";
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
import { toast } from "@/components/ui/toast";

const PER_PAGE = 10;

export interface MemorizationRecordsStudentOption {
  id: number;
  full_name: string;
}

export interface MemorizationRecordsListProps {
  filters?: Omit<MemorizationRecordFilters, "per_page" | "page" | "student_id">;
  /** Hides the "الطالب" column, e.g. when already scoped to a single student's own history. */
  hideStudentColumn?: boolean;
  /**
   * When given (and hideStudentColumn isn't set), shows a "اختر طالب" filter
   * above the table - the BE only supports an exact student_id filter on
   * this endpoint, no free-text name search, so this is a picker rather
   * than a search box.
   */
  students?: MemorizationRecordsStudentOption[];
  /**
   * Page 1 with no student filter, already fetched by the page
   * (GET /dashboard/me). Skips that first fetch only.
   */
  initial?: Prefetched<PaginatedResult<MemorizationRecordResource>>;
}

export function MemorizationRecordsList({
  filters,
  hideStudentColumn,
  students,
  initial,
}: MemorizationRecordsListProps) {
  const [records, setRecords] = useState<MemorizationRecordResource[]>(
    initial?.ok ? initial.data.items : [],
  );
  const [meta, setMeta] = useState<PaginationMeta | null>(
    initial?.ok ? initial.data.meta : null,
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );
  const [page, setPage] = useState(1);
  const [studentFilter, setStudentFilter] = useState("all");
  const [sharingId, setSharingId] = useState<number | null>(null);

  function fetchRecords() {
    setLoading(true);
    setError(null);
    listMemorizationRecords({
      ...filters,
      student_id: studentFilter !== "all" ? Number(studentFilter) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setRecords(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل سجلات التسميع.",
        );
      })
      .finally(() => setLoading(false));
  }

  // The query last loaded, seeded with the prefetched one (page 1, all
  // students). Compared by value so Strict Mode's second run doesn't refetch.
  const queryKey = JSON.stringify([page, studentFilter, filters]);
  const loadedKey = useRef(initial ? queryKey : null);

  useEffect(() => {
    if (loadedKey.current === queryKey) {
      return;
    }
    loadedKey.current = queryKey;
    fetchRecords();
  }, [queryKey]);

  const showStudentFilter =
    !hideStudentColumn && students !== undefined && students.length > 0;

  async function handleShare(record: MemorizationRecordResource) {
    setSharingId(record.id);
    try {
      const report = await shareMemorizationReport(record.id);
      // Rebuilt from the phone + text rather than trusting report.whatsapp_url:
      // the BE only strips non-digits, so a locally-entered number
      // ("05xxxxxxxx") produced a link with no country code.
      const url = report.parent_phone
        ? whatsappLink(report.parent_phone, report.formatted_whatsapp_text)
        : null;
      if (!url) {
        toast.add({
          title: "لا يوجد رقم هاتف لولي الأمر",
          description: "لم يتم تسجيل رقم هاتف لولي أمر هذا الطالب.",
          type: "error",
        });
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      toast.add({
        title: "تعذر إنشاء تقرير المشاركة",
        description: err instanceof Error ? err.message : undefined,
        type: "error",
      });
    } finally {
      setSharingId(null);
    }
  }

  const columnCount = hideStudentColumn ? 6 : 7;

  return (
    <div className="space-y-3">
      {showStudentFilter ? (
        <Select
          items={{
            all: "كل الطلاب",
            ...Object.fromEntries(
              students!.map((s) => [String(s.id), s.full_name]),
            ),
          }}
          value={studentFilter}
          onValueChange={(v) => {
            setStudentFilter((v as string) ?? "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="كل الطلاب" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الطلاب</SelectItem>
            {students!.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>
                {s.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {hideStudentColumn ? null : <TableHead>الطالب</TableHead>}
              <TableHead>المقطع</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>الدرجة</TableHead>
              <TableHead>التقييم</TableHead>
              <TableHead>التاريخ</TableHead>
              <TableHead className="text-left">مشاركة</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: columnCount }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-24" />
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
                    <Button variant="outline" size="sm" onClick={fetchRecords}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <BookOpen className="size-6" />
                    لا يوجد سجلات تسميع بعد.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              records.map((record) => (
                <TableRow key={record.id}>
                  {hideStudentColumn ? null : (
                    <TableCell className="font-semibold text-foreground">
                      {record.student?.full_name ??
                        `طالب #${record.student_id}`}
                    </TableCell>
                  )}
                  <TableCell>
                    {formatRecordPortion(record)}
                  </TableCell>
                  <TableCell>{record.recitation_type_label}</TableCell>
                  <TableCell>{record.score}/10</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        record.mastery_level === "excellent"
                          ? "default"
                          : "outline"
                      }
                    >
                      {record.mastery_level_label}
                    </Badge>
                  </TableCell>
                  <TableCell>{record.date}</TableCell>
                  <TableCell className="text-left">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="مشاركة عبر واتساب"
                      disabled={sharingId === record.id}
                      onClick={() => handleShare(record)}
                    >
                      <Share2 className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {meta && meta.lastPage > 1 ? (
          <div className="flex items-center justify-between border-t border-border p-4 text-sm text-muted-foreground">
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
      </div>
    </div>
  );
}
