"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  MessageSquareText,
  MoreVertical,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult, PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import {
  approveQuranPreparation,
  deleteQuranPreparation,
  getQuranPreparation,
  listQuranPreparations,
  submitQuranPreparation,
  type QuranPreparationResource,
  type QuranPreparationStatus,
} from "@/lib/api/resources/quran-preparations";
import {
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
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
import { QuranPreparationFormDialog } from "./quran-preparation-form-dialog";
import {
  MeetingSummaryDialog,
  type MeetingSummaryTarget,
} from "@/components/shared/meeting-summary-dialog";
import { RejectQuranPreparationDialog } from "./reject-quran-preparation-dialog";
import { PreparationDetailDialog } from "@/components/shared/preparation-detail-dialog";
import { ExportXlsButton } from "@/components/shared/export-xls-button";

const PER_PAGE = 10;

const statusLabels: Record<QuranPreparationStatus, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

type DialogState = {
  mode: "create" | "edit";
  preparation?: QuranPreparationResource;
} | null;

export interface QuranPreparationsTabProps {
  // When given, locks the list to this circle (hides the circle picker and
  // forces the filter) - used to embed an own-circle-only view on a
  // quran_teacher's dashboard instead of the general cross-circle browse
  // page, which they no longer have access to (see lib/route-permissions.ts).
  circleId?: number;
  // The dashboard's own hero section already has a dedicated "التحضير
  // القرآني" create action - don't duplicate it here when embedded there.
  hideCreateButton?: boolean;
  // Page 1 with no filters, and the term list, already fetched by the page
  // (GET /dashboard/me). Each skips its own first fetch.
  initial?: Prefetched<PaginatedResult<QuranPreparationResource>>;
  initialTerms?: AcademicTermResource[];
}

export function QuranPreparationsTab({
  circleId,
  hideCreateButton,
  initial,
  initialTerms,
}: QuranPreparationsTabProps = {}) {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  const canFilterByTerm = permissions.includes("terms.view");
  // The form needs a term (terms.view) on top of the matching permission.
  const canCreatePreparation =
    canFilterByTerm && permissions.includes("quran_preparations.create");
  const canEditPreparation =
    canFilterByTerm && permissions.includes("quran_preparations.edit");
  const canSubmit = permissions.includes("quran_preparations.submit");
  const canApprove = permissions.includes("quran_preparations.approve");
  const canReject = permissions.includes("quran_preparations.reject");
  const canDeletePreparation = permissions.includes(
    "quran_preparations.delete",
  );
  // ملخص اللقاء has its own endpoint and no term picker, so it doesn't
  // need terms.view, and it stays editable after the تحضير is approved.
  const canWriteSummary = permissions.includes("quran_preparations.edit");

  const [preparations, setPreparations] = useState<QuranPreparationResource[]>(
    initial?.ok ? initial.data.items : [],
  );
  const [meta, setMeta] = useState<PaginationMeta | null>(
    initial?.ok ? initial.data.meta : null,
  );
  const [terms, setTerms] = useState<AcademicTermResource[]>(
    initialTerms ?? [],
  );
  const [circles, setCircles] = useState<QuranCircleResource[]>([]);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );

  const [termFilter, setTermFilter] = useState("all");
  const [circleFilter, setCircleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<QuranPreparationResource | null>(null);
  const [rejectTarget, setRejectTarget] = useState<number | null>(null);
  const [viewTarget, setViewTarget] =
    useState<QuranPreparationResource | null>(null);
  const [summaryTarget, setSummaryTarget] =
    useState<MeetingSummaryTarget | null>(null);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (canFilterByTerm && !initialTerms) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
    if (!circleId) {
      listQuranCircles({ per_page: 100 }).then((r) => setCircles(r.items));
    }
  }, [canFilterByTerm, circleId, initialTerms]);

  const fetchPreparations = useCallback(() => {
    setLoading(true);
    setError(null);
    listQuranPreparations({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      quran_circle_id:
        circleId ?? (circleFilter !== "all" ? Number(circleFilter) : undefined),
      status:
        statusFilter !== "all"
          ? (statusFilter as QuranPreparationStatus)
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
        setPreparations(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل التحضيرات القرآنية.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter, circleFilter, statusFilter, page, circleId]);

  // The filters last loaded, seeded with the prefetched ones so the first
  // run (and Strict Mode's second) doesn't refetch them. Actions still
  // refresh by calling fetchPreparations() directly.
  const queryKey = JSON.stringify([termFilter, circleFilter, statusFilter, page, circleId]);
  const loadedKey = useRef(initial ? queryKey : null);

  useEffect(() => {
    if (loadedKey.current === queryKey) {
      return;
    }
    loadedKey.current = queryKey;
    fetchPreparations();
  }, [queryKey, fetchPreparations]);

  async function handleSubmit(preparation: QuranPreparationResource) {
    setPendingActionId(preparation.id);
    const result = await submitQuranPreparation(preparation.id);
    setPendingActionId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر إرسال التحضير",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم إرسال التحضير للمراجعة", type: "success" });
    fetchPreparations();
  }

  async function handleApprove(preparation: QuranPreparationResource) {
    setPendingActionId(preparation.id);
    const result = await approveQuranPreparation(preparation.id);
    setPendingActionId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر اعتماد التحضير",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم اعتماد التحضير", type: "success" });
    fetchPreparations();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteQuranPreparation(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف التحضير",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف التحضير", type: "success" });
    setDeleteTarget(null);
    fetchPreparations();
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
              onValueChange={(value) => {
                setTermFilter(value as string);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36">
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
          {circleId ? null : (
            <Select
              items={{
                all: "كل الحلقات",
                ...Object.fromEntries(
                  circles.map((c) => [String(c.id), c.name]),
                ),
              }}
              value={circleFilter}
              onValueChange={(value) => {
                setCircleFilter(value as string);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="كل الحلقات" />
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
          )}
          <Select
            items={{ all: "كل الحالات", ...statusLabels }}
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as string);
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
        <div className="flex flex-wrap items-center gap-2">
          {/* Every page under the current filters, scoped by the BE like the list. */}
          <ExportXlsButton
            target="quran_preparations"
            params={{
              academic_term_id: termFilter !== "all" ? termFilter : undefined,
              quran_circle_id:
                circleId ?? (circleFilter !== "all" ? circleFilter : undefined),
              status: statusFilter !== "all" ? statusFilter : undefined,
            }}
            fallbackName="التحضير القرآني"
            disabled={loading || preparations.length === 0}
          />
          {canCreatePreparation && !hideCreateButton ? (
            <Button onClick={() => setDialogState({ mode: "create" })}>
              إضافة تحضير
            </Button>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الحلقة</TableHead>
              <TableHead>الجلسة</TableHead>
              <TableHead>الموضوع</TableHead>
              <TableHead>التاريخ</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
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
                      onClick={fetchPreparations}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : preparations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <ClipboardList className="size-6" />
                    لا يوجد تحضيرات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              preparations.map((preparation) => (
                <TableRow
                  key={preparation.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setViewTarget(preparation)}
                >
                  <TableCell>
                    {preparation.quran_circle?.name ??
                      `#${preparation.quran_circle_id}`}
                  </TableCell>
                  <TableCell>{preparation.session_number}</TableCell>
                  <TableCell className="whitespace-normal">
                    {preparation.topic}
                  </TableCell>
                  <TableCell>{preparation.date}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        preparation.status === "approved"
                          ? "default"
                          : "outline"
                      }
                    >
                      {statusLabels[preparation.status] ?? preparation.status}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className="text-left"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {(() => {
                      const showEdit =
                        preparation.status === "draft" && canEditPreparation;
                      const showSubmit =
                        preparation.status === "draft" && canSubmit;
                      const showReview =
                        preparation.status === "submitted" &&
                        (canApprove || canReject);
                      const hasRowActions =
                        showEdit ||
                        showSubmit ||
                        showReview ||
                        canDeletePreparation ||
                        canWriteSummary;

                      if (!hasRowActions) {
                        return null;
                      }

                      return (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon-sm" />}
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {showEdit ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setDialogState({
                                    mode: "edit",
                                    preparation,
                                  })
                                }
                              >
                                <Pencil className="size-4" />
                                تعديل
                              </DropdownMenuItem>
                            ) : null}
                            {canWriteSummary ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setSummaryTarget({
                                    kind: "quran",
                                    preparationId: preparation.id,
                                    label: `اللقاء ${preparation.session_number} - ${preparation.topic}`,
                                    summary: preparation.parent_summary,
                                  })
                                }
                              >
                                <MessageSquareText className="size-4" />
                                {preparation.parent_summary
                                  ? "تعديل ملخص اللقاء"
                                  : "إضافة ملخص اللقاء"}
                              </DropdownMenuItem>
                            ) : null}
                            {showSubmit ? (
                              <DropdownMenuItem
                                disabled={pendingActionId === preparation.id}
                                onClick={() => handleSubmit(preparation)}
                              >
                                {pendingActionId === preparation.id ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <Send className="size-4" />
                                )}
                                إرسال للمراجعة
                              </DropdownMenuItem>
                            ) : null}
                            {preparation.status === "submitted" &&
                            canApprove ? (
                              <DropdownMenuItem
                                disabled={pendingActionId === preparation.id}
                                onClick={() => handleApprove(preparation)}
                              >
                                {pendingActionId === preparation.id ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <Check className="size-4" />
                                )}
                                اعتماد
                              </DropdownMenuItem>
                            ) : null}
                            {preparation.status === "submitted" && canReject ? (
                              <DropdownMenuItem
                                onClick={() => setRejectTarget(preparation.id)}
                              >
                                <X className="size-4" />
                                رفض
                              </DropdownMenuItem>
                            ) : null}
                            {canDeletePreparation ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeleteTarget(preparation)}
                                >
                                  <Trash2 className="size-4" />
                                  حذف
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      );
                    })()}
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
            {meta.total} تحضير - صفحة {meta.currentPage} من {meta.lastPage}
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

      <QuranPreparationFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.preparation?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        preparation={dialogState?.preparation}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchPreparations}
      />

      <PreparationDetailDialog
        preparation={viewTarget}
        onOpenChange={(open) => !open && setViewTarget(null)}
        load={getQuranPreparation}
        exportTarget="quran_preparation"
        subtitle={(p) =>
          `${p.quran_circle?.name ?? "-"} - الجلسة ${p.session_number}`
        }
        sections={(p) => [
          { label: "آيات التلقين", value: p.taqeen_verses },
          { label: "الوقفات التدبرية", value: p.tadabbur_notes },
          { label: "مجلس القرآن", value: p.majlis_quran },
        ]}
      />

      <MeetingSummaryDialog
        target={summaryTarget}
        onOpenChange={(open) => !open && setSummaryTarget(null)}
        onSuccess={fetchPreparations}
      />

      <RejectQuranPreparationDialog
        preparationId={rejectTarget}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        onSuccess={fetchPreparations}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف التحضير</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا التحضير القرآني؟ لا يمكن التراجع عن هذا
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
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
