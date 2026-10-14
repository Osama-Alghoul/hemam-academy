"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import {
  addPointAdjustment,
  type ProgressionAxis,
} from "@/lib/api/resources/student-progression";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const axisLabels: Record<ProgressionAxis, string> = {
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

export interface QuickAddPointsDialogProps {
  student: { id: number; full_name: string } | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * One-tap "إضافة نقاط" from the students list. Add-only on purpose: the BE
 * refuses a negative value for anyone without student_points.adjust, and
 * deducting stays in the admin's PointAdjustmentDialog on the profile.
 */
export function QuickAddPointsDialog({
  student,
  onOpenChange,
}: QuickAddPointsDialogProps) {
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

  function handleSubmit() {
    if (!student) {
      return;
    }
    const nextErrors: typeof errors = {};
    if (!/^\d+$/.test(points.trim()) || Number(points) <= 0) {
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
    startTransition(async () => {
      const result = await addPointAdjustment(student.id, {
        axis,
        points: amount,
        reason: reason.trim(),
      });
      if (!result.success) {
        toast.add({
          title: "تعذر إضافة النقاط",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({
        title: `تمت إضافة ${amount} نقطة`,
        description: `${student.full_name} - محور ${axisLabels[axis]}`,
        type: "success",
      });
      handleOpenChange(false);
    });
  }

  return (
    <Dialog open={student !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>إضافة نقاط</DialogTitle>
          <DialogDescription>{student?.full_name}</DialogDescription>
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
            <FieldLabel htmlFor="quick-points">عدد النقاط</FieldLabel>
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
                id="quick-points"
                type="number"
                min={1}
                inputMode="numeric"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-24"
                aria-invalid={!!errors.points}
              />
            </div>
            <FieldError
              errors={errors.points ? [{ message: errors.points }] : undefined}
            />
          </Field>

          <Field data-invalid={!!errors.reason}>
            <FieldLabel htmlFor="quick-reason">السبب</FieldLabel>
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
              id="quick-reason"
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
            إضافة {/^\d+$/.test(points.trim()) ? `${Number(points)} نقطة` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
