"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Trophy,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteSportsActivity,
  listSportsActivities,
  type SportsActivityResource,
  type SportsActivityStatus,
} from "@/lib/api/resources/sports-activities";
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
import { SportsActivityFormDialog } from "@/components/workshops/sports-activity-form-dialog";

const PER_PAGE = 10;

export const statusLabels: Record<SportsActivityStatus, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

export const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

type DialogState = {
  mode: "create" | "edit";
  activity?: SportsActivityResource;
} | null;

export interface SportsActivitiesManagementProps {
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  /** Non-oversight viewer: only rows whose coach_id is this id get edit/delete. */
  ownCoachId?: number | null;
}

export function SportsActivitiesManagement({
  canCreate = false,
  canEdit = false,
  canDelete = false,
  ownCoachId = null,
}: SportsActivitiesManagementProps) {
  const router = useRouter();
  const [activities, setActivities] = useState<SportsActivityResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<SportsActivityResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const hasRowActions = canEdit || canDelete;
  const ownsRow = (activity: SportsActivityResource) =>
    ownCoachId === null || activity.coach_id === ownCoachId;

  const fetchActivities = useCallback(() => {
    setLoading(true);
    setError(null);
    listSportsActivities({
      status:
        statusFilter !== "all"
          ? (statusFilter as SportsActivityStatus)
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
        setActivities(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الأنشطة الرياضية.",
        );
      })
      .finally(() => setLoading(false));
  }, [statusFilter, page]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteSportsActivity(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف النشاط",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف النشاط", type: "success" });
    setDeleteTarget(null);
    fetchActivities();
  }

  const columnCount = hasRowActions ? 8 : 7;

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
        {canCreate ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة نشاط
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>العنوان</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>الجنس</TableHead>
              <TableHead>التاريخ والوقت</TableHead>
              <TableHead>المجموعة</TableHead>
              <TableHead>المكان</TableHead>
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
                      onClick={fetchActivities}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : activities.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Trophy className="size-6" />
                    لا يوجد أنشطة مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              activities.map((activity) => (
                <TableRow
                  key={activity.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() =>
                    router.push(`/sports-activities/${activity.id}`)
                  }
                >
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {activity.title}
                  </TableCell>
                  <TableCell>{activity.activity_type || "-"}</TableCell>
                  <TableCell>
                    {genderLabels[activity.gender] ?? activity.gender}
                  </TableCell>
                  <TableCell>
                    {activity.activity_date}
                    {activity.start_time ? (
                      <span className="block text-xs text-muted-foreground">
                        {activity.start_time}
                        {activity.end_time ? ` - ${activity.end_time}` : ""}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>{activity.group_name ?? "-"}</TableCell>
                  <TableCell>{activity.location ?? "-"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        activity.status === "completed" ? "default" : "outline"
                      }
                    >
                      {statusLabels[activity.status] ?? activity.status}
                    </Badge>
                  </TableCell>
                  {hasRowActions ? (
                    <TableCell
                      className="text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {ownsRow(activity) ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon-sm" />}
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEdit && ownsRow(activity) ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setDialogState({ mode: "edit", activity })
                                }
                              >
                                <Pencil className="size-4" />
                                تعديل
                              </DropdownMenuItem>
                            ) : null}
                            {canDelete && ownsRow(activity) ? (
                              <>
                                {canEdit ? <DropdownMenuSeparator /> : null}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeleteTarget(activity)}
                                >
                                  <Trash2 className="size-4" />
                                  حذف
                                </DropdownMenuItem>
                              </>
                            ) : null}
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
            {meta.total} نشاط - صفحة {meta.currentPage} من {meta.lastPage}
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

      {canCreate || canEdit ? (
        <SportsActivityFormDialog
          key={
            dialogState?.mode === "edit"
              ? `edit-${dialogState.activity?.id}`
              : "create"
          }
          mode={dialogState?.mode ?? "create"}
          activity={dialogState?.activity}
          open={dialogState !== null}
          onOpenChange={(open) => !open && setDialogState(null)}
          onSuccess={fetchActivities}
        />
      ) : null}

      {canDelete ? (
        <AlertDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>حذف النشاط</AlertDialogTitle>
              <AlertDialogDescription>
                هل أنت متأكد من حذف &quot;{deleteTarget?.title}&quot;؟ لا يمكن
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
      ) : null}
    </div>
  );
}
