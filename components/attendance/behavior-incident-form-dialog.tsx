"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createBehaviorIncident,
  updateBehaviorIncident,
  type BehaviorIncidentResource,
  type StoreBehaviorIncidentRequest,
  type UpdateBehaviorIncidentRequest,
} from "@/lib/api/resources/behavior-incidents";
import type { StudentResource } from "@/lib/api/resources/students";
import type { AcademicTermResource } from "@/lib/api/resources/terms";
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

const typeLabels: Record<string, string> = {
  positive: "إيجابي",
  negative: "سلبي",
};
const severityLabels: Record<string, string> = {
  minor: "بسيط",
  moderate: "متوسط",
  severe: "شديد",
};
const statusLabels: Record<string, string> = {
  pending: "قيد الانتظار",
  in_progress: "قيد المعالجة",
  resolved: "تم الحل",
};

const schema = z.object({
  student_id: z.string().min(1, "اختر الطالب."),
  academic_term_id: z.string().min(1, "اختر الفصل الدراسي."),
  title: z.string().trim().min(1, "العنوان مطلوب."),
  description: z.string().trim().optional(),
  type: z.enum(["positive", "negative"]),
  severity: z.enum(["minor", "moderate", "severe"]),
  status: z.enum(["pending", "in_progress", "resolved"]),
  incident_date: z.string().trim().min(1, "تاريخ الحادثة مطلوب."),
});

type BehaviorFormValues = z.infer<typeof schema>;

function buildDefaultValues(
  incident: BehaviorIncidentResource | undefined,
  presetStudentId?: number,
): BehaviorFormValues {
  return {
    student_id: incident?.student_id
      ? String(incident.student_id)
      : presetStudentId
        ? String(presetStudentId)
        : "",
    academic_term_id: incident?.academic_term_id
      ? String(incident.academic_term_id)
      : "",
    title: incident?.title ?? "",
    description: incident?.description ?? "",
    type: incident?.type ?? "negative",
    severity: incident?.severity ?? "minor",
    status: incident?.status ?? "pending",
    incident_date: incident?.incident_date?.slice(0, 10) ?? "",
  };
}

export interface BehaviorIncidentFormDialogProps {
  mode: "create" | "edit";
  incident?: BehaviorIncidentResource;
  students?: StudentResource[];
  terms: AcademicTermResource[];
  // Set from a context that already knows the student (e.g. the student's
  // own profile page) - skips the student picker and locks student_id to
  // this value, matching the preset pattern established for
  // RecordAttendanceDialog/quran/workshop preparation dialogs.
  presetStudentId?: number;
  presetStudentName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function BehaviorIncidentFormDialog({
  mode,
  incident,
  students = [],
  terms,
  presetStudentId,
  presetStudentName,
  open,
  onOpenChange,
  onSuccess,
}: BehaviorIncidentFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<BehaviorFormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(incident, presetStudentId),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(incident, presetStudentId));
    }
  }, [open, incident, presetStudentId, reset]);

  function onSubmit(values: BehaviorFormValues) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createBehaviorIncident({
              student_id: Number(values.student_id),
              academic_term_id: Number(values.academic_term_id),
              title: values.title,
              description: values.description || null,
              type: values.type,
              severity: values.severity,
              status: values.status,
              incident_date: values.incident_date,
            } satisfies StoreBehaviorIncidentRequest)
          : await updateBehaviorIncident(incident!.id, {
              title: values.title,
              description: values.description || null,
              type: values.type,
              severity: values.severity,
              status: values.status,
              incident_date: values.incident_date,
            } satisfies UpdateBehaviorIncidentRequest);

      if (!result.success) {
        const knownFields: (keyof BehaviorFormValues)[] = [
          "title",
          "description",
          "incident_date",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof BehaviorFormValues, {
                message: messages[0],
              });
            }
          }
        }
        toast.add({
          title:
            mode === "create"
              ? "تعذر إضافة الملاحظة السلوكية"
              : "تعذر تحديث الملاحظة",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title:
          mode === "create"
            ? "تمت إضافة الملاحظة السلوكية"
            : "تم تحديث الملاحظة",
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
            {mode === "create"
              ? "إضافة ملاحظة سلوكية"
              : "تعديل الملاحظة السلوكية"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "سجّل ملاحظة سلوكية جديدة لطالب."
              : "حدّث بيانات الملاحظة السلوكية."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            {mode === "create" ? (
              <div className="grid grid-cols-2 gap-3">
                {presetStudentId ? (
                  <Field>
                    <FieldLabel>الطالب</FieldLabel>
                    <Input value={presetStudentName ?? ""} disabled readOnly />
                  </Field>
                ) : (
                  <Field data-invalid={!!errors.student_id}>
                    <FieldLabel>الطالب</FieldLabel>
                    <Controller
                      control={control}
                      name="student_id"
                      render={({ field }) => (
                        <Select
                          items={Object.fromEntries(
                            students.map((s) => [String(s.id), s.full_name]),
                          )}
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="اختر الطالب" />
                          </SelectTrigger>
                          <SelectContent>
                            {students.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                {s.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError
                      errors={
                        errors.student_id ? [errors.student_id] : undefined
                      }
                    />
                  </Field>
                )}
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
                        onValueChange={field.onChange}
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
              </div>
            ) : null}

            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="incident-title">العنوان</FieldLabel>
              <Input
                id="incident-title"
                aria-invalid={!!errors.title}
                {...register("title")}
              />
              <FieldError errors={errors.title ? [errors.title] : undefined} />
            </Field>

            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="incident-description">الوصف</FieldLabel>
              <Textarea
                id="incident-description"
                rows={2}
                {...register("description")}
              />
              <FieldError
                errors={errors.description ? [errors.description] : undefined}
              />
            </Field>

            <div className="grid grid-cols-3 gap-3">
              <Field>
                <FieldLabel>النوع</FieldLabel>
                <Controller
                  control={control}
                  name="type"
                  render={({ field }) => (
                    <Select
                      items={typeLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(typeLabels).map(([value, label]) => (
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
                <FieldLabel>الخطورة</FieldLabel>
                <Controller
                  control={control}
                  name="severity"
                  render={({ field }) => (
                    <Select
                      items={severityLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(severityLabels).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ),
                        )}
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
                      onValueChange={field.onChange}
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

            <Field data-invalid={!!errors.incident_date}>
              <FieldLabel htmlFor="incident-date">تاريخ الحادثة</FieldLabel>
              <Input
                id="incident-date"
                type="date"
                aria-invalid={!!errors.incident_date}
                {...register("incident_date")}
              />
              <FieldError
                errors={
                  errors.incident_date ? [errors.incident_date] : undefined
                }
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
