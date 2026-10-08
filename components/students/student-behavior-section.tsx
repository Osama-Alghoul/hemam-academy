"use client";

import { useState } from "react";
import { MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteBehaviorIncident,
  type BehaviorIncidentResource,
} from "@/lib/api/resources/behavior-incidents";
import {
  getStudentBehavior,
  type StudentBehaviorReport,
} from "@/lib/api/resources/students";
import type { AcademicTermResource } from "@/lib/api/resources/terms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { BehaviorIncidentFormDialog } from "@/components/attendance/behavior-incident-form-dialog";

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

function formatDateTime(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString("ar") : "-";
}

type DialogState = {
  mode: "create" | "edit";
  incident?: BehaviorIncidentResource;
} | null;

export function StudentBehaviorSection({
  studentId,
  studentName,
  initialBehavior,
  terms,
  canCreate,
  canEdit,
  canDelete,
}: {
  studentId: number;
  studentName: string;
  initialBehavior: StudentBehaviorReport;
  terms: AcademicTermResource[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [behavior, setBehavior] = useState(initialBehavior);
  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<BehaviorIncidentResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function refresh() {
    getStudentBehavior(studentId)
      .then(setBehavior)
      .catch(() => undefined);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteBehaviorIncident(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الملاحظة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الملاحظة السلوكية", type: "success" });
    setDeleteTarget(null);
    refresh();
  }

  const showActions = canEdit || canDelete;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-foreground">السجل السلوكي</h3>
        {canCreate ? (
          <Button size="sm" onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة ملاحظة سلوكية
          </Button>
        ) : null}
      </div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Badge variant="outline">
          إجمالي: {behavior.summary.total_records}
        </Badge>
        <Badge variant="outline">
          إيجابي: {behavior.summary.positive_count}
        </Badge>
        <Badge variant="outline">سلبي: {behavior.summary.negative_count}</Badge>
        <Badge variant="outline">
          تم الحل: {behavior.summary.resolved_count}
        </Badge>
      </div>
      {behavior.incidents.length === 0 ? (
        <p className="text-sm text-muted-foreground">لا يوجد سجلات سلوكية.</p>
      ) : (
        <ul className="space-y-3">
          {behavior.incidents.map((incident) => (
            <li
              key={incident.id}
              className="rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  {incident.title}
                </p>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      incident.type === "positive" ? "default" : "outline"
                    }
                  >
                    {incident.type === "positive" ? "إيجابي" : "سلبي"}
                  </Badge>
                  {showActions ? (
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
                              setDialogState({ mode: "edit", incident })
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
                            onClick={() => setDeleteTarget(incident)}
                          >
                            <Trash2 className="size-4" />
                            حذف
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </div>
              {incident.description ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {incident.description}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-muted-foreground">
                تاريخ الحادثة: {formatDate(incident.incident_date)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                أضافها: {incident.reported_by_user?.name ?? "-"} -{" "}
                {formatDateTime(incident.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <BehaviorIncidentFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.incident?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        incident={dialogState?.incident}
        terms={terms}
        presetStudentId={studentId}
        presetStudentName={studentName}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={refresh}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الملاحظة السلوكية</AlertDialogTitle>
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
