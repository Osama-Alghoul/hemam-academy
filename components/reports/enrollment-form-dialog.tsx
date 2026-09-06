"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createEnrollment,
  updateEnrollment,
  type EnrollmentResource,
  type StoreEnrollmentRequest,
  type UpdateEnrollmentRequest,
} from "@/lib/api/resources/enrollments";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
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

const statusLabels: Record<string, string> = {
  enrolled: "مسجّل",
  suspended: "موقوف",
  graduated: "متخرج",
  withdrawn: "منسحب",
};

const quranPathLabels: Record<string, string> = {
  general: "المسار العام",
  special: "المسار الخاص",
};

const schema = z.object({
  student_id: z.string().trim().min(1, "الطالب مطلوب."),
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  enrollment_date: z.string().trim().optional(),
  status: z.enum(["enrolled", "suspended", "graduated", "withdrawn"]),
  quran_path: z.enum(["general", "special"]),
  notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

export interface EnrollmentFormDialogProps {
  mode: "create" | "edit";
  enrollment?: EnrollmentResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EnrollmentFormDialog({
  mode,
  enrollment,
  open,
  onOpenChange,
  onSuccess,
}: EnrollmentFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState<StudentResource[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listStudents({ per_page: 200 }).then((r) => setStudents(r.items));
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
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
      student_id: enrollment?.student_id ? String(enrollment.student_id) : "",
      academic_term_id: enrollment?.academic_term_id
        ? String(enrollment.academic_term_id)
        : "",
      enrollment_date: enrollment?.enrollment_date ?? "",
      status: enrollment?.status ?? "enrolled",
      quran_path: enrollment?.quran_path ?? "general",
      notes: enrollment?.notes ?? "",
    },
  });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createEnrollment({
              student_id: Number(values.student_id),
              academic_term_id: Number(values.academic_term_id),
              enrollment_date: values.enrollment_date || null,
              status: values.status,
              quran_path: values.quran_path,
              notes: values.notes || null,
            } satisfies StoreEnrollmentRequest)
          : await updateEnrollment(enrollment!.id, {
              enrollment_date: values.enrollment_date || null,
              status: values.status,
              quran_path: values.quran_path,
              notes: values.notes || null,
            } satisfies UpdateEnrollmentRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "student_id",
          "academic_term_id",
          "enrollment_date",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title:
            mode === "create" ? "تعذر إضافة التسجيل" : "تعذر تحديث التسجيل",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة التسجيل" : "تم تحديث التسجيل",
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
            {mode === "create" ? "إضافة تسجيل" : "تعديل التسجيل"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "سجّل طالبًا في فصل دراسي."
              : "حدّث بيانات التسجيل."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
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
                      onValueChange={(v) => field.onChange(v ?? "")}
                      disabled={mode === "edit"}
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
                  errors={errors.student_id ? [errors.student_id] : undefined}
                />
              </Field>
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
                      disabled={mode === "edit"}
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

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="enrollment-date">تاريخ التسجيل</FieldLabel>
                <Input
                  id="enrollment-date"
                  type="date"
                  {...register("enrollment_date")}
                />
              </Field>
              <Field>
                <FieldLabel>المسار القرآني</FieldLabel>
                <Controller
                  control={control}
                  name="quran_path"
                  render={({ field }) => (
                    <Select
                      items={quranPathLabels}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(quranPathLabels).map(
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
            </div>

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

            <Field>
              <FieldLabel htmlFor="enrollment-notes">ملاحظات</FieldLabel>
              <Textarea id="enrollment-notes" rows={2} {...register("notes")} />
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
