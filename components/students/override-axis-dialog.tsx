"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  overrideStudentProgressionAxis,
  type ProgressionAxis,
  type StudentProgressionSummary,
} from "@/lib/api/resources/student-progression";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const schema = z.object({
  points: z
    .string()
    .trim()
    .min(1, "قيمة النقاط مطلوبة.")
    .refine((v) => /^\d+$/.test(v), "أدخل رقمًا صحيحًا 0 أو أكثر."),
});

type FormValues = z.infer<typeof schema>;

export interface OverrideAxisDialogProps {
  studentId: number;
  axis: ProgressionAxis;
  axisLabel: string;
  currentPoints: number;
  isOverridden: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (summary: StudentProgressionSummary) => void;
}

export function OverrideAxisDialog({
  studentId,
  axis,
  axisLabel,
  currentPoints,
  isOverridden,
  open,
  onOpenChange,
  onSuccess,
}: OverrideAxisDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [isClearing, startClearing] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { points: String(currentPoints) },
  });

  function submit(points: number | null) {
    return overrideStudentProgressionAxis(studentId, axis, points).then(
      (result) => {
        if (!result.success) {
          toast.add({
            title: "تعذر تعديل النقاط",
            description: result.message,
            type: "error",
          });
          return;
        }
        toast.add({
          title:
            points === null
              ? "تم إلغاء التعديل المباشر"
              : "تم تعديل النقاط مباشرة",
          type: "success",
        });
        if (result.data) {
          onSuccess(result.data);
        }
        onOpenChange(false);
      },
    );
  }

  function onSubmit(values: FormValues) {
    startTransition(() => submit(Number(values.points)));
  }

  function handleClearOverride() {
    startClearing(() => submit(null));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          reset({ points: String(currentPoints) });
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>تعديل نقاط {axisLabel} مباشرة</DialogTitle>
          <DialogDescription>
            يستبدل هذا الرقم النهائي للمحور بالكامل، متجاوزًا الحساب الآلي -
            بخلاف &quot;نقاط يدوية&quot; التي تُضاف فوقه.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.points}>
              <FieldLabel htmlFor="override-points">النقاط الجديدة</FieldLabel>
              <Input
                id="override-points"
                type="number"
                min={0}
                aria-invalid={!!errors.points}
                {...register("points")}
              />
              <FieldError
                errors={errors.points ? [errors.points] : undefined}
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-2 flex-wrap">
            {isOverridden ? (
              <Button
                type="button"
                variant="outline"
                disabled={isClearing || isPending}
                onClick={handleClearOverride}
              >
                {isClearing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                إلغاء التعديل (عودة للاحتساب الآلي)
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={isPending || isClearing}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              حفظ
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
