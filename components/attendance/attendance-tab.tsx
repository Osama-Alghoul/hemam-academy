"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import { overseesArea } from "@/lib/roles";
import {
  deleteAttendance,
  listAttendance,
  type AttendanceResource,
  type AttendanceStatus,
  type AttendanceType,
} from "@/lib/api/resources/attendance";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import { formatMeetingDay } from "@/lib/schedule";
import { RecordAttendanceDialog } from "./record-attendance-dialog";
import { EditAttendanceDialog } from "./edit-attendance-dialog";

const PER_PAGE = 10;

export const typeLabels: Record<string, string> = {
  educational: "تعليمي",
  quranic: "قرآني",
  sports: "رياضي",
  general: "عام",
};

export const statusLabels: Record<string, string> = {
  present: "حاضر",
  absent: "غائب",
  late: "متأخر",
  excused: "معذور",
};

export function AttendanceTab() {
  const router = useRouter();
  const { user } = useUser();
  // GET /terms needs terms.view, which group_guide/sports_officer/
  // quran_teacher (this tab's main audience) don't hold - skip the fetch
  // and hide the filter for them instead of 403ing on page load.
  const canFilterByTerm = (user?.permissions ?? []).includes("terms.view");
  // RecordAttendanceDialog requires picking an academic_term_id (BE-required
  // on POST /attendance), sourced from the same terms.view-gated GET /terms.
  // Without it the dialog's term Select has no options and can never be
  // submitted, so hide the entry point entirely for roles that hold
  // attendance.record but not terms.view (confirmed live: group_guide,
  // sports_officer, quran_teacher) instead of exposing a broken dialog.
  const canRecordAttendance =
    canFilterByTerm && (user?.permissions ?? []).includes("attendance.record");
  // PUT/DELETE /attendance/{id} need attendance.record too (a parent holds
  // attendance.view only). The BE additionally limits a non-oversight user
  // to records of their own group/circle/activities (AccessScope).
  const canEditRecords = (user?.permissions ?? []).includes(
    "attendance.record",
  );
  const columnCount = canEditRecords ? 7 : 6;
  // A group with several guides has one attendance recorder; the others
  // only view its records (AccessScope::ownsAttendance() on the BE).
  const overseesGroups = overseesArea(user?.roles, "educational");
  function canEditRecord(record: AttendanceResource): boolean {
    const recorderId = record.group?.attendance_recorder_id ?? null;
    return (
      overseesGroups ||
      record.type !== "educational" ||
      recorderId === null ||
      recorderId === user?.id
    );
  }
  // /students/[id] is guarded on students.view + users.view together (see
  // lib/route-permissions.ts) - same permission pair used for the
  // /teachers/[id] "linkToProfile" pattern.
  const canOpenStudentProfile =
    (user?.permissions ?? []).includes("students.view") &&
    (user?.permissions ?? []).includes("users.view");

  const [records, setRecords] = useState<AttendanceResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [termFilter, setTermFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [recordDialogOpen, setRecordDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AttendanceResource | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttendanceResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (canFilterByTerm) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
  }, [canFilterByTerm]);

  const fetchRecords = useCallback(() => {
    setLoading(true);
    setError(null);
    listAttendance({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      type: typeFilter !== "all" ? (typeFilter as AttendanceType) : undefined,
      status:
        statusFilter !== "all" ? (statusFilter as AttendanceStatus) : undefined,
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
          err instanceof Error ? err.message : "تعذر تحميل سجلات الحضور.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter, typeFilter, statusFilter, page]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteAttendance(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف السجل",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف سجل الحضور", type: "success" });
    setDeleteTarget(null);
    fetchRecords();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {canFilterByTerm ? (
            <Select
              items={{
                all: "كل الفصول",
                ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
              }}
              value={termFilter}
              onValueChange={(v) => {
                setTermFilter(v as string);
                setPage(1);
              }}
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
          ) : null}
          <Select
            items={{ all: "كل الأنواع", ...typeLabels }}
            value={typeFilter}
            onValueChange={(v) => {
              setTypeFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="كل الأنواع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              {Object.entries(typeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={{ all: "كل الحالات", ...statusLabels }}
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="كل الحالات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {Object.entries(statusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {canRecordAttendance ? (
          <Button onClick={() => setRecordDialogOpen(true)}>
            <Plus className="size-4" />
            تسجيل حضور
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الطالب</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>المجموعة/الحلقة/النشاط</TableHead>
              <TableHead>يوم اللقاء</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>ملاحظات</TableHead>
              {canEditRecords ? (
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
                      <Skeleton className="h-4 w-full max-w-28" />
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
                    <ClipboardCheck className="size-6" />
                    لا يوجد سجلات حضور مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              records.map((record) => (
                <TableRow
                  key={record.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/attendance/${record.id}`)}
                >
                  <TableCell className="font-semibold text-foreground">
                    {canOpenStudentProfile ? (
                      <button
                        type="button"
                        className="hover:text-primary hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/students/${record.student_id}`);
                        }}
                      >
                        {record.student?.full_name ?? `#${record.student_id}`}
                      </button>
                    ) : (
                      (record.student?.full_name ?? `#${record.student_id}`)
                    )}
                  </TableCell>
                  <TableCell>
                    {typeLabels[record.type] ?? record.type}
                  </TableCell>
                  <TableCell>
                    {record.group?.name ??
                      record.quran_circle?.name ??
                      record.sports_activity?.title ??
                      "-"}
                  </TableCell>
                  <TableCell>{formatMeetingDay(record.date)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        record.status === "present" ? "default" : "outline"
                      }
                    >
                      {statusLabels[record.status] ?? record.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-50 whitespace-normal text-muted-foreground">
                    {record.notes ?? "-"}
                  </TableCell>
                  {canEditRecords ? (
                    <TableCell
                      className="text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canEditRecord(record) ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon-sm" />}
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => setEditTarget(record)}
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(record)}
                            >
                              <Trash2 className="size-4" />
                              حذف
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </TableCell>
                  ) : null}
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

      <RecordAttendanceDialog
        open={recordDialogOpen}
        onOpenChange={setRecordDialogOpen}
        onSuccess={fetchRecords}
      />

      <EditAttendanceDialog
        key={editTarget?.id ?? "none"}
        record={editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        onSuccess={fetchRecords}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف سجل الحضور</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف سجل حضور {deleteTarget?.student?.full_name}؟
              لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : null}
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
