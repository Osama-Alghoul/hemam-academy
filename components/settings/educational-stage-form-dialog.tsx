"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createEducationalStage,
  updateEducationalStage,
  type EducationalStageResource,
  type StoreEducationalStageRequest,
  type UpdateEducationalStageRequest,
} from "@/lib/api/resources/educational-stages";
import {
  listQuranPaths,
  type QuranPathResource,
} from "@/lib/api/resources/quran-paths";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const allowedGenderLabels: Record<string, string> = {
  all: "الكل",
  male_only: "ذكور فقط",
  female_only: "إناث فقط",
};

const schema = z
  .object({
    code: z.string().trim().optional(),
    name: z.string().trim().min(1, "اسم الفئة مطلوب."),
    min_age: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || (/^\d+$/.test(v) && Number(v) >= 1), "يجب أن يكون رقمًا صحيحًا 1 أو أكثر."),
    max_age: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || (/^\d+$/.test(v) && Number(v) >= 1), "يجب أن يكون رقمًا صحيحًا 1 أو أكثر."),
    allowed_gender: z.enum(["all", "male_only", "female_only"]),
    // "none" = students of this stage pick their own path.
    default_quran_path: z.string(),
    description: z.string().trim().optional(),
    order: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^\d+$/.test(v), "يجب أن يكون رقمًا صحيحًا."),
    is_active: z.boolean(),
    female_managed: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (
      values.min_age &&
      values.max_age &&
      Number(values.max_age) < Number(values.min_age)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["max_age"],
        message: "العمر الأقصى يجب أن يكون أكبر من أو يساوي العمر الأدنى.",
      });
    }
  });

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(stage?: EducationalStageResource): FormValues {
  return {
    code: stage?.code ?? "",
    name: stage?.name ?? "",
    min_age: stage?.min_age != null ? String(stage.min_age) : "",
    max_age: stage?.max_age != null ? String(stage.max_age) : "",
    allowed_gender: stage?.allowed_gender ?? "all",
    default_quran_path: stage?.default_quran_path ?? "none",
    description: stage?.description ?? "",
    order: stage?.order != null ? String(stage.order) : "",
    is_active: stage?.is_active ?? true,
    female_managed: stage?.female_managed ?? false,
  };
}

export interface EducationalStageFormDialogProps {
  mode: "create" | "edit";
  stage?: EducationalStageResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EducationalStageFormDialog({
  mode,
  stage,
  open,
  onOpenChange,
  onSuccess,
}: EducationalStageFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [paths, setPaths] = useState<QuranPathResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listQuranPaths()
      .then(setPaths)
      .catch(() => setPaths([]));
  }, [open]);

  const pathItems = useMemo(() => {
    const items: Record<string, string> = {
      none: "بدون (يُختار لكل طالب)",
      ...Object.fromEntries(paths.map((p) => [p.key, p.name])),
    };
    const current = stage?.default_quran_path;
    if (current && !(current in items)) {
      items[current] = current;
    }
    return items;
  }, [paths, stage]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(stage),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(stage));
    }
  }, [open, stage, reset]);

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        code: values.code || null,
        name: values.name,
        min_age: values.min_age ? Number(values.min_age) : null,
        max_age: values.max_age ? Number(values.max_age) : null,
        allowed_gender: values.allowed_gender,
        default_quran_path:
          values.default_quran_path === "none"
            ? null
            : values.default_quran_path,
        description: values.description || null,
        order: values.order ? Number(values.order) : null,
        is_active: values.is_active,
        female_managed: values.female_managed,
      };

      const result =
        mode === "create"
          ? await createEducationalStage(
              payload satisfies StoreEducationalStageRequest,
            )
          : await updateEducationalStage(
              stage!.id,
              payload satisfies UpdateEducationalStageRequest,
            );

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "code",
          "name",
          "min_age",
          "max_age",
          "allowed_gender",
          "default_quran_path",
          "description",
          "order",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة الفئة" : "تعذر تحديث الفئة",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة الفئة" : "تم تحديث الفئة",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "إضافة فئة" : "تعديل الفئة"}</DialogTitle>
          <DialogDescription>
            {mode === "create" ? "أدخل بيانات الفئة الجديدة." : "حدّث بيانات الفئة."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="stage-name">الاسم</FieldLabel>
                <Input id="stage-name" aria-invalid={!!errors.name} {...register("name")} />
                <FieldError errors={errors.name ? [errors.name] : undefined} />
              </Field>
              <Field data-invalid={!!errors.code}>
                <FieldLabel htmlFor="stage-code">الرمز (اختياري)</FieldLabel>
                <Input id="stage-code" aria-invalid={!!errors.code} {...register("code")} />
                <FieldError errors={errors.code ? [errors.code] : undefined} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.min_age}>
                <FieldLabel htmlFor="stage-min-age">العمر الأدنى (اختياري)</FieldLabel>
                <Input
                  id="stage-min-age"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.min_age}
                  {...register("min_age")}
                />
                <FieldError errors={errors.min_age ? [errors.min_age] : undefined} />
              </Field>
              <Field data-invalid={!!errors.max_age}>
                <FieldLabel htmlFor="stage-max-age">العمر الأقصى (اختياري)</FieldLabel>
                <Input
                  id="stage-max-age"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.max_age}
                  {...register("max_age")}
                />
                <FieldError errors={errors.max_age ? [errors.max_age] : undefined} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.allowed_gender}>
                <FieldLabel>الجنس المسموح</FieldLabel>
                <Controller
                  control={control}
                  name="allowed_gender"
                  render={({ field }) => (
                    <Select
                      items={allowedGenderLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(allowedGenderLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.allowed_gender ? [errors.allowed_gender] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.order}>
                <FieldLabel htmlFor="stage-order">ترتيب العرض (اختياري)</FieldLabel>
                <Input
                  id="stage-order"
                  type="number"
                  min={0}
                  aria-invalid={!!errors.order}
                  {...register("order")}
                />
                <FieldError errors={errors.order ? [errors.order] : undefined} />
              </Field>
            </div>

            <Field data-invalid={!!errors.default_quran_path}>
              <FieldLabel>المسار القرآني الثابت (اختياري)</FieldLabel>
              <Controller
                control={control}
                name="default_quran_path"
                render={({ field }) => (
                  <Select
                    items={pathItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(pathItems).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldDescription>
                عند تحديده يُسجَّل جميع طلاب الفئة على هذا المسار تلقائيًا، ولا يُطلب في نموذج الطالب أو ملف الاستيراد.
              </FieldDescription>
              <FieldError
                errors={
                  errors.default_quran_path
                    ? [errors.default_quran_path]
                    : undefined
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="stage-description">الوصف (اختياري)</FieldLabel>
              <Textarea id="stage-description" rows={2} {...register("description")} />
            </Field>

            <Field className="rounded-lg border border-border p-3">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
                فئة نشطة (تظهر في قوائم الاختيار)
              </label>
            </Field>

            <Field className="rounded-lg border border-border p-3">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <Controller
                  control={control}
                  name="female_managed"
                  render={({ field }) => (
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
                تُدار من قسم الإناث (ذكوراً وإناثاً، مثل القائد الصغير)
              </label>
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جاري الحفظ...
                </>
              ) : mode === "create" ? (
                "إضافة"
              ) : (
                "حفظ التغييرات"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
