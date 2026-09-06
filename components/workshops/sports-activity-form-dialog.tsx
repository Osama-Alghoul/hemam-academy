"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createSportsActivity,
  updateSportsActivity,
  type SportsActivityResource,
  type SportsActivityStatus,
  type StoreSportsActivityRequest,
  type UpdateSportsActivityRequest,
} from "@/lib/api/resources/sports-activities";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { listUsers } from "@/lib/api/resources/users";
import type { UserResource } from "@/lib/auth";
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

const statusLabels: Record<SportsActivityStatus, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

const schema = z.object({
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  title: z.string().trim().min(1, "عنوان النشاط مطلوب."),
  description: z.string().trim().optional(),
  activity_type: z.string().trim().optional(),
  activity_date: z.string().trim().min(1, "تاريخ النشاط مطلوب."),
  location: z.string().trim().optional(),
  coach_id: z.string().trim().optional(),
  status: z.enum(["scheduled", "completed", "cancelled"]),
});

type FormValues = z.infer<typeof schema>;

export interface SportsActivityFormDialogProps {
  mode: "create" | "edit";
  activity?: SportsActivityResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function SportsActivityFormDialog({
  mode,
  activity,
  open,
  onOpenChange,
  onSuccess,
}: SportsActivityFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [coaches, setCoaches] = useState<UserResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    listUsers({ role: "sports_officer", per_page: 100 })
      .then((r) => setCoaches(r.items))
      .catch(() => setCoaches([]));
  }, [open]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      academic_term_id: activity?.academic_term_id
        ? String(activity.academic_term_id)
        : "",
      title: activity?.title ?? "",
      description: activity?.description ?? "",
      activity_type: activity?.activity_type ?? "",
      activity_date: activity?.activity_date ?? "",
      location: activity?.location ?? "",
      coach_id: activity?.coach_id ? String(activity.coach_id) : "",
      status: activity?.status ?? "scheduled",
    },
  });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createSportsActivity({
              academic_term_id: Number(values.academic_term_id),
              title: values.title,
              description: values.description || null,
              activity_type: values.activity_type || null,
              activity_date: values.activity_date,
              location: values.location || null,
              coach_id: values.coach_id ? Number(values.coach_id) : null,
              status: values.status,
            } satisfies StoreSportsActivityRequest)
          : await updateSportsActivity(activity!.id, {
              academic_term_id: Number(values.academic_term_id),
              title: values.title,
              description: values.description || null,
              activity_type: values.activity_type || undefined,
              activity_date: values.activity_date,
              location: values.location || null,
              coach_id: values.coach_id ? Number(values.coach_id) : null,
              status: values.status,
            } satisfies UpdateSportsActivityRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "title",
          "activity_date",
          "activity_type",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة النشاط" : "تعذر تحديث النشاط",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة النشاط" : "تم تحديث النشاط",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "إضافة نشاط رياضي" : "تعديل النشاط الرياضي"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات النشاط الجديد."
              : "حدّث بيانات النشاط."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="activity-title">العنوان</FieldLabel>
              <Input
                id="activity-title"
                aria-invalid={!!errors.title}
                {...register("title")}
              />
              <FieldError errors={errors.title ? [errors.title] : undefined} />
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
              <Field data-invalid={!!errors.activity_date}>
                <FieldLabel htmlFor="activity-date">التاريخ</FieldLabel>
                <Input
                  id="activity-date"
                  type="date"
                  aria-invalid={!!errors.activity_date}
                  {...register("activity_date")}
                />
                <FieldError
                  errors={
                    errors.activity_date ? [errors.activity_date] : undefined
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="activity-type">نوع النشاط</FieldLabel>
                <Input id="activity-type" {...register("activity_type")} />
              </Field>
              <Field>
                <FieldLabel htmlFor="activity-location">المكان</FieldLabel>
                <Input id="activity-location" {...register("location")} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>المدرّب</FieldLabel>
                <Controller
                  control={control}
                  name="coach_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        coaches.map((c) => [String(c.id), c.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="بدون مدرّب" />
                      </SelectTrigger>
                      <SelectContent>
                        {coaches.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field>
                <FieldLabel>الحالة</FieldLabel>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select
                      items={statusLabels}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="activity-description">الوصف</FieldLabel>
              <Textarea
                id="activity-description"
                rows={2}
                {...register("description")}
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
