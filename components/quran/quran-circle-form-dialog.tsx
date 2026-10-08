"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createQuranCircle,
  updateQuranCircle,
  type QuranCircleDayOfWeek,
  type QuranCircleResource,
  type StoreQuranCircleRequest,
  type UpdateQuranCircleRequest,
} from "@/lib/api/resources/quran-circles";
import {
  listQuranPaths,
  type QuranPathResource,
} from "@/lib/api/resources/quran-paths";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { listUsers } from "@/lib/api/resources/users";
import type { UserResource } from "@/lib/auth";
import {
  defaultGender,
  restrictGenderLabels,
  staffFitsGender,
} from "@/lib/gender";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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

const dayOfWeekLabels: Record<QuranCircleDayOfWeek, string> = {
  saturday: "السبت",
  sunday: "الأحد",
  monday: "الإثنين",
  tuesday: "الثلاثاء",
  wednesday: "الأربعاء",
  thursday: "الخميس",
  friday: "الجمعة",
};

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

const schema = z.object({
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  teacher_id: z.string().trim().optional(),
  name: z.string().trim().min(1, "اسم الحلقة مطلوب."),
  gender: z.enum(["male", "female", "mixed"]),
  quran_path: z.string().trim().optional(),
  description: z.string().trim().optional(),
  max_capacity: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1),
      "السعة يجب أن تكون رقمًا صحيحًا 1 أو أكثر.",
    ),
  default_day_of_week: z.enum([
    "saturday",
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ]),
  default_time: z.string().trim().optional(),
  is_active: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(
  circle?: QuranCircleResource,
  user?: UserResource | null,
): FormValues {
  return {
    academic_term_id: circle?.academic_term_id
      ? String(circle.academic_term_id)
      : "",
    teacher_id: circle?.teacher_id ? String(circle.teacher_id) : "",
    name: circle?.name ?? "",
    gender: circle?.gender ?? defaultGender(user, "male"),
    quran_path: circle?.quran_path ?? "",
    description: circle?.description ?? "",
    max_capacity: circle?.max_capacity ? String(circle.max_capacity) : "",
    default_day_of_week: circle?.default_day_of_week ?? "friday",
    default_time: circle?.default_time ?? "",
    is_active: circle?.is_active ?? true,
  };
}

export interface QuranCircleFormDialogProps {
  mode: "create" | "edit";
  circle?: QuranCircleResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function QuranCircleFormDialog({
  mode,
  circle,
  open,
  onOpenChange,
  onSuccess,
}: QuranCircleFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [paths, setPaths] = useState<QuranPathResource[]>([]);
  const [teachers, setTeachers] = useState<UserResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    listQuranPaths()
      .then(setPaths)
      .catch(() => setPaths([]));
    listUsers({ role: "quran_teacher", per_page: 100 })
      .then((r) => setTeachers(r.items))
      .catch(() => setTeachers([]));
  }, [open]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(circle, user),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(circle, user));
    }
  }, [open, circle, user, reset]);

  // Male/female separation (lib/gender.ts): only the viewer's own gender
  // (+ mixed), and only staff who fit the selected gender.
  const genderValue = watch("gender");
  const genderOptions = restrictGenderLabels(
    genderLabels,
    user,
    circle?.gender,
  );
  const fittingTeachers = teachers.filter(
    (u) =>
      staffFitsGender(u.gender, genderValue) ||
      u.id === circle?.teacher_id,
  );

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        academic_term_id: Number(values.academic_term_id),
        teacher_id: values.teacher_id ? Number(values.teacher_id) : null,
        name: values.name,
        gender: values.gender,
        quran_path: values.quran_path || null,
        description: values.description || null,
        max_capacity: values.max_capacity
          ? Number(values.max_capacity)
          : undefined,
        default_day_of_week: values.default_day_of_week,
        default_time: values.default_time || null,
        is_active: values.is_active,
      };

      const result =
        mode === "create"
          ? await createQuranCircle(payload satisfies StoreQuranCircleRequest)
          : await updateQuranCircle(
              circle!.id,
              payload satisfies UpdateQuranCircleRequest,
            );

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "teacher_id",
          "name",
          "gender",
          "quran_path",
          "max_capacity",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة الحلقة" : "تعذر تحديث الحلقة",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة الحلقة" : "تم تحديث الحلقة",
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
          <DialogTitle>
            {mode === "create" ? "إضافة حلقة قرآنية" : "تعديل الحلقة القرآنية"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات الحلقة الجديدة."
              : "حدّث بيانات الحلقة."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="circle-name">اسم الحلقة</FieldLabel>
              <Input
                id="circle-name"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError errors={errors.name ? [errors.name] : undefined} />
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
              <Field>
                <FieldLabel>المعلم</FieldLabel>
                <Controller
                  control={control}
                  name="teacher_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        fittingTeachers.map((t) => [String(t.id), t.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="بدون معلم" />
                      </SelectTrigger>
                      <SelectContent>
                        {fittingTeachers.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.teacher_id ? [errors.teacher_id] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.gender}>
                <FieldLabel>الجنس</FieldLabel>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select
                      items={genderOptions}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(genderOptions).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.gender ? [errors.gender] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.max_capacity}>
                <FieldLabel htmlFor="circle-capacity">السعة القصوى</FieldLabel>
                <Input
                  id="circle-capacity"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.max_capacity}
                  {...register("max_capacity")}
                />
                <FieldError
                  errors={
                    errors.max_capacity ? [errors.max_capacity] : undefined
                  }
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>المسار القرآني</FieldLabel>
              <Controller
                control={control}
                name="quran_path"
                render={({ field }) => (
                  <Select
                    items={Object.fromEntries(
                      paths.map((p) => [p.key, p.name]),
                    )}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="اختر المسار" />
                    </SelectTrigger>
                    <SelectContent>
                      {paths.map((p) => (
                        <SelectItem key={p.id} value={p.key}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>يوم اللقاء الأسبوعي الافتراضي</FieldLabel>
                <Controller
                  control={control}
                  name="default_day_of_week"
                  render={({ field }) => (
                    <Select
                      items={dayOfWeekLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(dayOfWeekLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="circle-time">
                  الوقت الافتراضي (اختياري)
                </FieldLabel>
                <Input
                  id="circle-time"
                  type="time"
                  {...register("default_time")}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="circle-description">الوصف</FieldLabel>
              <Textarea
                id="circle-description"
                rows={3}
                {...register("description")}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="items-center justify-between"
            >
              <FieldLabel htmlFor="circle-is-active">مفعّلة</FieldLabel>
              <Controller
                control={control}
                name="is_active"
                render={({ field }) => (
                  <Switch
                    dir="ltr"
                    id="circle-is-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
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
