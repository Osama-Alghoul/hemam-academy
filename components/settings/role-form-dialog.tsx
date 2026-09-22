"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createRole,
  updateRole,
  type RoleResource,
} from "@/lib/api/resources/roles";
import type { PermissionResource } from "@/lib/api/resources/permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
  permissions: z.array(z.string()),
});

type RoleFormValues = z.infer<typeof schema>;

export interface RoleFormDialogProps {
  mode: "create" | "edit";
  role?: RoleResource;
  permissions: PermissionResource[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RoleFormDialog({
  mode,
  role,
  permissions,
  open,
  onOpenChange,
  onSuccess,
}: RoleFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: role?.name ?? "",
      permissions: role?.permissions?.map((p) => p.name) ?? [],
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: role?.name ?? "",
        permissions: role?.permissions?.map((p) => p.name) ?? [],
      });
    }
  }, [open, role, reset]);

  function onSubmit(values: RoleFormValues) {
    startTransition(async () => {
      const result =
        mode === "create" ? await createRole(values) : await updateRole(role!.id, values);

      if (!result.success) {
        if (result.errors?.name) {
          setError("name", { message: result.errors.name[0] });
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة الدور" : "تعذر تحديث الدور",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة الدور" : "تم تحديث الدور",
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
          <DialogTitle>{mode === "create" ? "إضافة دور" : "تعديل الدور"}</DialogTitle>
          <DialogDescription>
            الاسم التقني والصلاحيات فقط قابلان للتعديل عبر الواجهة؛ الاسم المعروض يأتي من النظام.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="role-name">الاسم التقني</FieldLabel>
              <Input
                id="role-name"
                placeholder="e.g. finance_officer"
                dir="ltr"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError errors={errors.name ? [errors.name] : undefined} />
            </Field>

            <Field data-invalid={!!errors.permissions}>
              <FieldLabel>الصلاحيات</FieldLabel>
              <Controller
                control={control}
                name="permissions"
                render={({ field }) => (
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
                    {permissions.map((permission) => (
                      <label
                        key={permission.id}
                        className="flex items-center gap-2 text-sm text-foreground"
                      >
                        <Checkbox
                          checked={field.value.includes(permission.name)}
                          onCheckedChange={(checked) => {
                            field.onChange(
                              checked
                                ? [...field.value, permission.name]
                                : field.value.filter((p) => p !== permission.name),
                            );
                          }}
                        />
                        {permission.label || permission.name}
                      </label>
                    ))}
                  </div>
                )}
              />
              <FieldError errors={errors.permissions ? [errors.permissions] : undefined} />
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
