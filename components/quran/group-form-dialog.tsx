"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, Loader2 } from "lucide-react";
import {
  createGroup,
  updateGroup,
  type GroupResource,
  type StoreGroupRequest,
  type UpdateGroupRequest,
} from "@/lib/api/resources/groups";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { listUsers } from "@/lib/api/resources/users";
import type { UserResource } from "@/lib/auth";
import {
  defaultGender,
  restrictGenderLabels,
  staffFitsGender,
} from "@/lib/gender";
import { meetingsOf, weekDays, type DayOfWeek } from "@/lib/schedule";
import { groupGuideIds } from "@/lib/groups";
import { MultiCheckList } from "@/components/shared/multi-check-list";
import { WeeklyScheduleField } from "@/components/shared/weekly-schedule-field";
import { useUser } from "@/components/user-context";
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

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

const schema = z
  .object({
    academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
    supervisor_ids: z.array(z.string()),
    attendance_recorder_id: z.string(),
    name: z.string().trim().min(1, "اسم المجموعة مطلوب."),
    gender: z.enum(["male", "female", "mixed"]),
    description: z.string().trim().optional(),
    max_capacity: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || (/^\d+$/.test(v) && Number(v) >= 1),
        "السعة يجب أن تكون رقمًا صحيحًا 1 أو أكثر.",
      ),
    schedule: z
      .array(
        z.object({
          day: z.enum(weekDays as [DayOfWeek, ...DayOfWeek[]]),
          time: z.string().nullable(),
        }),
      )
      .min(1, "اختر يوم لقاء واحدًا على الأقل."),
    is_active: z.boolean(),
  })
  // Same rule as StoreGroupRequest::validateAttendanceRecorder() on the BE.
  .refine(
    (v) =>
      v.supervisor_ids.length < 2 ||
      v.supervisor_ids.includes(v.attendance_recorder_id),
    {
      path: ["attendance_recorder_id"],
      message: "اختر الموجّه المسؤول عن تسجيل الحضور والغياب.",
    },
  );

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(
  group?: GroupResource,
  user?: UserResource | null,
): FormValues {
  return {
    academic_term_id: group?.academic_term_id
      ? String(group.academic_term_id)
      : "",
    supervisor_ids: group ? groupGuideIds(group).map(String) : [],
    attendance_recorder_id: group?.attendance_recorder_id
      ? String(group.attendance_recorder_id)
      : "",
    name: group?.name ?? "",
    // Not "mixed" by default: mixed groups belong to the female section.
    gender: group?.gender ?? defaultGender(user, "male"),
    description: group?.description ?? "",
    max_capacity: group?.max_capacity ? String(group.max_capacity) : "",
    schedule: group ? meetingsOf(group) : [{ day: "saturday", time: null }],
    is_active: group?.is_active ?? true,
  };
}

export interface GroupFormDialogProps {
  mode: "create" | "edit";
  group?: GroupResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function GroupFormDialog({
  mode,
  group,
  open,
  onOpenChange,
  onSuccess,
}: GroupFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [supervisors, setSupervisors] = useState<UserResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    listUsers({ role: "group_guide", per_page: 100 })
      .then((r) => setSupervisors(r.items))
      .catch(() => setSupervisors([]));
  }, [open]);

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
    defaultValues: buildDefaultValues(group, user),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(group, user));
    }
  }, [open, group, user, reset]);

  // Male/female separation (lib/gender.ts): only the viewer's own gender
  // (+ mixed), and only staff who fit the selected gender.
  const genderValue = watch("gender");
  const genderOptions = restrictGenderLabels(
    genderLabels,
    user,
    group?.gender,
  );
  const currentGuideIds = group ? groupGuideIds(group) : [];
  const selectedGuideIds = watch("supervisor_ids");
  const severalGuides = selectedGuideIds.length > 1;
  const recorderOptions = Object.fromEntries(
    selectedGuideIds.map((id) => [
      id,
      supervisors.find((s) => String(s.id) === id)?.name ??
        group?.supervisors?.find((s) => String(s.id) === id)?.name ??
        `#${id}`,
    ]),
  );
  const fittingSupervisors = supervisors.filter(
    (u) =>
      staffFitsGender(u.gender, genderValue) ||
      currentGuideIds.includes(u.id),
  );

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const payload = {
        academic_term_id: Number(values.academic_term_id),
        supervisor_ids: values.supervisor_ids.map(Number),
        // One guide is the recorder automatically (BE), several need a pick.
        attendance_recorder_id:
          values.supervisor_ids.length > 1
            ? Number(values.attendance_recorder_id)
            : null,
        name: values.name,
        gender: values.gender,
        description: values.description || null,
        max_capacity: values.max_capacity
          ? Number(values.max_capacity)
          : undefined,
        schedule: values.schedule,
        is_active: values.is_active,
      };

      const result =
        mode === "create"
          ? await createGroup(payload satisfies StoreGroupRequest)
          : await updateGroup(group!.id, payload satisfies UpdateGroupRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "supervisor_ids",
          "attendance_recorder_id",
          "schedule",
          "name",
          "gender",
          "max_capacity",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            // "supervisor_ids.0" / "schedule.1.time" belong to their list field.
            const key = field.split(".")[0];
            if ((knownFields as string[]).includes(key)) {
              setError(key as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title:
            mode === "create" ? "تعذر إضافة المجموعة" : "تعذر تحديث المجموعة",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة المجموعة" : "تم تحديث المجموعة",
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
            {mode === "create" ? "إضافة مجموعة" : "تعديل المجموعة"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات المجموعة الجديدة."
              : "حدّث بيانات المجموعة."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="group-name">اسم المجموعة</FieldLabel>
              <Input
                id="group-name"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError errors={errors.name ? [errors.name] : undefined} />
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

            <Field data-invalid={!!errors.supervisor_ids}>
              <FieldLabel>الموجّهون (اختياري، يمكن أكثر من موجّه)</FieldLabel>
              <Controller
                control={control}
                name="supervisor_ids"
                render={({ field }) => (
                  <MultiCheckList
                    options={fittingSupervisors.map((s) => ({
                      value: String(s.id),
                      label: s.name,
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={!!errors.supervisor_ids}
                    emptyText="لا يوجد موجّهون مطابقون لجنس المجموعة."
                  />
                )}
              />
              <FieldError
                errors={
                  errors.supervisor_ids
                    ? [{ message: errors.supervisor_ids.message }]
                    : undefined
                }
              />
            </Field>

            {severalGuides ? (
              <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
                <p className="flex gap-2 text-sm text-amber-900 dark:text-amber-200">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  اخترت أكثر من موجّه لهذه المجموعة. موجّه واحد فقط يسجّل
                  الحضور والغياب، والباقون يطّلعون عليه دون تعديل. حدّده أدناه.
                </p>
                <Field data-invalid={!!errors.attendance_recorder_id}>
                  <FieldLabel>المسؤول عن تسجيل الحضور *</FieldLabel>
                  <Controller
                    control={control}
                    name="attendance_recorder_id"
                    render={({ field }) => (
                      <Select
                        items={recorderOptions}
                        value={
                          selectedGuideIds.includes(field.value)
                            ? field.value
                            : ""
                        }
                        onValueChange={(v) => field.onChange(v ?? "")}
                      >
                        <SelectTrigger className="w-full bg-background">
                          <SelectValue placeholder="اختر الموجّه" />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(recorderOptions).map(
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
                  <FieldError
                    errors={
                      errors.attendance_recorder_id
                        ? [errors.attendance_recorder_id]
                        : undefined
                    }
                  />
                </Field>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.gender}>
                <FieldLabel>الجنس</FieldLabel>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select
                      items={genderOptions}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(genderOptions).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.gender ? [errors.gender] : undefined}
                />
                {genderValue === "mixed" ? (
                  <p className="text-xs text-muted-foreground">
                    المختلطة تديرها الإناث وتظهر لهنّ فقط.
                  </p>
                ) : null}
              </Field>
              <Field data-invalid={!!errors.max_capacity}>
                <FieldLabel htmlFor="group-capacity">السعة القصوى</FieldLabel>
                <Input
                  id="group-capacity"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.max_capacity}
                  {...register("max_capacity")}
                />
                <FieldError
                  errors={
                    errors.max_capacity ? [errors.max_capacity] : undefined
                  }
                />
              </Field>
            </div>

            <Field data-invalid={!!errors.schedule}>
              <FieldLabel>
                أيام اللقاء الأسبوعية (لكل يوم وقته، الوقت اختياري)
              </FieldLabel>
              <Controller
                control={control}
                name="schedule"
                render={({ field }) => (
                  <WeeklyScheduleField
                    idPrefix="group-schedule"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={!!errors.schedule}
                  />
                )}
              />
              <FieldError
                errors={
                  errors.schedule
                    ? [{ message: errors.schedule.message }]
                    : undefined
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="group-description">الوصف</FieldLabel>
              <Textarea
                id="group-description"
                rows={3}
                {...register("description")}
              />
            </Field>

            <Field
              orientation="horizontal"
              className="items-center justify-between"
            >
              <FieldLabel htmlFor="group-is-active">مفعّلة</FieldLabel>
              <Controller
                control={control}
                name="is_active"
                render={({ field }) => (
                  <Switch
                    dir="ltr"
                    id="group-is-active"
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
