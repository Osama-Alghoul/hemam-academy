"use client";

import { useCallback, useEffect, useState } from "react";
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
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import { overseesArea } from "@/lib/roles";
import {
  approveWorkshopPreparation,
  deleteWorkshopPreparation,
  getWorkshopPreparation,
  listWorkshopPreparations,
  submitWorkshopPreparation,
  type WorkshopPreparationResource,
  type WorkshopPreparationStatus,
} from "@/lib/api/resources/workshop-preparations";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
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
import { WorkshopPreparationFormDialog } from "./workshop-preparation-form-dialog";
import {
  MeetingSummaryDialog,
  type MeetingSummaryTarget,
} from "@/components/shared/meeting-summary-dialog";
import { RejectPreparationDialog } from "./reject-preparation-dialog";
import { PreparationDetailDialog } from "@/components/shared/preparation-detail-dialog";
import { ExportXlsButton } from "@/components/shared/export-xls-button";

const PER_PAGE = 10;

const statusLabels: Record<WorkshopPreparationStatus, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

type DialogState = {
  mode: "create" | "edit";
  preparation?: WorkshopPreparationResource;
} | null;

export function WorkshopPreparationsTab() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // GET /terms needs terms.view - skip the fetch and hide the filter
  // instead of 403ing on page load for a role without it.
  const canFilterByTerm = permissions.includes("terms.view");
  // WorkshopPreparationFormDialog (used for both create and edit) requires
  // picking an academic_term_id from the same terms.view-gated GET /terms,
  // so without terms.view the dialog could never be submitted.
  const canCreate =
    canFilterByTerm && permissions.includes("workshop_preparations.create");
  const canEdit =
    canFilterByTerm && permissions.includes("workshop_preparations.edit");
  const canSubmit = permissions.includes("workshop_preparations.submit");
  const canApprove = permissions.includes("workshop_preparations.approve");
  const canReject = permissions.includes("workshop_preparations.reject");
  const canDelete = permissions.includes("workshop_preparations.delete");
  // ملخص اللقاء has its own endpoint and no term picker, so it doesn't
  // need terms.view, and it stays editable after the تحضير is approved.
  const canWriteSummary = permissions.includes("workshop_preparations.edit");
  const hasRowActions =
    canEdit || canSubmit || canApprove || canReject || canDelete || canWriteSummary;
  const columnCount = hasRowActions ? 6 : 5;
  // A group_guide only ever gets their own groups' preparations back from
  // the BE (AccessScope), so an every-group filter would only offer groups
  // that come back empty.
  const canFilterByGroup = overseesArea(user?.roles, "educational");

  const [preparations, setPreparations] = useState<
    WorkshopPreparationResource[]
  >([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [termFilter, setTermFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<WorkshopPreparationResource | null>(null);
  const [rejectTarget, setRejectTarget] = useState<number | null>(null);
  const [viewTarget, setViewTarget] =
    useState<WorkshopPreparationResource | null>(null);
  const [summaryTarget, setSummaryTarget] =
    useState<MeetingSummaryTarget | null>(null);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (canFilterByTerm) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
    if (canFilterByGroup) {
      listGroups({ per_page: 100 }).then((r) => setGroups(r.items));
    }
  }, [canFilterByTerm, canFilterByGroup]);

  const fetchPreparations = useCallback(() => {
    setLoading(true);
    setError(null);
    listWorkshopPreparations({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      group_id: groupFilter !== "all" ? Number(groupFilter) : undefined,
      status:
        statusFilter !== "all"
          ? (statusFilter as WorkshopPreparationStatus)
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
          err instanceof Error ? err.message : "تعذر تحميل تحضيرات الجلسات.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter, groupFilter, statusFilter, page]);

  useEffect(() => {
    fetchPreparations();
  }, [fetchPreparations]);

  async function handleSubmit(preparation: WorkshopPreparationResource) {
    setPendingActionId(preparation.id);
    const result = await submitWorkshopPreparation(preparation.id);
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

  async function handleApprove(preparation: WorkshopPreparationResource) {
    setPendingActionId(preparation.id);
    const result = await approveWorkshopPreparation(preparation.id);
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
    const result = await deleteWorkshopPreparation(deleteTarget.id);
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
          {canFilterByGroup ? (
            <Select
              items={{
                all: "كل المجموعات",
                ...Object.fromEntries(groups.map((g) => [String(g.id), g.name])),
              }}
              value={groupFilter}
              onValueChange={(value) => {
                setGroupFilter(value as string);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="كل المجموعات" />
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
            target="workshop_preparations"
            params={{
              academic_term_id: termFilter !== "all" ? termFilter : undefined,
              group_id: groupFilter !== "all" ? groupFilter : undefined,
              status: statusFilter !== "all" ? statusFilter : undefined,
            }}
            fallbackName="تحضير الجلسات"
            disabled={loading || preparations.length === 0}
          />
          {canCreate ? (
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
              <TableHead>المجموعة</TableHead>
              <TableHead>الجلسة</TableHead>
              <TableHead>الموضوع</TableHead>
              <TableHead>التاريخ</TableHead>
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
                <TableCell colSpan={columnCount} className="py-10 text-center">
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
                    {preparation.is_presenter_preparation
                      ? `${preparation.workshop?.name ?? "ورشة"} (تحضير المعلّم: ${preparation.prepared_by_user?.name ?? "-"})`
                      : (preparation.group?.name ?? `#${preparation.group_id}`)}
                  </TableCell>
                  <TableCell>{preparation.session_number ?? "-"}</TableCell>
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
                          {/* A teacher's own تحضير is edited from "ورشاتي", not the group form. */}
                          {preparation.status === "draft" &&
                          canEdit &&
                          !preparation.is_presenter_preparation ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", preparation })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {/* A teacher's own تحضير has no group, so no parents to show it to. */}
                          {canWriteSummary &&
                          !preparation.is_presenter_preparation ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setSummaryTarget({
                                  kind: "workshop",
                                  preparationId: preparation.id,
                                  label: `الجلسة ${preparation.session_number ?? "-"} - ${preparation.topic}`,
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
                          {preparation.status === "draft" && canSubmit ? (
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
                          {preparation.status === "submitted" && canApprove ? (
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
                          {canDelete ? (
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

      <WorkshopPreparationFormDialog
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
        load={getWorkshopPreparation}
        exportTarget="workshop_preparation"
        subtitle={(p) =>
          p.is_presenter_preparation
            ? `${p.workshop?.name ?? "ورشة"} - تحضير المعلّم`
            : `${p.group?.name ?? "-"} - الجلسة ${p.session_number ?? "-"}`
        }
        info={(p) => [{ label: "الورشة", value: p.workshop?.name }]}
        sections={(p) => [
          { label: "مرحلة التحضير", value: p.preparation_stage },
          { label: "مرحلة التعميق", value: p.deepening_stage },
          { label: "مرحلة التطبيق", value: p.application_stage },
        ]}
      />

      <MeetingSummaryDialog
        target={summaryTarget}
        onOpenChange={(open) => !open && setSummaryTarget(null)}
        onSuccess={fetchPreparations}
      />

      <RejectPreparationDialog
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
              هل أنت متأكد من حذف تحضير هذه الجلسة؟ لا يمكن التراجع عن هذا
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
