"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createStaffEvaluation,
  type StoreStaffEvaluationRequest,
} from "@/lib/api/resources/staff-evaluations";
import { listUsers } from "@/lib/api/resources/users";
import type { UserResource } from "@/lib/auth";
import { listTerms, type AcademicTermResource } from "@/lib/api/resources/terms";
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

const schema = z.object({
  evaluated_user_id: z.string().trim().min(1, "اختر عضو الكادر المُقيَّم."),
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  evaluation_date: z.string().trim().min(1, "تاريخ التقييم مطلوب."),
  quality_score: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100),
      "الدرجة يجب أن تكون رقمًا من 1 إلى 100.",
    ),
  commitment_score: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100),
      "الدرجة يجب أن تكون رقمًا من 1 إلى 100.",
    ),
  notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

export interface StaffEvaluationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  /** Which role(s) populate the "عضو الكادر" picker, e.g. ["group_guide","sports_officer"] or ["quran_teacher"]. */
  roles: string[];
  title: string;
}

export function StaffEvaluationFormDialog({
  open,
  onOpenChange,
  onSuccess,
  roles,
  title,
}: StaffEvaluationFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [staff, setStaff] = useState<UserResource[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    Promise.all(roles.map((role) => listUsers({ role, per_page: 100 })))
      .then((results) => setStaff(results.flatMap((r) => r.items)))
      .catch(() => setStaff([]));
  }, [open, roles]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      evaluated_user_id: "",
      academic_term_id: "",
      evaluation_date: new Date().toISOString().slice(0, 10),
      quality_score: "",
      commitment_score: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        evaluated_user_id: "",
        academic_term_id: "",
        evaluation_date: new Date().toISOString().slice(0, 10),
        quality_score: "",
        commitment_score: "",
        notes: "",
      });
    }
  }, [open, reset]);

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = await createStaffEvaluation({
        evaluated_user_id: Number(values.evaluated_user_id),
        academic_term_id: Number(values.academic_term_id),
        evaluation_date: values.evaluation_date,
        quality_score: values.quality_score ? Number(values.quality_score) : null,
        commitment_score: values.commitment_score
          ? Number(values.commitment_score)
          : null,
        notes: values.notes || null,
      } satisfies StoreStaffEvaluationRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "evaluated_user_id",
          "academic_term_id",
          "evaluation_date",
          "quality_score",
          "commitment_score",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: "تعذر تسجيل التقييم",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم تسجيل تقييم عضو الكادر", type: "success" });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            أدخل التقييم الميداني لعضو الكادر.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.evaluated_user_id}>
              <FieldLabel>عضو الكادر</FieldLabel>
              <Controller
                control={control}
                name="evaluated_user_id"
                render={({ field }) => (
                  <Select
                    items={Object.fromEntries(
                      staff.map((s) => [String(s.id), s.name]),
                    )}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="اختر عضو الكادر" />
                    </SelectTrigger>
                    <SelectContent>
                      {staff.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError
                errors={
                  errors.evaluated_user_id
                    ? [errors.evaluated_user_id]
                    : undefined
                }
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.academic_term_id}>
                <FieldLabel>الفصل الدراسي</FieldLabel>
                <Controller
                  control={control}
                  name="academic_term_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        terms.map((t) => [String(t.id), t.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر الفصل" />
                      </SelectTrigger>
                      <SelectContent>
                        {terms.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={
                    errors.academic_term_id
                      ? [errors.academic_term_id]
                      : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.evaluation_date}>
                <FieldLabel htmlFor="eval-date">تاريخ التقييم</FieldLabel>
                <Input
                  id="eval-date"
                  type="date"
                  aria-invalid={!!errors.evaluation_date}
                  {...register("evaluation_date")}
                />
                <FieldError
                  errors={
                    errors.evaluation_date ? [errors.evaluation_date] : undefined
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.quality_score}>
                <FieldLabel htmlFor="eval-quality">
                  جودة الأداء/التقديم (اختياري)
                </FieldLabel>
                <Input
                  id="eval-quality"
                  type="number"
                  min={1}
                  max={100}
                  placeholder="0-100"
                  aria-invalid={!!errors.quality_score}
                  {...register("quality_score")}
                />
                <FieldError
                  errors={
                    errors.quality_score ? [errors.quality_score] : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.commitment_score}>
                <FieldLabel htmlFor="eval-commitment">
                  الالتزام بالبرنامج الزمني (اختياري)
                </FieldLabel>
                <Input
                  id="eval-commitment"
                  type="number"
                  min={1}
                  max={100}
                  placeholder="0-100"
                  aria-invalid={!!errors.commitment_score}
                  {...register("commitment_score")}
                />
                <FieldError
                  errors={
                    errors.commitment_score
                      ? [errors.commitment_score]
                      : undefined
                  }
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="eval-notes">ملاحظات (اختياري)</FieldLabel>
              <Textarea id="eval-notes" rows={3} {...register("notes")} />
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
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جاري الحفظ...
                </>
              ) : (
                "حفظ التقييم"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
