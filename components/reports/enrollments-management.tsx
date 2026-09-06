"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileBarChart,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import {
  deleteEnrollment,
  listEnrollments,
  type EnrollmentResource,
  type EnrollmentStatus,
} from "@/lib/api/resources/enrollments";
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
import { EnrollmentFormDialog } from "./enrollment-form-dialog";

const PER_PAGE = 10;

const statusLabels: Record<EnrollmentStatus, string> = {
  enrolled: "مسجّل",
  suspended: "موقوف",
  graduated: "متخرج",
  withdrawn: "منسحب",
};

const quranPathLabels: Record<string, string> = {
  general: "المسار العام",
  special: "المسار الخاص",
};

type DialogState = {
  mode: "create" | "edit";
  enrollment?: EnrollmentResource;
} | null;

export function EnrollmentsManagement() {
  const [enrollments, setEnrollments] = useState<EnrollmentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [termFilter, setTermFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrollmentResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
  }, []);

  const fetchEnrollments = useCallback(() => {
    setLoading(true);
    setError(null);
    listEnrollments({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      status:
        statusFilter !== "all" ? (statusFilter as EnrollmentStatus) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        setEnrollments(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل بيانات التسجيل.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter, statusFilter, page]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteEnrollment(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف التسجيل",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف التسجيل", type: "success" });
    setDeleteTarget(null);
    fetchEnrollments();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            items={{
              all: "كل الفصول",
              ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
            }}
            value={termFilter}
            onValueChange={(value) => {
              setTermFilter(value as string);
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
          <Select
            items={{ all: "كل الحالات", ...statusLabels }}
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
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
        <Button onClick={() => setDialogState({ mode: "create" })}>
          <Plus className="size-4" />
          إضافة تسجيل
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الطالب</TableHead>
              <TableHead>الفصل الدراسي</TableHead>
              <TableHead>المسار القرآني</TableHead>
              <TableHead>تاريخ التسجيل</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-28" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchEnrollments}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : enrollments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <FileBarChart className="size-6" />
                    لا يوجد تسجيلات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              enrollments.map((enrollment) => (
                <TableRow key={enrollment.id}>
                  <TableCell className="font-semibold text-foreground">
                    {enrollment.student?.full_name ??
                      `#${enrollment.student_id}`}
                  </TableCell>
                  <TableCell>
                    {enrollment.academic_term?.name ??
                      `#${enrollment.academic_term_id}`}
                  </TableCell>
                  <TableCell>
                    {quranPathLabels[enrollment.quran_path] ??
                      enrollment.quran_path}
                  </TableCell>
                  <TableCell>{enrollment.enrollment_date ?? "—"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        enrollment.status === "enrolled" ? "default" : "outline"
                      }
                    >
                      {statusLabels[enrollment.status] ?? enrollment.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-left">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreVertical className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() =>
                            setDialogState({ mode: "edit", enrollment })
                          }
                        >
                          <Pencil className="size-4" />
                          تعديل
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeleteTarget(enrollment)}
                        >
                          <Trash2 className="size-4" />
                          حذف
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
            {meta.total} تسجيل — صفحة {meta.currentPage} من {meta.lastPage}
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

      <EnrollmentFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.enrollment?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        enrollment={dialogState?.enrollment}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchEnrollments}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف التسجيل</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف تسجيل &quot;
              {deleteTarget?.student?.full_name ?? "الطالب"}&quot;؟ لا يمكن
              التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
