"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteTerm,
  listTerms,
  setCurrentTerm,
  type AcademicTermResource,
  type TermStatus,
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
import { TermFormDialog } from "./term-form-dialog";

const PER_PAGE = 10;

// "upcoming" is a real value GET /terms can return (confirmed live — a term
// scheduled but not yet started) even though it isn't one of the statuses
// StoreTermRequest/UpdateTermRequest accept for writes (draft/active/
// completed only) — so it's included here for display/filtering, but
// term-form-dialog.tsx's own status options deliberately don't offer it.
export const statusLabels: Record<string, string> = {
  draft: "مسودة",
  upcoming: "قادم",
  active: "نشط",
  completed: "منتهي",
};

type DialogState = {
  mode: "create" | "edit";
  term?: AcademicTermResource;
} | null;

export interface TermsTabProps {
  /** terms.create */
  canCreate?: boolean;
  /** terms.edit */
  canEdit?: boolean;
  /** terms.delete */
  canDelete?: boolean;
  /** terms.set_current */
  canSetCurrent?: boolean;
}

export function TermsTab({
  canCreate = false,
  canEdit = false,
  canDelete = false,
  canSetCurrent = false,
}: TermsTabProps = {}) {
  const router = useRouter();
  const hasRowActions = canEdit || canDelete || canSetCurrent;
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicTermResource | null>(
    null,
  );
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchTerms = useCallback(() => {
    setLoading(true);
    setError(null);
    listTerms({
      status: statusFilter !== "all" ? (statusFilter as TermStatus) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setTerms(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الفصول الدراسية.",
        );
      })
      .finally(() => setLoading(false));
  }, [statusFilter, page]);

  useEffect(() => {
    fetchTerms();
  }, [fetchTerms]);

  async function handleSetCurrent(term: AcademicTermResource) {
    setPendingActionId(term.id);
    const result = await setCurrentTerm(term.id);
    setPendingActionId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر تعيين الفصل الحالي",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم تعيين الفصل الدراسي الحالي", type: "success" });
    fetchTerms();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteTerm(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الفصل الدراسي",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الفصل الدراسي", type: "success" });
    setDeleteTarget(null);
    fetchTerms();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Select
          items={{ all: "كل الحالات", ...statusLabels }}
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as string);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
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
        {canCreate ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة فصل دراسي
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الرمز</TableHead>
              <TableHead>البداية — النهاية</TableHead>
              <TableHead>عدد الجلسات</TableHead>
              <TableHead>الحالة</TableHead>
              {hasRowActions ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: hasRowActions ? 6 : 5 }).map(
                    (__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full max-w-28" />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchTerms}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : terms.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="size-6" />
                    لا يوجد فصول دراسية مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              terms.map((term) => (
                <TableRow
                  key={term.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/terms/${term.id}`)}
                >
                  <TableCell className="whitespace-normal">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-foreground">
                        {term.name}
                      </p>
                      {term.is_current ? (
                        <Star className="size-3.5 fill-accent text-accent" />
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{term.code}</TableCell>
                  <TableCell>
                    {term.start_date ?? "—"} — {term.end_date ?? "—"}
                  </TableCell>
                  <TableCell>{term.total_sessions}</TableCell>
                  <TableCell>
                    <Badge
                      variant={term.status === "active" ? "default" : "outline"}
                    >
                      {statusLabels[term.status] ?? term.status}
                    </Badge>
                  </TableCell>
                  {hasRowActions ? (
                    <TableCell
                      className="text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEdit ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", term })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canSetCurrent && !term.is_current ? (
                            <DropdownMenuItem
                              disabled={pendingActionId === term.id}
                              onClick={() => handleSetCurrent(term)}
                            >
                              {pendingActionId === term.id ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <Star className="size-4" />
                              )}
                              تعيين كفصل حالي
                            </DropdownMenuItem>
                          ) : null}
                          {canDelete ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(term)}
                              >
                                <Trash2 className="size-4" />
                                حذف
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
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
            {meta.total} فصل دراسي — صفحة {meta.currentPage} من {meta.lastPage}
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

      <TermFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.term?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        term={dialogState?.term}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchTerms}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الفصل الدراسي</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {deleteTarget?.name}؟ لا يمكن التراجع عن هذا
              الإجراء.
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
