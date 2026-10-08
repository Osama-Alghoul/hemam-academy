"use client";

import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  updateParent,
  type ParentRelationship,
  type ParentResource,
  type UpdateParentRequest,
} from "@/lib/api/resources/parents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const relationshipLabels: Record<ParentRelationship, string> = {
  father: "أب",
  mother: "أم",
  guardian: "ولي أمر",
};

const schema = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب."),
  phone: z.string().trim().optional(),
  national_id: z.string().trim().optional(),
  address: z.string().trim().optional(),
  emergency_phone: z.string().trim().optional(),
  relationship: z.enum(["father", "mother", "guardian"]),
});

type FormValues = z.infer<typeof schema>;

export interface ParentFormDialogProps {
  parent: ParentResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function ParentFormDialog({
  parent,
  open,
  onOpenChange,
  onSuccess,
}: ParentFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: parent.name ?? "",
      phone: parent.phone ?? "",
      national_id: parent.national_id ?? "",
      address: parent.address ?? "",
      emergency_phone: parent.emergency_phone ?? "",
      relationship: parent.relationship,
    },
  });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = await updateParent(parent.id, {
        name: values.name,
        phone: values.phone || null,
        national_id: values.national_id || null,
        address: values.address || null,
        emergency_phone: values.emergency_phone || null,
        relationship: values.relationship,
      } satisfies UpdateParentRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "name",
          "phone",
          "national_id",
          "address",
          "emergency_phone",
          "relationship",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: "تعذر تحديث بيانات ولي الأمر",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم تحديث بيانات ولي الأمر", type: "success" });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>تعديل بيانات ولي الأمر</DialogTitle>
          <DialogDescription>
            {parent.has_account
              ? "لتعديل البريد الإلكتروني أو كلمة المرور، استخدم إدارة الحساب من قائمة المستخدمين."
              : "لا يملك حساب دخول بعد - يمكن إنشاؤه من القائمة الرئيسية."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="parent-name">الاسم</FieldLabel>
              <Input
                id="parent-name"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError errors={errors.name ? [errors.name] : undefined} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.phone}>
                <FieldLabel htmlFor="parent-phone">رقم الهاتف</FieldLabel>
                <Input
                  id="parent-phone"
                  aria-invalid={!!errors.phone}
                  {...register("phone")}
                />
                <FieldError
                  errors={errors.phone ? [errors.phone] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.national_id}>
                <FieldLabel htmlFor="parent-national-id">
                  رقم الهوية (اختياري)
                </FieldLabel>
                <Input
                  id="parent-national-id"
                  aria-invalid={!!errors.national_id}
                  {...register("national_id")}
                />
                <FieldError
                  errors={errors.national_id ? [errors.national_id] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.relationship}>
                <FieldLabel>صلة القرابة</FieldLabel>
                <Controller
                  control={control}
                  name="relationship"
                  render={({ field }) => (
                    <Select
                      items={relationshipLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(relationshipLabels).map(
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
              <Field data-invalid={!!errors.emergency_phone}>
                <FieldLabel htmlFor="parent-emergency-phone">
                  هاتف الطوارئ (اختياري)
                </FieldLabel>
                <Input
                  id="parent-emergency-phone"
                  aria-invalid={!!errors.emergency_phone}
                  {...register("emergency_phone")}
                />
                <FieldError
                  errors={
                    errors.emergency_phone
                      ? [errors.emergency_phone]
                      : undefined
                  }
                />
              </Field>
            </div>

            <Field data-invalid={!!errors.address}>
              <FieldLabel htmlFor="parent-address">
                العنوان (اختياري)
              </FieldLabel>
              <Input
                id="parent-address"
                aria-invalid={!!errors.address}
                {...register("address")}
              />
              <FieldError
                errors={errors.address ? [errors.address] : undefined}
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
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              حفظ التغييرات
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
