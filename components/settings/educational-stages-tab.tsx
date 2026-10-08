"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  GraduationCap,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useUser } from "@/components/user-context";
import {
  deleteEducationalStage,
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { EducationalStageFormDialog } from "./educational-stage-form-dialog";

type DialogState = {
  mode: "create" | "edit";
  stage?: EducationalStageResource;
} | null;

export function EducationalStagesTab() {
  const { user } = useUser();
  // The BE's own controller docblock claims a stale "terms.manage" coarse
  // permission, but the actual route middleware (routes/api.php) gates
  // create/edit/delete on terms.create/.edit/.delete - the granular scheme
  // used everywhere else in this app. Trust the enforced permission, not
  // the docblock.
  const permissions = user?.permissions ?? [];
  const canCreateStage = permissions.includes("terms.create");
  const canEditStage = permissions.includes("terms.edit");
  const canDeleteStage = permissions.includes("terms.delete");
  const hasRowActions = canEditStage || canDeleteStage;

  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<EducationalStageResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchStages = useCallback(() => {
    setLoading(true);
    setError(null);
    listEducationalStages()
      .then(setStages)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الفئات الدراسية.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchStages();
  }, [fetchStages]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteEducationalStage(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الفئة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الفئة", type: "success" });
    setDeleteTarget(null);
    fetchStages();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-foreground">الفئات الدراسية</h3>
          <p className="text-sm text-muted-foreground">
            الفئات المتاحة عند إضافة الطلاب (مثل: القائد الصغير، الرواد، تواق،
            سفير الصفوة).
          </p>
        </div>
        {canCreateStage ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة فئة
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الرمز</TableHead>
              <TableHead>الفئة العمرية</TableHead>
              <TableHead>الجنس المسموح</TableHead>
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
                    <Button variant="outline" size="sm" onClick={fetchStages}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : stages.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <GraduationCap className="size-6" />
                    لا يوجد فئات دراسية مسجّلة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              stages.map((stage) => (
                <TableRow key={stage.id}>
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {stage.name}
                  </TableCell>
                  <TableCell>{stage.code ?? "-"}</TableCell>
                  <TableCell>
                    {stage.min_age != null || stage.max_age != null
                      ? `${stage.min_age ?? "-"} - ${stage.max_age ?? "-"}`
                      : "-"}
                  </TableCell>
                  <TableCell>{stage.allowed_gender_label}</TableCell>
                  <TableCell>
                    <Badge variant={stage.is_active ? "default" : "outline"}>
                      {stage.is_active ? "نشطة" : "معطّلة"}
                    </Badge>
                  </TableCell>
                  {hasRowActions ? (
                    <TableCell className="text-left">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEditStage ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", stage })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canDeleteStage ? (
                            <>
                              {canEditStage ? <DropdownMenuSeparator /> : null}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(stage)}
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

      <EducationalStageFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.stage?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        stage={dialogState?.stage}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchStages}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الفئة</AlertDialogTitle>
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
