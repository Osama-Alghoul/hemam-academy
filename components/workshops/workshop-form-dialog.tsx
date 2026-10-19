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
import { listUsers } from "@/lib/api/resources/users";
import type { UserResource } from "@/lib/auth";
import { hasStaffRole } from "@/lib/roles";
import { staffFitsGender } from "@/lib/gender";
import { MultiCheckList } from "@/components/shared/multi-check-list";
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
  group_ids: z.array(z.string()),
  presenter_ids: z.array(z.string()),
  presenter_name: z.string().trim().max(255).optional(),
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
    group_ids: (workshop?.group_ids ?? []).map(String),
    presenter_ids: (
      workshop?.presenter_ids ??
      (workshop?.presenter_id ? [workshop.presenter_id] : [])
    ).map(String),
    presenter_name: workshop?.presenter_name ?? "",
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
  // Staff users for the teachers picker.
  const [staff, setStaff] = useState<UserResource[] | null>(null);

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
    listUsers({ is_active: true, per_page: 100 })
      .then((r) => setStaff(r.items.filter((u) => hasStaffRole(u.roles))))
      .catch(() => setStaff([]));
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
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(workshop),
  });

  const selectedGroupIds = watch("group_ids");

  // The teachers must fit the selected groups' gender (the BE checks too);
  // mixed groups are run by the female section, so they count as female.
  const selectedGenders = groups
    .filter((g) => selectedGroupIds.includes(String(g.id)))
    .map((g) => g.gender);
  const groupsGender =
    selectedGenders.find((g) => g !== "mixed") ??
    (selectedGenders.includes("mixed") ? "mixed" : undefined);
  const currentPresenters = workshop?.presenters ?? [];
  const presenterOptions = [
    ...(staff ?? [])
      .filter(
        (u) =>
          staffFitsGender(u.gender, groupsGender) ||
          currentPresenters.some((p) => p.id === u.id),
      )
      .map((u) => ({ value: String(u.id), label: u.name })),
    // Keep current teachers selectable even if the list couldn't load.
    ...currentPresenters
      .filter((p) => !(staff ?? []).some((u) => u.id === p.id))
      .map((p) => ({ value: String(p.id), label: p.name })),
  ];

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
        group_ids: values.group_ids.map(Number),
        presenter_ids: values.presenter_ids.map(Number),
        presenter_name: values.presenter_name || null,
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
          "group_ids",
          "presenter_ids",
          "presenter_name",
          "start_time",
          "end_time",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            // "group_ids.0" / "presenter_ids.1" belong to their list field.
            const key = field.split(".")[0];
            if ((knownFields as string[]).includes(key)) {
              setError(key as keyof FormValues, { message: messages[0] });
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

            <Field data-invalid={!!errors.group_ids}>
              <FieldLabel>
                المجموعات التربوية (بلا تحديد = دورة عامة)
              </FieldLabel>
              <Controller
                control={control}
                name="group_ids"
                render={({ field }) => (
                  <MultiCheckList
                    options={groups.map((g) => ({
                      value: String(g.id),
                      label: g.name,
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={!!errors.group_ids}
                    emptyText="لا توجد مجموعات."
                  />
                )}
              />
              <FieldError
                errors={
                  errors.group_ids
                    ? [{ message: errors.group_ids.message }]
                    : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.presenter_ids}>
              <FieldLabel>معلّمو الورشة (اختياري، يمكن أكثر من معلّم)</FieldLabel>
              <Controller
                control={control}
                name="presenter_ids"
                render={({ field }) => (
                  <MultiCheckList
                    options={presenterOptions}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={!!errors.presenter_ids}
                    emptyText={
                      staff === null
                        ? "جاري التحميل..."
                        : "لا يوجد معلّمون مطابقون لجنس المجموعات."
                    }
                  />
                )}
              />
              <p className="text-xs text-muted-foreground">
                كل معلّم يرفع تحضيره الخاص للورشة من لوحته الرئيسية (ورشاتي).
              </p>
              <FieldError
                errors={
                  errors.presenter_ids
                    ? [{ message: errors.presenter_ids.message }]
                    : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.presenter_name}>
              <FieldLabel htmlFor="workshop-guest">
                مقدّم ضيف من خارج النظام (اختياري)
              </FieldLabel>
              <Input
                id="workshop-guest"
                placeholder="اسم الضيف"
                aria-invalid={!!errors.presenter_name}
                {...register("presenter_name")}
              />
              <FieldError
                errors={
                  errors.presenter_name ? [errors.presenter_name] : undefined
                }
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
