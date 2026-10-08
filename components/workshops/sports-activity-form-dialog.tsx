"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createSportsActivity,
  updateSportsActivity,
  type SportsActivityResource,
  type SportsActivityStatus,
  type StoreSportsActivityRequest,
  type UpdateSportsActivityRequest,
} from "@/lib/api/resources/sports-activities";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { listUsers } from "@/lib/api/resources/users";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import type { UserResource } from "@/lib/auth";
import {
  defaultGender,
  restrictGenderLabels,
  staffFitsGender,
} from "@/lib/gender";
import { useUser } from "@/components/user-context";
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

const statusLabels: Record<SportsActivityStatus, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

const schema = z.object({
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  title: z.string().trim().min(1, "عنوان النشاط مطلوب."),
  gender: z.enum(["male", "female", "mixed"]),
  description: z.string().trim().optional(),
  activity_type: z.string().trim().optional(),
  activity_date: z.string().trim().min(1, "تاريخ النشاط مطلوب."),
  start_time: z.string().trim().optional(),
  end_time: z.string().trim().optional(),
  group_id: z.string().trim().optional(),
  location: z.string().trim().optional(),
  coach_id: z.string().trim().optional(),
  status: z.enum(["scheduled", "completed", "cancelled"]),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(
  activity: SportsActivityResource | undefined,
  isSportsOfficer: boolean,
  currentUserId: number | undefined,
  user?: UserResource | null,
): FormValues {
  return {
    academic_term_id: activity?.academic_term_id
      ? String(activity.academic_term_id)
      : "",
    title: activity?.title ?? "",
    gender: activity?.gender ?? defaultGender(user, "male"),
    description: activity?.description ?? "",
    activity_type: activity?.activity_type ?? "",
    activity_date: activity?.activity_date ?? "",
    start_time: activity?.start_time ?? "",
    end_time: activity?.end_time ?? "",
    group_id: activity?.group_id ? String(activity.group_id) : "",
    location: activity?.location ?? "",
    coach_id: isSportsOfficer
      ? currentUserId
        ? String(currentUserId)
        : ""
      : activity?.coach_id
        ? String(activity.coach_id)
        : "",
    status: activity?.status ?? "scheduled",
  };
}

export interface SportsActivityFormDialogProps {
  mode: "create" | "edit";
  activity?: SportsActivityResource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function SportsActivityFormDialog({
  mode,
  activity,
  open,
  onOpenChange,
  onSuccess,
}: SportsActivityFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [coaches, setCoaches] = useState<UserResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const { user } = useUser();
  // sports_officer isn't a coach-picker role - every activity they add is
  // theirs, unlike an admin/supervisor who assigns any sports_officer. Roles
  // are additive: an officer who also holds a role that can list users
  // (users.view) keeps the full picker instead of being locked to themself.
  const isSportsOfficer =
    (user?.roles.includes("sports_officer") ?? false) &&
    !(user?.permissions.includes("users.view") ?? false);
  const canPickGroup = user?.permissions.includes("groups.view") ?? false;

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    if (canPickGroup) {
      listGroups({ per_page: 100 })
        .then((r) => setGroups(r.items))
        .catch(() => setGroups([]));
    }
    if (isSportsOfficer) {
      return;
    }
    listUsers({ role: "sports_officer", per_page: 100 })
      .then((r) => setCoaches(r.items))
      .catch(() => setCoaches([]));
  }, [open, isSportsOfficer, canPickGroup]);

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
    defaultValues: buildDefaultValues(
      activity,
      isSportsOfficer,
      user?.id,
      user,
    ),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(activity, isSportsOfficer, user?.id, user));
    }
  }, [open, activity, isSportsOfficer, user, reset]);

  // Male/female separation (lib/gender.ts): only the viewer's own gender
  // (+ mixed), and only coaches/groups that fit the selected gender.
  const genderValue = watch("gender");
  const genderOptions = restrictGenderLabels(
    genderLabels,
    user,
    activity?.gender,
  );
  const fittingCoaches = coaches.filter(
    (c) =>
      staffFitsGender(c.gender, genderValue) || c.id === activity?.coach_id,
  );
  const fittingGroups = groups.filter(
    (g) =>
      g.gender === "mixed" ||
      staffFitsGender(g.gender, genderValue) ||
      g.id === activity?.group_id,
  );

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const coachId =
        isSportsOfficer && user
          ? user.id
          : values.coach_id
            ? Number(values.coach_id)
            : null;
      const result =
        mode === "create"
          ? await createSportsActivity({
              academic_term_id: Number(values.academic_term_id),
              title: values.title,
              gender: values.gender,
              description: values.description || null,
              activity_type: values.activity_type || null,
              activity_date: values.activity_date,
              start_time: values.start_time || null,
              end_time: values.end_time || null,
              group_id: values.group_id ? Number(values.group_id) : null,
              location: values.location || null,
              coach_id: coachId,
              status: values.status,
            } satisfies StoreSportsActivityRequest)
          : await updateSportsActivity(activity!.id, {
              academic_term_id: Number(values.academic_term_id),
              title: values.title,
              gender: values.gender,
              description: values.description || null,
              activity_type: values.activity_type || undefined,
              activity_date: values.activity_date,
              start_time: values.start_time || null,
              end_time: values.end_time || null,
              group_id: values.group_id ? Number(values.group_id) : null,
              location: values.location || null,
              coach_id: coachId,
              status: values.status,
            } satisfies UpdateSportsActivityRequest);

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "title",
          "gender",
          "activity_date",
          "activity_type",
          "start_time",
          "end_time",
          "group_id",
          "location",
          "coach_id",
          "status",
          "description",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title: mode === "create" ? "تعذر إضافة النشاط" : "تعذر تحديث النشاط",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تمت إضافة النشاط" : "تم تحديث النشاط",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "إضافة نشاط رياضي" : "تعديل النشاط الرياضي"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات النشاط الجديد."
              : "حدّث بيانات النشاط."}{" "}
            الحقول المميّزة بـ * مطلوبة، والباقي اختياري ويمكن تركه فارغًا.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="activity-title">العنوان *</FieldLabel>
              <Input
                id="activity-title"
                aria-invalid={!!errors.title}
                {...register("title")}
              />
              <FieldError errors={errors.title ? [errors.title] : undefined} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.academic_term_id}>
                <FieldLabel>الفصل الدراسي *</FieldLabel>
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
              <Field data-invalid={!!errors.activity_date}>
                <FieldLabel htmlFor="activity-date">التاريخ *</FieldLabel>
                <Input
                  id="activity-date"
                  type="date"
                  aria-invalid={!!errors.activity_date}
                  {...register("activity_date")}
                />
                <FieldError
                  errors={
                    errors.activity_date ? [errors.activity_date] : undefined
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.activity_type}>
                <FieldLabel htmlFor="activity-type">
                  نوع النشاط (اختياري)
                </FieldLabel>
                <Input
                  id="activity-type"
                  aria-invalid={!!errors.activity_type}
                  {...register("activity_type")}
                />
                <FieldError
                  errors={
                    errors.activity_type ? [errors.activity_type] : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.location}>
                <FieldLabel htmlFor="activity-location">
                  المكان (اختياري)
                </FieldLabel>
                <Input
                  id="activity-location"
                  aria-invalid={!!errors.location}
                  {...register("location")}
                />
                <FieldError
                  errors={errors.location ? [errors.location] : undefined}
                />
              </Field>
            </div>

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
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.start_time}>
                <FieldLabel htmlFor="activity-start-time">
                  وقت البداية (اختياري)
                </FieldLabel>
                <Input
                  id="activity-start-time"
                  type="time"
                  aria-invalid={!!errors.start_time}
                  {...register("start_time")}
                />
                <FieldError
                  errors={errors.start_time ? [errors.start_time] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.end_time}>
                <FieldLabel htmlFor="activity-end-time">
                  وقت النهاية (اختياري)
                </FieldLabel>
                <Input
                  id="activity-end-time"
                  type="time"
                  aria-invalid={!!errors.end_time}
                  {...register("end_time")}
                />
                <FieldError
                  errors={errors.end_time ? [errors.end_time] : undefined}
                />
              </Field>
            </div>

            {canPickGroup ? (
              <Field data-invalid={!!errors.group_id}>
                <FieldLabel>المجموعة التربوية (اختياري)</FieldLabel>
                <Controller
                  control={control}
                  name="group_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        fittingGroups.map((g) => [String(g.id), g.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="بدون مجموعة (نشاط عام)" />
                      </SelectTrigger>
                      <SelectContent>
                        {fittingGroups.map((g) => (
                          <SelectItem key={g.id} value={String(g.id)}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.group_id ? [errors.group_id] : undefined}
                />
              </Field>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.coach_id}>
                <FieldLabel>
                  المدرّب{isSportsOfficer ? "" : " (اختياري)"}
                </FieldLabel>
                {isSportsOfficer ? (
                  <Input value={user?.name ?? ""} disabled readOnly />
                ) : (
                  <Controller
                    control={control}
                    name="coach_id"
                    render={({ field }) => (
                      <Select
                        items={Object.fromEntries(
                          fittingCoaches.map((c) => [String(c.id), c.name]),
                        )}
                        value={field.value}
                        onValueChange={(v) => field.onChange(v ?? "")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="بدون مدرّب" />
                        </SelectTrigger>
                        <SelectContent>
                          {fittingCoaches.map((c) => (
                            <SelectItem key={c.id} value={String(c.id)}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
                <FieldError
                  errors={errors.coach_id ? [errors.coach_id] : undefined}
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
                <FieldError
                  errors={errors.status ? [errors.status] : undefined}
                />
              </Field>
            </div>

            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="activity-description">
                الوصف (اختياري)
              </FieldLabel>
              <Textarea
                id="activity-description"
                rows={2}
                aria-invalid={!!errors.description}
                {...register("description")}
              />
              <FieldError
                errors={errors.description ? [errors.description] : undefined}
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
