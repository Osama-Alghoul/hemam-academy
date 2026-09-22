"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createTerm,
  updateTerm,
  type AcademicTermResource,
  type StoreTermRequest,
  type UpdateTermRequest,
} from "@/lib/api/resources/terms";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const statusLabels: Record<string, string> = {
  draft: "مسودة",
  active: "نشط",
  completed: "منتهي",
};

const schema = z.object({
  name: z.string().trim().min(1, "اسم الفصل مطلوب."),
  code: z.string().trim().min(1, "رمز الفصل مطلوب."),
  start_date: z.string().trim().optional(),
  end_date: z.string().trim().optional(),
  total_sessions: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1),
      "عدد الجلسات يجب أن يكون رقمًا صحيحًا 1 أو أكثر.",
    ),
  status: z.enum(["draft", "active", "completed"]),
  default_subscription_fee: z.string().trim().optional(),
  is_current: z.boolean(),
});

type TermFormValues = z.infer<typeof schema>;

function buildDefaultValues(term?: AcademicTermResource): TermFormValues {
  return {
    name: term?.name ?? "",
    code: term?.code ?? "",
    start_date: term?.start_date ?? "",
    end_date: term?.end_date ?? "",
    total_sessions: term?.total_sessions ? String(term.total_sessions) : "",
    status: term?.status ?? "draft",
    default_subscription_fee:
      term?.default_subscription_fee != null
        ? String(term.default_subscription_fee)
        : "",
    is_current: term?.is_current ?? false,
  };
}

export interface TermFormDialogProps {
  mode: "create" | "edit";
  term?: AcademicTermResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function TermFormDialog({
  mode,
  term,
  open,
  onOpenChange,
  onSuccess,
}: TermFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  const canViewFinancial = user?.permissions.includes("financial.view") ?? false;

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<TermFormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(term),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(term));
    }
  }, [open, term, reset]);

  function onSubmit(values: TermFormValues) {
    startTransition(async () => {
      const payload = {
        name: values.name,
        code: values.code,
        start_date: values.start_date || null,
        end_date: values.end_date || null,
        total_sessions: values.total_sessions
          ? Number(values.total_sessions)
          : undefined,
        status: values.status,
        ...(canViewFinancial
          ? {
              default_subscription_fee: values.default_subscription_fee
                ? Number(values.default_subscription_fee)
                : null,
            }
          : {}),
        is_current: values.is_current,
      };

      const result =
        mode === "create"
          ? await createTerm(payload satisfies StoreTermRequest)
          : await updateTerm(term!.id, payload satisfies UpdateTermRequest);

      if (!result.success) {
        const knownFields: (keyof TermFormValues)[] = [
          "name",
          "code",
          "start_date",
          "end_date",
          "total_sessions",
          "status",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof TermFormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title:
            mode === "create"
              ? "تعذر إضافة الفصل الدراسي"
              : "تعذر تحديث الفصل الدراسي",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title:
          mode === "create"
            ? "تمت إضافة الفصل الدراسي"
            : "تم تحديث الفصل الدراسي",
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
            {mode === "create" ? "إضافة فصل دراسي" : "تعديل الفصل الدراسي"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات الفصل الدراسي الجديد."
              : "حدّث بيانات الفصل الدراسي."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="term-name">الاسم</FieldLabel>
                <Input
                  id="term-name"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FieldError errors={errors.name ? [errors.name] : undefined} />
              </Field>
              <Field data-invalid={!!errors.code}>
                <FieldLabel htmlFor="term-code">الرمز</FieldLabel>
                <Input
                  id="term-code"
                  aria-invalid={!!errors.code}
                  {...register("code")}
                />
                <FieldError errors={errors.code ? [errors.code] : undefined} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.start_date}>
                <FieldLabel htmlFor="term-start-date">تاريخ البداية</FieldLabel>
                <Input
                  id="term-start-date"
                  type="date"
                  aria-invalid={!!errors.start_date}
                  {...register("start_date")}
                />
                <FieldError
                  errors={errors.start_date ? [errors.start_date] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.end_date}>
                <FieldLabel htmlFor="term-end-date">تاريخ النهاية</FieldLabel>
                <Input
                  id="term-end-date"
                  type="date"
                  aria-invalid={!!errors.end_date}
                  {...register("end_date")}
                />
                <FieldError
                  errors={errors.end_date ? [errors.end_date] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.total_sessions}>
                <FieldLabel htmlFor="term-total-sessions">
                  عدد الجلسات
                </FieldLabel>
                <Input
                  id="term-total-sessions"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.total_sessions}
                  {...register("total_sessions")}
                />
                <FieldError
                  errors={
                    errors.total_sessions ? [errors.total_sessions] : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.status}>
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

            {canViewFinancial ? (
              <Field data-invalid={!!errors.default_subscription_fee}>
                <FieldLabel htmlFor="term-subscription-fee">
                  الاشتراك الافتراضي
                </FieldLabel>
                <Input
                  id="term-subscription-fee"
                  type="number"
                  min={0}
                  step="0.01"
                  aria-invalid={!!errors.default_subscription_fee}
                  {...register("default_subscription_fee")}
                />
                <FieldError
                  errors={
                    errors.default_subscription_fee
                      ? [errors.default_subscription_fee]
                      : undefined
                  }
                />
              </Field>
            ) : null}

            <Field
              orientation="horizontal"
              className="items-center justify-between"
            >
              <FieldLabel htmlFor="term-is-current">
                تعيينه كفصل دراسي حالي
              </FieldLabel>
              <Controller
                control={control}
                name="is_current"
                render={({ field }) => (
                  <Switch
                    dir="ltr"
                    id="term-is-current"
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
