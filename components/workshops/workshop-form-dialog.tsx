"use client";

import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createWorkshop,
  updateWorkshop,
  type StoreWorkshopRequest,
  type UpdateWorkshopRequest,
  type WorkshopResource,
} from "@/lib/api/resources/workshops";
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

const stageLabels: Record<string, string> = {
  primary: "ابتدائي",
  middle: "متوسط",
  secondary: "ثانوي",
  all: "كل المراحل",
};

const schema = z.object({
  name: z.string().trim().min(1, "اسم الدورة مطلوب."),
  topic: z.string().trim().optional(),
  target_stage: z.enum(["primary", "middle", "secondary", "all"]),
  description: z.string().trim().optional(),
  is_active: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export interface WorkshopFormDialogProps {
  mode: "create" | "edit";
  workshop?: WorkshopResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function WorkshopFormDialog({
  mode,
  workshop,
  open,
  onOpenChange,
  onSuccess,
}: WorkshopFormDialogProps) {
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
      name: workshop?.name ?? "",
      topic: workshop?.topic ?? "",
      target_stage: workshop?.target_stage ?? "all",
      description: workshop?.description ?? "",
      is_active: workshop?.is_active ?? true,
    },
  });

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        name: values.name,
        topic: values.topic || null,
        target_stage: values.target_stage,
        description: values.description || null,
        is_active: values.is_active,
      };

      const result =
        mode === "create"
          ? await createWorkshop(payload satisfies StoreWorkshopRequest)
          : await updateWorkshop(
              workshop!.id,
              payload satisfies UpdateWorkshopRequest,
            );

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "name",
          "topic",
          "target_stage",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة الدورة" : "تعذر تحديث الدورة",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة الدورة" : "تم تحديث الدورة",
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
            {mode === "create" ? "إضافة دورة/ورشة" : "تعديل الدورة/الورشة"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات الدورة الجديدة."
              : "حدّث بيانات الدورة."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="workshop-name">الاسم</FieldLabel>
                <Input
                  id="workshop-name"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FieldError errors={errors.name ? [errors.name] : undefined} />
              </Field>
              <Field data-invalid={!!errors.topic}>
                <FieldLabel htmlFor="workshop-topic">الموضوع</FieldLabel>
                <Input
                  id="workshop-topic"
                  aria-invalid={!!errors.topic}
                  {...register("topic")}
                />
                <FieldError
                  errors={errors.topic ? [errors.topic] : undefined}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>الفئة المستهدفة</FieldLabel>
              <Controller
                control={control}
                name="target_stage"
                render={({ field }) => (
                  <Select
                    items={stageLabels}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(stageLabels).map(([value, label]) => (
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
              <FieldLabel htmlFor="workshop-description">الوصف</FieldLabel>
              <Textarea
                id="workshop-description"
                rows={3}
                {...register("description")}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="items-center justify-between"
            >
              <FieldLabel htmlFor="workshop-is-active">مفعّلة</FieldLabel>
              <Controller
                control={control}
                name="is_active"
                render={({ field }) => (
                  <Switch
                    dir="ltr"
                    id="workshop-is-active"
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
