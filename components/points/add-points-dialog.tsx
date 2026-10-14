"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import {
  addPointAdjustment,
  getStudentProgression,
  type ProgressionAxis,
  type StudentProgressionSummary,
} from "@/lib/api/resources/student-progression";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const axisLabels: Record<ProgressionAxis, string> = {
  learner: "المتعلم",
  maher: "الماهر",
  initiator: "المبادِر",
};

const axisKeys: Record<ProgressionAxis, keyof StudentProgressionSummary> = {
  learner: "learner_axis",
  maher: "maher_axis",
  initiator: "initiator_axis",
};

const quickAmounts = [5, 10, 20, 50];

const suggestedReasons: Record<Mode, string[]> = {
  add: [
    "مشاركة متميزة",
    "حفظ متقن",
    "سلوك إيجابي",
    "مبادرة",
    "التزام وانضباط",
  ],
  remove: [
    "سلوك سلبي",
    "غياب متكرر",
    "عدم الالتزام",
    "تصحيح إضافة خاطئة",
  ],
};

type Mode = "add" | "remove";

export interface PointsStudent {
  id: number;
  full_name: string;
}

export interface AddPointsDialogProps {
  /** Students to award; an empty list closes the dialog. */
  students: PointsStudent[];
  onOpenChange: (open: boolean) => void;
  /** Called after a save with the ids that got the change. */
  onAdded?: (studentIds: number[]) => void;
}

/**
 * Add points for one student or several at once. Removing is offered only to
 * student_points.adjust holders (super_admin); the BE refuses a negative
 * value from anyone else.
 */
export function AddPointsDialog({
  students,
  onOpenChange,
  onAdded,
}: AddPointsDialogProps) {
  const { user } = useUser();
  const canRemove =
    user?.permissions.includes("student_points.adjust") ?? false;
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<Mode>("add");
  const [axis, setAxis] = useState<ProgressionAxis>("learner");
  const [points, setPoints] = useState("10");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ points?: string; reason?: string }>(
    {},
  );
  // Current balance, single-student only (one extra request).
  const [summary, setSummary] = useState<StudentProgressionSummary | null>(
    null,
  );

  const singleId = students.length === 1 ? students[0].id : null;
  useEffect(() => {
    setSummary(null);
    if (singleId === null) {
      return;
    }
    let cancelled = false;
    getStudentProgression(singleId)
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
        }
      })
      .catch(() => {
        // the balance is a nicety; the form works without it
      });
    return () => {
      cancelled = true;
    };
  }, [singleId]);

  function balanceOf(key: ProgressionAxis): number | null {
    if (!summary) {
      return null;
    }
    const axisData = summary[axisKeys[key]] as { points: number };
    return axisData.points;
  }

  function reset() {
    setMode("add");
    setAxis("learner");
    setPoints("10");
    setReason("");
    setErrors({});
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      reset();
    }
    onOpenChange(open);
  }

  function changeMode(next: Mode) {
    setMode(next);
    // a reason chip from the other mode makes no sense any more
    if (suggestedReasons[mode].includes(reason)) {
      setReason("");
    }
  }

  const amountValid = /^\d+$/.test(points.trim()) && Number(points) > 0;
  const currentBalance = balanceOf(axis);
  const exceedsBalance =
    mode === "remove" &&
    amountValid &&
    currentBalance !== null &&
    Number(points) > currentBalance;

  function handleSubmit() {
    if (students.length === 0) {
      return;
    }
    const nextErrors: typeof errors = {};
    if (!amountValid) {
      nextErrors.points = "أدخل عددًا صحيحًا أكبر من صفر.";
    }
    if (!reason.trim()) {
      nextErrors.reason =
        mode === "add"
          ? "اكتب سبب الإضافة أو اختر أحد الأسباب المقترحة."
          : "اكتب سبب الخصم أو اختر أحد الأسباب المقترحة.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const amount = Number(points);
    const removing = mode === "remove" && canRemove;
    const input = {
      axis,
      points: removing ? -amount : amount,
      reason: reason.trim(),
    };
    startTransition(async () => {
      // One request per student; the BE has no bulk endpoint.
      const results = await Promise.all(
        students.map((s) => addPointAdjustment(s.id, input)),
      );
      const added = students.filter((_, i) => results[i].success);
      const failed = results.filter((r) => !r.success);
      const verb = removing ? "خصم" : "إضافة";

      if (added.length > 0) {
        toast.add({
          title: `تم ${verb} ${amount} نقطة`,
          description:
            added.length === 1
              ? `${added[0].full_name} - محور ${axisLabels[axis]}`
              : `${added.length} طلاب - محور ${axisLabels[axis]}`,
          type: "success",
        });
        onAdded?.(added.map((s) => s.id));
      }
      if (failed.length > 0) {
        toast.add({
          title:
            failed.length === students.length
              ? `تعذر ${verb} النقاط`
              : `تعذر ال${verb} لـ ${failed.length} من الطلاب`,
          description: failed[0].message,
          type: "error",
        });
        // Nothing saved: keep the form open to retry. A partial save
        // closes it, so a retry can't apply the change twice to the saved
        // students; the caller keeps only the failed ones selected.
        if (added.length === 0) {
          return;
        }
      }
      handleOpenChange(false);
    });
  }

  const removing = mode === "remove";

  return (
    <Dialog open={students.length > 0} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{removing ? "خصم نقاط" : "إضافة نقاط"}</DialogTitle>
          <DialogDescription>
            {students.length === 1
              ? students[0].full_name
              : `${students.length} طلاب محددين`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {canRemove ? (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <Button
                type="button"
                size="sm"
                variant={removing ? "ghost" : "default"}
                onClick={() => changeMode("add")}
              >
                <Plus className="size-4" />
                إضافة
              </Button>
              <Button
                type="button"
                size="sm"
                variant={removing ? "destructive" : "ghost"}
                onClick={() => changeMode("remove")}
              >
                <Minus className="size-4" />
                خصم
              </Button>
            </div>
          ) : null}

          <Field>
            <FieldLabel>المحور</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(axisLabels) as ProgressionAxis[]).map((key) => {
                const balance = balanceOf(key);
                return (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={axis === key ? "default" : "outline"}
                    onClick={() => setAxis(key)}
                  >
                    {axisLabels[key]}
                    {balance !== null ? (
                      <span className="text-xs opacity-75">· {balance}</span>
                    ) : null}
                  </Button>
                );
              })}
            </div>
            {summary ? (
              <FieldDescription>الرقم بجانب كل محور هو رصيد الطالب الحالي.</FieldDescription>
            ) : null}
          </Field>

          <Field data-invalid={!!errors.points}>
            <FieldLabel htmlFor="add-points-amount">
              عدد النقاط{students.length > 1 ? " لكل طالب" : ""}
            </FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {quickAmounts.map((amount) => (
                <Button
                  key={amount}
                  type="button"
                  size="sm"
                  variant={points === String(amount) ? "default" : "outline"}
                  onClick={() => setPoints(String(amount))}
                >
                  {removing ? "−" : "+"}
                  {amount}
                </Button>
              ))}
              <Input
                id="add-points-amount"
                type="number"
                min={1}
                inputMode="numeric"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-24"
                aria-invalid={!!errors.points}
              />
            </div>
            {exceedsBalance ? (
              <FieldDescription className="text-amber-600">
                الرصيد الحالي {currentBalance} نقطة، ولن ينزل رصيد المحور عن صفر.
              </FieldDescription>
            ) : null}
            <FieldError
              errors={errors.points ? [{ message: errors.points }] : undefined}
            />
          </Field>

          <Field data-invalid={!!errors.reason}>
            <FieldLabel htmlFor="add-points-reason">السبب</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {suggestedReasons[mode].map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => setReason(text)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition-colors",
                    reason === text
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {text}
                </button>
              ))}
            </div>
            <Textarea
              id="add-points-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={removing ? "سبب الخصم" : "سبب الإضافة"}
              aria-invalid={!!errors.reason}
            />
            <FieldError
              errors={errors.reason ? [{ message: errors.reason }] : undefined}
            />
          </Field>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant={removing ? "destructive" : "default"}
            disabled={isPending}
            onClick={handleSubmit}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {removing ? "خصم" : "إضافة"}{" "}
            {amountValid ? `${Number(points)} نقطة` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
