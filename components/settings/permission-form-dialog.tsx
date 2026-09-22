"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createPermission,
  updatePermission,
  type PermissionResource,
} from "@/lib/api/resources/permissions";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const schema = z.object({
  name: z.string().trim().min(1, "الاسم التقني مطلوب."),
});

type PermissionFormValues = z.infer<typeof schema>;

export interface PermissionFormDialogProps {
  mode: "create" | "edit";
  permission?: PermissionResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function PermissionFormDialog({
  mode,
  permission,
  open,
  onOpenChange,
  onSuccess,
}: PermissionFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<PermissionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: permission?.name ?? "" },
  });

  useEffect(() => {
    if (open) {
      reset({ name: permission?.name ?? "" });
    }
  }, [open, permission, reset]);

  function onSubmit(values: PermissionFormValues) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createPermission(values)
          : await updatePermission(permission!.id, values);

      if (!result.success) {
        if (result.errors?.name) {
          setError("name", { message: result.errors.name[0] });
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة الصلاحية" : "تعذر تحديث الصلاحية",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة الصلاحية" : "تم تحديث الصلاحية",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "إضافة صلاحية" : "تعديل الصلاحية"}</DialogTitle>
          <DialogDescription>
            الاسم التقني فقط قابل للتعديل عبر الواجهة؛ الاسم المعروض يأتي من النظام.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="permission-name">الاسم التقني</FieldLabel>
              <Input
                id="permission-name"
                placeholder="e.g. reports.export"
                dir="ltr"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError errors={errors.name ? [errors.name] : undefined} />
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
