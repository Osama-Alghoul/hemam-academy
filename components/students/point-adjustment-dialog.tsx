"use client";

import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  addPointAdjustment,
  type ProgressionAxis,
  type StorePointAdjustmentRequest,
  type StudentProgressionSummary,
} from "@/lib/api/resources/student-progression";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const axisLabels: Record<ProgressionAxis, string> = {
  learner: "محور المتعلم",
  maher: "محور الماهر",
  initiator: "محور المبادِر",
};

const schema = z.object({
  axis: z.enum(["learner", "maher", "initiator"]),
  points: z
    .string()
    .trim()
    .min(1, "قيمة النقاط مطلوبة.")
    .refine(
      (v) => /^-?\d+$/.test(v) && Number(v) !== 0,
      "أدخل رقمًا صحيحًا غير صفري (سالب للخصم، موجب للإضافة).",
    ),
  reason: z.string().trim().min(1, "سبب التعديل مطلوب."),
});

type FormValues = z.infer<typeof schema>;

export interface PointAdjustmentDialogProps {
  studentId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (summary: StudentProgressionSummary) => void;
}

export function PointAdjustmentDialog({
  studentId,
  open,
  onOpenChange,
  onSuccess,
}: PointAdjustmentDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { axis: "learner", points: "", reason: "" },
  });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = await addPointAdjustment(studentId, {
        axis: values.axis,
        points: Number(values.points),
        reason: values.reason,
      } satisfies StorePointAdjustmentRequest);

      if (!result.success) {
        toast.add({
          title: "تعذر تسجيل تعديل النقاط",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم تسجيل تعديل النقاط", type: "success" });
      if (result.data) {
        onSuccess(result.data);
      }
      reset({ axis: "learner", points: "", reason: "" });
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>إضافة نقاط يدوية</DialogTitle>
          <DialogDescription>
            تُضاف فوق النقاط المحسوبة آليًا لهذا المحور، ولا تستبدلها - أدخل
            سببًا واضحًا لتوثيق التعديل.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.axis}>
              <FieldLabel>المحور</FieldLabel>
              <Controller
                control={control}
                name="axis"
                render={({ field }) => (
                  <Select
                    items={axisLabels}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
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
                )}
              />
            </Field>

            <Field data-invalid={!!errors.points}>
              <FieldLabel htmlFor="adj-points">
                قيمة النقاط (سالبة للخصم)
              </FieldLabel>
              <Input
                id="adj-points"
                type="number"
                placeholder="مثال: 15 أو -10"
                aria-invalid={!!errors.points}
                {...register("points")}
              />
              <FieldError
                errors={errors.points ? [errors.points] : undefined}
              />
            </Field>

            <Field data-invalid={!!errors.reason}>
              <FieldLabel htmlFor="adj-reason">سبب التعديل</FieldLabel>
              <Textarea
                id="adj-reason"
                rows={3}
                aria-invalid={!!errors.reason}
                {...register("reason")}
              />
              <FieldError
                errors={errors.reason ? [errors.reason] : undefined}
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              حفظ التعديل
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
