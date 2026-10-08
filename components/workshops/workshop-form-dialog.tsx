"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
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
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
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

const schema = z.object({
  name: z.string().trim().min(1, "اسم الدورة مطلوب."),
  topic: z.string().trim().optional(),
  target_stage: z.string().trim().min(1, "الفئة المستهدفة مطلوبة."),
  group_id: z.string().trim().optional(),
  start_time: z.string().trim().optional(),
  end_time: z.string().trim().optional(),
  description: z.string().trim().optional(),
  is_active: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(workshop?: WorkshopResource): FormValues {
  return {
    name: workshop?.name ?? "",
    topic: workshop?.topic ?? "",
    target_stage: workshop?.target_stage ?? "all",
    group_id: workshop?.group_id ? String(workshop.group_id) : "",
    start_time: workshop?.start_time ?? "",
    end_time: workshop?.end_time ?? "",
    description: workshop?.description ?? "",
    is_active: workshop?.is_active ?? true,
  };
}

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
  // Same dynamic list /terms manages for students' own educational_stage -
  // fetch live instead of hardcoding the old 3-value primary/middle/
  // secondary set.
  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
    listGroups({ per_page: 100 })
      .then((r) => setGroups(r.items))
      .catch(() => setGroups([]));
  }, [open]);

  // "all" is always offered (a workshop can target every stage at once) -
  // plus a fallback for the workshop's own current value if it isn't in the
  // fetched active list (a legacy code like "primary", or a stage since
  // deactivated), so the Select never silently shows a raw code.
  const stageItems = useMemo(() => {
    const items: Record<string, string> = {
      all: "كل الفئات",
      ...Object.fromEntries(
        stages.map((s) => [s.code ?? String(s.id), s.name]),
      ),
    };
    if (workshop?.target_stage && !(workshop.target_stage in items)) {
      items[workshop.target_stage] =
        workshop.target_stage_label ?? workshop.target_stage;
    }
    return items;
  }, [stages, workshop]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(workshop),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(workshop));
    }
  }, [open, workshop, reset]);

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        name: values.name,
        topic: values.topic || null,
        target_stage: values.target_stage,
        group_id: values.group_id ? Number(values.group_id) : null,
        start_time: values.start_time || null,
        end_time: values.end_time || null,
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
          "group_id",
          "start_time",
          "end_time",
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

            <Field data-invalid={!!errors.target_stage}>
              <FieldLabel>الفئة المستهدفة</FieldLabel>
              <Controller
                control={control}
                name="target_stage"
                render={({ field }) => (
                  <Select
                    items={stageItems}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(stageItems).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError
                errors={errors.target_stage ? [errors.target_stage] : undefined}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.start_time}>
                <FieldLabel htmlFor="workshop-start-time">
                  وقت البداية
                </FieldLabel>
                <Input
                  id="workshop-start-time"
                  type="time"
                  aria-invalid={!!errors.start_time}
                  {...register("start_time")}
                />
                <FieldError
                  errors={errors.start_time ? [errors.start_time] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.end_time}>
                <FieldLabel htmlFor="workshop-end-time">وقت النهاية</FieldLabel>
                <Input
                  id="workshop-end-time"
                  type="time"
                  aria-invalid={!!errors.end_time}
                  {...register("end_time")}
                />
                <FieldError
                  errors={errors.end_time ? [errors.end_time] : undefined}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel>المجموعة التربوية</FieldLabel>
              <Controller
                control={control}
                name="group_id"
                render={({ field }) => (
                  <Select
                    items={Object.fromEntries(
                      groups.map((g) => [String(g.id), g.name]),
                    )}
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="بدون مجموعة (دورة عامة)" />
                    </SelectTrigger>
                    <SelectContent>
                      {groups.map((g) => (
                        <SelectItem key={g.id} value={String(g.id)}>
                          {g.name}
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
