"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import type { ParentResource } from "@/lib/api/resources/parents";
import {
  createStudent,
  updateStudent,
  type StoreStudentRequest,
  type StudentResource,
  type UpdateStudentRequest,
} from "@/lib/api/resources/students";
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import {
  listQuranPaths,
  type QuranPathResource,
} from "@/lib/api/resources/quran-paths";
import type { UserResource } from "@/lib/auth";
import {
  defaultGender,
  restrictGenderLabels,
  viewerGender,
} from "@/lib/gender";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

// القائد الصغير students have no Quran path at all: the picker is disabled
// and quran_path is left out of the request (the BE column defaults it).
function stageHasNoPath(code: string, stages: EducationalStageResource[]) {
  if (code === "young_leader") {
    return true;
  }
  const stage = stages.find((s) => (s.code ?? String(s.id)) === code);
  return stage?.name.includes("القائد الصغير") ?? false;
}

function buildSchema(
  mode: "create" | "edit",
  stages: EducationalStageResource[],
) {
  return z
    .object({
      // Optional - not every student has a guardian on file. "none" is the
      // sentinel value for the "بدون ولي أمر" option (Select items need a
      // non-empty value), mapped back to null on submit.
      parent_profile_id: z.string().optional(),
      first_name: z.string().trim().min(1, "الاسم الأول مطلوب."),
      last_name: z.string().trim().min(1, "اسم العائلة مطلوب."),
      national_id: z.string().trim().optional(),
      birth_date: z.string().trim().optional(),
      gender: z.enum(["male", "female"]),
      quran_path: z.string().trim().optional(),
      educational_stage: z.string().trim().min(1, "الفئة مطلوبة."),
      medical_notes: z.string().trim().optional(),
      address: z.string().trim().optional(),
      school: z.string().trim().optional(),
      mother_phone: z.string().trim().optional(),
      father_phone: z.string().trim().optional(),
      health_insurance: z.string().trim().optional(),
      amount_paid: z.string().trim().optional(),
      discount_name: z.string().trim().optional(),
      discount_value: z.string().trim().optional(),
      create_user: z.boolean(),
      email: z.string().trim().optional(),
      password: z.string().optional(),
    })
    .superRefine((values, ctx) => {
      if (
        !values.quran_path &&
        !stageHasNoPath(values.educational_stage, stages)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["quran_path"],
          message: "المسار القرآني مطلوب.",
        });
      }
      if (mode === "create" && values.create_user) {
        if (
          !values.email ||
          !z.string().email().safeParse(values.email).success
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["email"],
            message: "أدخل بريدًا إلكترونيًا صحيحًا لإنشاء حساب الدخول.",
          });
        }
        if (!values.password || values.password.length < 8) {
          ctx.addIssue({
            code: "custom",
            path: ["password"],
            message: "كلمة المرور يجب ألا تقل عن 8 أحرف.",
          });
        }
      }
    });
}

type StudentFormValues = z.infer<ReturnType<typeof buildSchema>>;

function buildDefaultValues(
  student?: StudentResource,
  user?: UserResource | null,
): StudentFormValues {
  return {
    parent_profile_id: student?.parent_profile_id
      ? String(student.parent_profile_id)
      : "none",
    first_name: student?.first_name ?? "",
    last_name: student?.last_name ?? "",
    national_id: student?.national_id ?? "",
    birth_date: student?.birth_date ?? "",
    gender: student?.gender ?? defaultGender(user, "male"),
    quran_path: student?.quran_path ?? "",
    educational_stage: student?.educational_stage ?? "",
    medical_notes: student?.medical_notes ?? "",
    address: student?.address ?? "",
    school: student?.school ?? "",
    mother_phone: student?.mother_phone ?? "",
    father_phone: student?.father_phone ?? "",
    health_insurance: student?.health_insurance ?? "",
    amount_paid:
      student?.amount_paid != null ? String(student.amount_paid) : "",
    discount_name: student?.discount_name ?? "",
    discount_value:
      student?.discount_value != null ? String(student.discount_value) : "",
    create_user: false,
    email: "",
    password: "",
  };
}

const genderLabels: Record<string, string> = { male: "ذكر", female: "أنثى" };

export interface StudentFormDialogProps {
  mode: "create" | "edit";
  student?: StudentResource;
  parents: ParentResource[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function StudentFormDialog({
  mode,
  student,
  parents,
  open,
  onOpenChange,
  onSuccess,
}: StudentFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  const canViewFinancial =
    user?.permissions.includes("financial.view") ?? false;

  // Educational stages moved from a fixed 3-value enum to a BE-managed
  // dynamic list (young_leader/al_rowad/tawaq/safir_al_safwa today) - fetch
  // live instead of hardcoding, same convention as quran_path/terms/etc.
  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const schema = useMemo(() => buildSchema(mode, stages), [mode, stages]);
  // Same story for quran paths - used to be a fixed 2-value enum
  // (general/special), the BE now manages these dynamically too (4 today:
  // general/special/full_quran/15_juz, more can be added via GET/POST
  // /quran-paths) - fetch live instead of hardcoding.
  const [paths, setPaths] = useState<QuranPathResource[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
    listQuranPaths()
      .then(setPaths)
      .catch(() => setPaths([]));
  }, [open]);

  // Fall back to the current student's own code/label when it isn't in the
  // fetched active list (a legacy code like "primary", or a stage since
  // deactivated) - otherwise the Select would silently show the raw code
  // instead of an Arabic label.
  // Stages run by the female section (القائد الصغير) aren't offered to the
  // male section - such a student would vanish from its view on save.
  const viewerSection = viewerGender(user);
  const stageItems = useMemo(() => {
    const items: Record<string, string> = Object.fromEntries(
      stages
        .filter((s) => viewerSection !== "male" || !s.female_managed)
        .map((s) => [s.code ?? String(s.id), s.name]),
    );
    if (student?.educational_stage && !(student.educational_stage in items)) {
      items[student.educational_stage] =
        student.educational_stage_label ?? student.educational_stage;
    }
    return items;
  }, [stages, student, viewerSection]);

  const pathItems = useMemo(() => {
    const items: Record<string, string> = Object.fromEntries(
      paths.map((p) => [p.key, p.name]),
    );
    if (student?.quran_path && !(student.quran_path in items)) {
      items[student.quran_path] = student.quran_path;
    }
    return items;
  }, [paths, student]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(student, user),
  });

  // This dialog's own React instance can outlive a single open/close cycle
  // (the "create" key the caller passes stays the same across every
  // create-mode open, so no remount happens between them) - without this,
  // whatever was last typed stays in the fields on reopen. Reset to the
  // correct defaults every time the dialog opens instead of relying on
  // mount-time defaultValues alone.
  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(student, user));
    }
  }, [open, student, user, reset]);

  // Male/female separation (lib/gender.ts): a restricted viewer only adds
  // students of their own gender - except that the female section also
  // runs the boys of a female_managed stage (القائد الصغير).
  const stageIsFemaleManaged = !!stages.find(
    (s) => (s.code ?? String(s.id)) === watch("educational_stage"),
  )?.female_managed;
  const genderOptions =
    viewerSection === "female" && stageIsFemaleManaged
      ? genderLabels
      : restrictGenderLabels(genderLabels, user, student?.gender);

  const createUserAccount = watch("create_user");

  // A stage whose students all share one path (القائد الصغير → general)
  // decides quran_path; the picker is locked to it. The BE applies the same
  // rule, so this only keeps the form honest.
  const selectedStage = watch("educational_stage");
  const noPath = stageHasNoPath(selectedStage, stages);
  const fixedPath = noPath
    ? null
    : (stages.find((s) => (s.code ?? String(s.id)) === selectedStage)
        ?.default_quran_path ?? null);
  const currentPath = watch("quran_path");
  useEffect(() => {
    if (noPath) {
      if (currentPath) {
        setValue("quran_path", "", { shouldValidate: true });
      }
    } else if (fixedPath && currentPath !== fixedPath) {
      setValue("quran_path", fixedPath, { shouldValidate: true });
    }
  }, [noPath, fixedPath, currentPath, setValue]);

  function onSubmit(values: StudentFormValues) {
    startTransition(async () => {
      const parentProfileId =
        values.parent_profile_id && values.parent_profile_id !== "none"
          ? Number(values.parent_profile_id)
          : null;
      const quranPath =
        noPath || !values.quran_path ? {} : { quran_path: values.quran_path };
      const financialFields = canViewFinancial
        ? {
            amount_paid: values.amount_paid ? Number(values.amount_paid) : 0,
            discount_name: values.discount_name || null,
            discount_value: values.discount_value
              ? Number(values.discount_value)
              : 0,
          }
        : {};

      const result =
        mode === "create"
          ? await createStudent({
              parent_profile_id: parentProfileId,
              first_name: values.first_name,
              last_name: values.last_name,
              national_id: values.national_id || null,
              birth_date: values.birth_date || null,
              gender: values.gender,
              ...quranPath,
              educational_stage: values.educational_stage,
              medical_notes: values.medical_notes || null,
              address: values.address || null,
              school: values.school || null,
              mother_phone: values.mother_phone || null,
              father_phone: values.father_phone || null,
              health_insurance: values.health_insurance || null,
              ...financialFields,
              ...(values.create_user
                ? {
                    create_user: true,
                    email: values.email,
                    password: values.password,
                  }
                : {}),
            } satisfies StoreStudentRequest)
          : await updateStudent(student!.id, {
              parent_profile_id: parentProfileId,
              first_name: values.first_name,
              last_name: values.last_name,
              national_id: values.national_id || null,
              birth_date: values.birth_date || null,
              gender: values.gender,
              ...quranPath,
              educational_stage: values.educational_stage,
              medical_notes: values.medical_notes || null,
              address: values.address || null,
              school: values.school || null,
              mother_phone: values.mother_phone || null,
              father_phone: values.father_phone || null,
              health_insurance: values.health_insurance || null,
              ...financialFields,
            } satisfies UpdateStudentRequest);

      if (!result.success) {
        const knownFields: (keyof StudentFormValues)[] = [
          "parent_profile_id",
          "first_name",
          "last_name",
          "national_id",
          "birth_date",
          "gender",
          "quran_path",
          "educational_stage",
          "medical_notes",
          "address",
          "school",
          "mother_phone",
          "father_phone",
          "health_insurance",
          "amount_paid",
          "discount_name",
          "discount_value",
          "email",
          "password",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof StudentFormValues, {
                message: messages[0],
              });
            }
          }
        }
        toast.add({
          title:
            mode === "create"
              ? "تعذر إضافة الطالب"
              : "تعذر تحديث بيانات الطالب",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title:
          mode === "create" ? "تمت إضافة الطالب" : "تم تحديث بيانات الطالب",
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
            {mode === "create" ? "إضافة طالب" : "تعديل بيانات الطالب"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات الطالب وحدد ولي أمره."
              : "حدّث بيانات الطالب."}{" "}
            الحقول المميّزة بـ * مطلوبة، والباقي اختياري ويمكن تركه فارغًا.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.parent_profile_id}>
              <FieldLabel>ولي الأمر (اختياري)</FieldLabel>
              <Controller
                control={control}
                name="parent_profile_id"
                render={({ field }) => (
                  <Select
                    items={{
                      none: "بدون ولي أمر (طالب مسؤول عن نفسه)",
                      ...Object.fromEntries(
                        parents.map((parent) => [
                          String(parent.id),
                          parent.name ?? `ولي أمر #${parent.id}`,
                        ]),
                      ),
                    }}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="اختر ولي الأمر" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        بدون ولي أمر (طالب مسؤول عن نفسه)
                      </SelectItem>
                      {parents.map((parent) => (
                        <SelectItem key={parent.id} value={String(parent.id)}>
                          {parent.name ?? `ولي أمر #${parent.id}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError
                errors={
                  errors.parent_profile_id
                    ? [errors.parent_profile_id]
                    : undefined
                }
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.first_name}>
                <FieldLabel htmlFor="student-first-name">
                  الاسم الأول *
                </FieldLabel>
                <Input
                  id="student-first-name"
                  aria-invalid={!!errors.first_name}
                  {...register("first_name")}
                />
                <FieldError
                  errors={errors.first_name ? [errors.first_name] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.last_name}>
                <FieldLabel htmlFor="student-last-name">
                  اسم العائلة *
                </FieldLabel>
                <Input
                  id="student-last-name"
                  aria-invalid={!!errors.last_name}
                  {...register("last_name")}
                />
                <FieldError
                  errors={errors.last_name ? [errors.last_name] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.national_id}>
                <FieldLabel htmlFor="student-national-id">
                  رقم الهوية الوطنية (اختياري)
                </FieldLabel>
                <Input
                  id="student-national-id"
                  aria-invalid={!!errors.national_id}
                  {...register("national_id")}
                />
                <FieldError
                  errors={errors.national_id ? [errors.national_id] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.birth_date}>
                <FieldLabel htmlFor="student-birth-date">
                  تاريخ الميلاد (اختياري)
                </FieldLabel>
                <Input
                  id="student-birth-date"
                  type="date"
                  aria-invalid={!!errors.birth_date}
                  {...register("birth_date")}
                />
                <FieldError
                  errors={errors.birth_date ? [errors.birth_date] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Field data-invalid={!!errors.gender}>
                <FieldLabel>الجنس</FieldLabel>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select
                      items={genderOptions}
                      value={field.value}
                      onValueChange={field.onChange}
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
              <Field data-invalid={!!errors.quran_path}>
                <FieldLabel>المسار القرآني</FieldLabel>
                <Controller
                  control={control}
                  name="quran_path"
                  render={({ field }) => (
                    <Select
                      items={pathItems}
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={noPath || fixedPath !== null}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={
                            noPath ? "لا يوجد مسار" : "اختر المسار القرآني"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(pathItems).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {fixedPath ? (
                  <FieldDescription>
                    جميع طلاب هذه الفئة على نفس المسار.
                  </FieldDescription>
                ) : null}
                <FieldError
                  errors={errors.quran_path ? [errors.quran_path] : undefined}
                />
              </Field>
              <Field data-invalid={!!errors.educational_stage}>
                <FieldLabel>الفئة</FieldLabel>
                <Controller
                  control={control}
                  name="educational_stage"
                  render={({ field }) => (
                    <Select
                      items={stageItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر الفئة" />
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
                  errors={
                    errors.educational_stage
                      ? [errors.educational_stage]
                      : undefined
                  }
                />
              </Field>
            </div>

            <Field data-invalid={!!errors.medical_notes}>
              <FieldLabel htmlFor="student-medical-notes">
                ملاحظات طبية (اختياري)
              </FieldLabel>
              <Textarea
                id="student-medical-notes"
                rows={2}
                {...register("medical_notes")}
              />
              <FieldError
                errors={
                  errors.medical_notes ? [errors.medical_notes] : undefined
                }
              />
            </Field>

            <div className="space-y-3 rounded-lg border border-border p-3">
              <p className="text-sm font-semibold text-foreground">
                بيانات إضافية (اختياري)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Field data-invalid={!!errors.address}>
                  <FieldLabel htmlFor="student-address">العنوان</FieldLabel>
                  <Input
                    id="student-address"
                    aria-invalid={!!errors.address}
                    {...register("address")}
                  />
                  <FieldError
                    errors={errors.address ? [errors.address] : undefined}
                  />
                </Field>
                <Field data-invalid={!!errors.school}>
                  <FieldLabel htmlFor="student-school">المدرسة</FieldLabel>
                  <Input
                    id="student-school"
                    aria-invalid={!!errors.school}
                    {...register("school")}
                  />
                  <FieldError
                    errors={errors.school ? [errors.school] : undefined}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field data-invalid={!!errors.mother_phone}>
                  <FieldLabel htmlFor="student-mother-phone">
                    هاتف الأم
                  </FieldLabel>
                  <Input
                    id="student-mother-phone"
                    aria-invalid={!!errors.mother_phone}
                    {...register("mother_phone")}
                  />
                  <FieldError
                    errors={
                      errors.mother_phone ? [errors.mother_phone] : undefined
                    }
                  />
                </Field>
                <Field data-invalid={!!errors.father_phone}>
                  <FieldLabel htmlFor="student-father-phone">
                    هاتف الأب
                  </FieldLabel>
                  <Input
                    id="student-father-phone"
                    aria-invalid={!!errors.father_phone}
                    {...register("father_phone")}
                  />
                  <FieldError
                    errors={
                      errors.father_phone ? [errors.father_phone] : undefined
                    }
                  />
                </Field>
              </div>
              {mode === "create" ? (
                <p className="text-xs text-muted-foreground">
                  إذا تُرك حقل &quot;ولي الأمر&quot; أعلاه بلا تحديد وأُدخل هاتف
                  الأب، سينشئ النظام تلقائيًا حساب ولي أمر ويربطه بالطالب (أو
                  يربطه بحساب موجود إن كان الرقم مسجّلاً مسبقًا).
                </p>
              ) : null}
              <Field data-invalid={!!errors.health_insurance}>
                <FieldLabel htmlFor="student-health-insurance">
                  التأمين الصحي
                </FieldLabel>
                <Input
                  id="student-health-insurance"
                  aria-invalid={!!errors.health_insurance}
                  {...register("health_insurance")}
                />
                <FieldError
                  errors={
                    errors.health_insurance
                      ? [errors.health_insurance]
                      : undefined
                  }
                />
              </Field>
            </div>

            {canViewFinancial ? (
              <div className="space-y-3 rounded-lg border border-border p-3">
                <p className="text-sm font-semibold text-foreground">
                  البيانات المالية
                </p>
                <Field data-invalid={!!errors.amount_paid}>
                  <FieldLabel htmlFor="student-amount-paid">
                    المبلغ المدفوع (اختياري)
                  </FieldLabel>
                  <Input
                    id="student-amount-paid"
                    type="number"
                    min={0}
                    step="0.01"
                    aria-invalid={!!errors.amount_paid}
                    {...register("amount_paid")}
                  />
                  <FieldError
                    errors={
                      errors.amount_paid ? [errors.amount_paid] : undefined
                    }
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field data-invalid={!!errors.discount_name}>
                    <FieldLabel htmlFor="student-discount-name">
                      اسم الخصم (اختياري)
                    </FieldLabel>
                    <Input
                      id="student-discount-name"
                      placeholder="مثال: منحة الأخوة"
                      aria-invalid={!!errors.discount_name}
                      {...register("discount_name")}
                    />
                    <FieldError
                      errors={
                        errors.discount_name
                          ? [errors.discount_name]
                          : undefined
                      }
                    />
                  </Field>
                  <Field data-invalid={!!errors.discount_value}>
                    <FieldLabel htmlFor="student-discount-value">
                      قيمة الخصم (اختياري)
                    </FieldLabel>
                    <Input
                      id="student-discount-value"
                      type="number"
                      min={0}
                      step="0.01"
                      aria-invalid={!!errors.discount_value}
                      {...register("discount_value")}
                    />
                    <FieldError
                      errors={
                        errors.discount_value
                          ? [errors.discount_value]
                          : undefined
                      }
                    />
                  </Field>
                </div>
              </div>
            ) : null}

            {mode === "create" ? (
              <Field className="rounded-lg border border-border p-3">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <Controller
                    control={control}
                    name="create_user"
                    render={({ field }) => (
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  إنشاء حساب دخول للطالب
                </label>
                {createUserAccount ? (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field data-invalid={!!errors.email}>
                      <FieldLabel htmlFor="student-email">
                        البريد الإلكتروني
                      </FieldLabel>
                      <Input
                        id="student-email"
                        type="email"
                        aria-invalid={!!errors.email}
                        {...register("email")}
                      />
                      <FieldError
                        errors={errors.email ? [errors.email] : undefined}
                      />
                    </Field>
                    <Field data-invalid={!!errors.password}>
                      <FieldLabel htmlFor="student-password">
                        كلمة المرور
                      </FieldLabel>
                      <Input
                        id="student-password"
                        type="password"
                        autoComplete="new-password"
                        aria-invalid={!!errors.password}
                        {...register("password")}
                      />
                      <FieldError
                        errors={errors.password ? [errors.password] : undefined}
                      />
                    </Field>
                  </div>
                ) : null}
              </Field>
            ) : null}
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
