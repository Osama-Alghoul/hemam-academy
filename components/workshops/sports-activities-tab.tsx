"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  MoreVertical,
  Pencil,
  Plus,
  Trophy,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { useUser } from "@/components/user-context";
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
import { SportsActivityFormDialog } from "./sports-activity-form-dialog";
import { SportsActivityDetailDialog } from "./sports-activity-detail-dialog";

const PER_PAGE = 10;

const statusLabels: Record<SportsActivityStatus, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

type DialogState = {
  mode: "create" | "edit";
  activity?: SportsActivityResource;
} | null;

export function SportsActivitiesTab() {
  const { user } = useUser();
  // SportsActivityFormDialog (create + edit) requires picking an
  // academic_term_id (BE-required on POST/PUT /sports-activities), sourced
  // from GET /terms which needs terms.view — sports_officer (this tab's
  // main audience) holds sports.view/.create/.edit but not terms.view
  // (confirmed live), so the dialog's term Select would have no options.
  // Hide "إضافة نشاط"/"تعديل" for them instead of exposing a broken dialog.
  const canManageActivityForm = (user?.permissions ?? []).includes(
    "terms.view",
  );

  const [activities, setActivities] = useState<SportsActivityResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<SportsActivityResource | null>(null);
  const [detailTarget, setDetailTarget] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
        {canManageActivityForm ? (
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
              <TableHead>التاريخ</TableHead>
              <TableHead>المكان</TableHead>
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
                      onClick={fetchActivities}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : activities.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Trophy className="size-6" />
                    لا يوجد أنشطة مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              activities.map((activity) => (
                <TableRow key={activity.id}>
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {activity.title}
                  </TableCell>
                  <TableCell>{activity.activity_type || "—"}</TableCell>
                  <TableCell>{activity.activity_date}</TableCell>
                  <TableCell>{activity.location ?? "—"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        activity.status === "completed" ? "default" : "outline"
                      }
                    >
                      {statusLabels[activity.status] ?? activity.status}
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
                        {canManageActivityForm ? (
                          <DropdownMenuItem
                            onClick={() =>
                              setDialogState({ mode: "edit", activity })
                            }
                          >
                            <Pencil className="size-4" />
                            تعديل
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          onClick={() => setDetailTarget(activity.id)}
                        >
                          <ClipboardList className="size-4" />
                          التحضير والتقييمات
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeleteTarget(activity)}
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
            {meta.total} نشاط — صفحة {meta.currentPage} من {meta.lastPage}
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

      <SportsActivityDetailDialog
        activityId={detailTarget}
        onOpenChange={(open) => !open && setDetailTarget(null)}
      />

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
    </div>
  );
}
