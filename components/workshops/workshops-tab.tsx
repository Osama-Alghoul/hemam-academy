"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteWorkshop,
  listWorkshops,
  type WorkshopResource,
} from "@/lib/api/resources/workshops";
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useUser } from "@/components/user-context";
import { overseesArea } from "@/lib/roles";
import { WorkshopFormDialog } from "./workshop-form-dialog";
import { workshopGroupNames, workshopPresenterLabel } from "@/lib/workshops";

const PER_PAGE = 10;

type DialogState = {
  mode: "create" | "edit";
  workshop?: WorkshopResource;
} | null;

export function WorkshopsTab() {
  const router = useRouter();
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // Managing the workshop catalog is oversight-only BE-side (AccessScope),
  // whatever the permission matrix says: a group_guide only views the
  // workshops of their own groups.
  const isOversight = overseesArea(user?.roles, "educational");
  const canCreate = isOversight && permissions.includes("workshops.create");
  const canEdit = isOversight && permissions.includes("workshops.edit");
  const canDelete = isOversight && permissions.includes("workshops.delete");
  const hasRowActions = canEdit || canDelete;
  const columnCount = hasRowActions ? 8 : 7;
  const [workshops, setWorkshops] = useState<WorkshopResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkshopResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [stages, setStages] = useState<EducationalStageResource[]>([]);

  useEffect(() => {
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
  }, []);

  const stageLabels: Record<string, string> = {
    all: "كل الفئات",
    ...Object.fromEntries(stages.map((s) => [s.code ?? String(s.id), s.name])),
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchWorkshops = useCallback(() => {
    setLoading(true);
    setError(null);
    listWorkshops({
      search: search || undefined,
      target_stage:
        stageFilter !== "all"
          ? (stageFilter as WorkshopResource["target_stage"])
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
        setWorkshops(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل الدورات.");
      })
      .finally(() => setLoading(false));
  }, [search, stageFilter, page]);

  useEffect(() => {
    fetchWorkshops();
  }, [fetchWorkshops]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteWorkshop(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الدورة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الدورة", type: "success" });
    setDeleteTarget(null);
    fetchWorkshops();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ابحث باسم الدورة..."
            className="pr-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            items={stageLabels}
            value={stageFilter}
            onValueChange={(value) => {
              setStageFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="كل الفئات" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(stageLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canCreate ? (
            <Button onClick={() => setDialogState({ mode: "create" })}>
              <Plus className="size-4" />
              إضافة دورة
            </Button>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الموضوع</TableHead>
              <TableHead>الفئة المستهدفة</TableHead>
              <TableHead>الوقت</TableHead>
              <TableHead>المجموعات</TableHead>
              <TableHead>المقدّم</TableHead>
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
                      onClick={fetchWorkshops}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : workshops.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="size-6" />
                    لا يوجد دورات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              workshops.map((workshop) => (
                <TableRow
                  key={workshop.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/workshops/${workshop.id}`)}
                >
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {workshop.name}
                  </TableCell>
                  <TableCell>{workshop.topic ?? "-"}</TableCell>
                  <TableCell>
                    {workshop.target_stage_label ?? workshop.target_stage}
                  </TableCell>
                  <TableCell>
                    {workshop.start_time
                      ? `${workshop.start_time}${workshop.end_time ? ` - ${workshop.end_time}` : ""}`
                      : "-"}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {workshopGroupNames(workshop) ?? "عامة"}
                  </TableCell>
                  <TableCell>{workshopPresenterLabel(workshop) ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={workshop.is_active ? "default" : "outline"}>
                      {workshop.is_active ? "مفعّلة" : "معطّلة"}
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
                                setDialogState({ mode: "edit", workshop })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canEdit && canDelete ? (
                            <DropdownMenuSeparator />
                          ) : null}
                          {canDelete ? (
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(workshop)}
                            >
                              <Trash2 className="size-4" />
                              حذف
                            </DropdownMenuItem>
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
            {meta.total} دورة - صفحة {meta.currentPage} من {meta.lastPage}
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

      <WorkshopFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.workshop?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        workshop={dialogState?.workshop}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchWorkshops}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الدورة</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف &quot;{deleteTarget?.name}&quot;؟ لا يمكن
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
