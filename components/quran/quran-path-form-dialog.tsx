"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createQuranPath,
  updateQuranPath,
  type QuranPathResource,
  type StoreQuranPathRequest,
  type UpdateQuranPathRequest,
} from "@/lib/api/resources/quran-paths";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const schema = z.object({
  key: z.string().trim().min(1, "رمز المسار مطلوب."),
  name: z.string().trim().min(1, "اسم المسار مطلوب."),
  weekly_target_pages: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (/^\d+$/.test(v) && Number(v) >= 1), "يجب أن يكون رقمًا صحيحًا 1 أو أكثر."),
  description: z.string().trim().optional(),
  curriculum_notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(path?: QuranPathResource): FormValues {
  return {
    key: path?.key ?? "",
    name: path?.name ?? "",
    weekly_target_pages: path?.weekly_target_pages ? String(path.weekly_target_pages) : "",
    description: path?.description ?? "",
    curriculum_notes: path?.curriculum_notes ?? "",
  };
}

export interface QuranPathFormDialogProps {
  mode: "create" | "edit";
  path?: QuranPathResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function QuranPathFormDialog({ mode, path, open, onOpenChange, onSuccess }: QuranPathFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(path),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(path));
    }
  }, [open, path, reset]);

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        key: values.key,
        name: values.name,
        weekly_target_pages: values.weekly_target_pages ? Number(values.weekly_target_pages) : undefined,
        description: values.description || null,
        curriculum_notes: values.curriculum_notes || null,
      };

      const result =
        mode === "create"
          ? await createQuranPath(payload satisfies StoreQuranPathRequest)
          : await updateQuranPath(path!.key, payload satisfies UpdateQuranPathRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = ["key", "name", "weekly_target_pages"];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة المسار" : "تعذر تحديث المسار",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة المسار" : "تم تحديث المسار",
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
          <DialogTitle>{mode === "create" ? "إضافة مسار قرآني" : "تعديل المسار القرآني"}</DialogTitle>
          <DialogDescription>
            {mode === "create" ? "أدخل بيانات المسار الجديد." : "حدّث بيانات المسار."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="path-name">الاسم</FieldLabel>
                <Input id="path-name" aria-invalid={!!errors.name} {...register("name")} />
                <FieldError errors={errors.name ? [errors.name] : undefined} />
              </Field>
              <Field data-invalid={!!errors.key}>
                <FieldLabel htmlFor="path-key">الرمز</FieldLabel>
                <Input
                  id="path-key"
                  aria-invalid={!!errors.key}
                  disabled={mode === "edit"}
                  {...register("key")}
                />
                <FieldError errors={errors.key ? [errors.key] : undefined} />
              </Field>
            </div>

            <Field data-invalid={!!errors.weekly_target_pages}>
              <FieldLabel htmlFor="path-weekly-pages">الصفحات المستهدفة أسبوعيًا</FieldLabel>
              <Input
                id="path-weekly-pages"
                type="number"
                min={1}
                aria-invalid={!!errors.weekly_target_pages}
                {...register("weekly_target_pages")}
              />
              <FieldError errors={errors.weekly_target_pages ? [errors.weekly_target_pages] : undefined} />
            </Field>

            <Field>
              <FieldLabel htmlFor="path-description">الوصف</FieldLabel>
              <Textarea id="path-description" rows={2} {...register("description")} />
            </Field>

            <Field>
              <FieldLabel htmlFor="path-curriculum-notes">ملاحظات المنهج</FieldLabel>
              <Textarea id="path-curriculum-notes" rows={2} {...register("curriculum_notes")} />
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
