"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, Loader2, Pencil, Trash2 } from "lucide-react";
import {
  deletePointAdjustment,
  listPointAdjustments,
  updatePointAdjustment,
  type ProgressionAxis,
  type StudentPointAdjustmentResource,
} from "@/lib/api/resources/student-progression";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { axisLabels, type PointsStudent } from "./add-points-dialog";

interface EditDraft {
  id: number;
  axis: ProgressionAxis;
  points: string;
  reason: string;
}

export interface PointHistoryDialogProps {
  /** The student whose entries to show; null closes the dialog. */
  student: PointsStudent | null;
  onOpenChange: (open: boolean) => void;
  /** Called after an entry was edited or deleted, so totals can reload. */
  onChanged?: (studentId: number) => void;
}

/**
 * A student's recorded point entries, with edit and delete
 * (student_points.manage: admins, general managers, supervisors). This is
 * how a wrong entry gets fixed, since nobody deducts points.
 */
export function PointHistoryDialog({
  student,
  onOpenChange,
  onChanged,
}: PointHistoryDialogProps) {
  const [entries, setEntries] = useState<StudentPointAdjustmentResource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<StudentPointAdjustmentResource | null>(null);
  const [isPending, startTransition] = useTransition();

  const studentId = student?.id ?? null;

  useEffect(() => {
    setDraft(null);
    setEntries([]);
    setError(null);
    if (studentId === null) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    listPointAdjustments(studentId)
      .then((data) => {
        if (!cancelled) {
          setEntries(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "تعذر تحميل سجل النقاط.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  function startEdit(entry: StudentPointAdjustmentResource) {
    setDraftError(null);
    setDraft({
      id: entry.id,
      axis: entry.axis,
      points: String(entry.points),
      reason: entry.reason,
    });
  }

  function saveEdit() {
    if (!draft || studentId === null) {
      return;
    }
    if (!/^\d+$/.test(draft.points.trim()) || Number(draft.points) < 1) {
      setDraftError("أدخل عددًا صحيحًا أكبر من صفر. لإلغاء القيد احذفه.");
      return;
    }
    if (!draft.reason.trim()) {
      setDraftError("السبب مطلوب.");
      return;
    }
    startTransition(async () => {
      const result = await updatePointAdjustment(draft.id, {
        axis: draft.axis,
        points: Number(draft.points),
        reason: draft.reason.trim(),
      });
      if (!result.success) {
        setDraftError(result.message ?? "تعذر تعديل القيد.");
        return;
      }
      if (result.data) {
        const updated = result.data;
        setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      }
      setDraft(null);
      toast.add({ title: "تم تعديل قيد النقاط", type: "success" });
      onChanged?.(studentId);
    });
  }

  function confirmDelete() {
    if (!deleteTarget || studentId === null) {
      return;
    }
    const target = deleteTarget;
    startTransition(async () => {
      const result = await deletePointAdjustment(target.id);
      if (!result.success) {
        toast.add({
          title: "تعذر حذف القيد",
          description: result.message,
          type: "error",
        });
        return;
      }
      setEntries((prev) => prev.filter((e) => e.id !== target.id));
      setDeleteTarget(null);
      toast.add({ title: "تم حذف قيد النقاط", type: "success" });
      onChanged?.(studentId);
    });
  }

  return (
    <>
      <Dialog open={student !== null} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>سجل النقاط</DialogTitle>
            <DialogDescription>
              {student?.full_name} - عدّل أو احذف أي قيد خاطئ.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="size-4" />
              {error}
            </div>
          ) : entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              لا توجد قيود نقاط لهذا الطالب.
            </p>
          ) : (
            <ul className="space-y-2">
              {entries.map((entry) =>
                draft?.id === entry.id ? (
                  <li key={entry.id} className="space-y-2 rounded-xl border p-3">
                    <div className="flex flex-wrap gap-2">
                      <Select
                        items={axisLabels}
                        value={draft.axis}
                        onValueChange={(v) =>
                          setDraft({ ...draft, axis: v as ProgressionAxis })
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(axisLabels).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={draft.points}
                        onChange={(e) =>
                          setDraft({ ...draft, points: e.target.value })
                        }
                        className="w-24"
                        aria-label="عدد النقاط"
                      />
                      <Input
                        value={draft.reason}
                        onChange={(e) =>
                          setDraft({ ...draft, reason: e.target.value })
                        }
                        className="min-w-40 flex-1"
                        aria-label="السبب"
                      />
                    </div>
                    {draftError ? (
                      <p className="text-sm text-destructive">{draftError}</p>
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => setDraft(null)}
                      >
                        إلغاء
                      </Button>
                      <Button size="sm" disabled={isPending} onClick={saveEdit}>
                        {isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : null}
                        حفظ
                      </Button>
                    </div>
                  </li>
                ) : (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 rounded-xl border p-3"
                  >
                    <span className="min-w-12 text-center font-bold text-primary">
                      {entry.points > 0 ? `+${entry.points}` : entry.points}
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-semibold text-foreground">
                        {axisLabels[entry.axis]} - {entry.reason}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.created_by_user?.name ?? "النظام"}
                        {entry.created_at
                          ? ` - ${new Date(entry.created_at).toLocaleDateString("ar")}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => startEdit(entry)}
                      aria-label="تعديل"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => setDeleteTarget(entry)}
                      aria-label="حذف"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </li>
                ),
              )}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف قيد النقاط</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `سيُحذف قيد ${deleteTarget.points} نقطة (${axisLabels[deleteTarget.axis]}) نهائيًا وينقص رصيد الطالب بقيمته.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isPending}
              onClick={confirmDelete}
            >
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
