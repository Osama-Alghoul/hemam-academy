"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import {
  addPointAdjustment,
  type ProgressionAxis,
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

export const axisLabels: Record<ProgressionAxis, string> = {
  learner: "المتعلم",
  maher: "الماهر",
  initiator: "المبادِر",
};

const quickAmounts = [5, 10, 20, 50];

const suggestedReasons = [
  "مشاركة متميزة",
  "حفظ متقن",
  "سلوك إيجابي",
  "مبادرة",
  "التزام وانضباط",
];

export interface PointsStudent {
  id: number;
  full_name: string;
}

export interface AddPointsDialogProps {
  /** Students to award; an empty list closes the dialog. */
  students: PointsStudent[];
  onOpenChange: (open: boolean) => void;
  /** Called after a save with the ids that got the points. */
  onAdded?: (studentIds: number[]) => void;
}

/**
 * Add points for one student or several at once. Nobody deducts points:
 * a wrong entry is fixed by editing or deleting it (PointHistoryDialog,
 * student_points.manage).
 */
export function AddPointsDialog({
  students,
  onOpenChange,
  onAdded,
}: AddPointsDialogProps) {
  const { user } = useUser();
  const canManage =
    user?.permissions.includes("student_points.manage") ?? false;
  const [isPending, startTransition] = useTransition();
  const [axis, setAxis] = useState<ProgressionAxis>("learner");
  const [points, setPoints] = useState("10");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ points?: string; reason?: string }>(
    {},
  );

  function reset() {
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

  const amountValid = /^\d+$/.test(points.trim()) && Number(points) > 0;

  function handleSubmit() {
    if (students.length === 0) {
      return;
    }
    const nextErrors: typeof errors = {};
    if (!amountValid) {
      nextErrors.points = "أدخل عددًا صحيحًا أكبر من صفر.";
    }
    if (!reason.trim()) {
      nextErrors.reason = "اكتب سبب الإضافة أو اختر أحد الأسباب المقترحة.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const amount = Number(points);
    const input = { axis, points: amount, reason: reason.trim() };
    startTransition(async () => {
      // One request per student; the BE has no bulk endpoint.
      const results = await Promise.all(
        students.map((s) => addPointAdjustment(s.id, input)),
      );
      const added = students.filter((_, i) => results[i].success);
      const failed = results.filter((r) => !r.success);

      if (added.length > 0) {
        toast.add({
          title: `تمت إضافة ${amount} نقطة`,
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
              ? "تعذر إضافة النقاط"
              : `تعذرت الإضافة لـ ${failed.length} من الطلاب`,
          description: failed[0].message,
          type: "error",
        });
        // Nothing saved: keep the form open to retry. A partial save
        // closes it, so a retry can't award the saved students twice;
        // the caller keeps only the failed ones selected.
        if (added.length === 0) {
          return;
        }
      }
      handleOpenChange(false);
    });
  }

  return (
    <Dialog open={students.length > 0} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>إضافة نقاط</DialogTitle>
          <DialogDescription>
            {students.length === 1
              ? students[0].full_name
              : `${students.length} طلاب محددين`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field>
            <FieldLabel>المحور</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(axisLabels) as ProgressionAxis[]).map((key) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={axis === key ? "default" : "outline"}
                  onClick={() => setAxis(key)}
                >
                  {axisLabels[key]}
                </Button>
              ))}
            </div>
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
                  +{amount}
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
            {canManage ? null : (
              <FieldDescription>
                أخطأت في العدد؟ تواصل مع الإدارة أو المشرف لتعديل القيد.
              </FieldDescription>
            )}
            <FieldError
              errors={errors.points ? [{ message: errors.points }] : undefined}
            />
          </Field>

          <Field data-invalid={!!errors.reason}>
            <FieldLabel htmlFor="add-points-reason">السبب</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {suggestedReasons.map((text) => (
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
              placeholder="سبب الإضافة"
              aria-invalid={!!errors.reason}
            />
            <FieldError
              errors={errors.reason ? [{ message: errors.reason }] : undefined}
            />
          </Field>
        </div>

        <DialogFooter>
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            إضافة {amountValid ? `${Number(points)} نقطة` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
