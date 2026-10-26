"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, Loader2 } from "lucide-react";
import type { UserResource } from "@/lib/auth";
import {
  defaultGender,
  restrictGenderLabels,
  staffGenderLabels,
} from "@/lib/gender";
import { roleCombinationNotes } from "@/lib/roles";
import { useUser } from "@/components/user-context";
import type { RoleResource } from "@/lib/api/resources/roles";
import {
  createUser,
  updateUser,
  type StoreUserRequest,
  type UpdateUserRequest,
} from "@/lib/api/resources/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import { PermissionsInfoDialog } from "./permissions-info-dialog";

// Roles that may have no gender (see User::GENDER_* on the BE).
const NON_STAFF_ROLES = ["super_admin", "parent", "student"];

const noGenderLabel = "غير محدد (ولي أمر / مدير النظام)";

function buildSchema(mode: "create" | "edit") {
  return z
    .object({
      name: z.string().trim().min(1, "الاسم مطلوب."),
      email: z
        .string()
        .trim()
        .min(1, "البريد الإلكتروني مطلوب.")
        .email("صيغة البريد الإلكتروني غير صحيحة."),
      phone: z.string().trim().optional(),
      password: z.string().optional(),
      is_active: z.boolean(),
      roles: z.array(z.string()).min(1, "اختر دوراً واحداً على الأقل."),
      gender: z.enum(["male", "female", "none"]),
    })
    .superRefine((values, ctx) => {
      // Mirrors GenderSeparation::validateUserGender(): every staff role
      // needs a gender, only super_admin/parent/student may go without.
      const isStaff = values.roles.some((r) => !NON_STAFF_ROLES.includes(r));
      if (isStaff && values.gender === "none") {
        ctx.addIssue({
          code: "custom",
          path: ["gender"],
          message: "يرجى تحديد جنس الموظف.",
        });
      }
      const password = values.password?.trim() ?? "";
      if (mode === "create" && password.length < 8) {
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "كلمة المرور يجب ألا تقل عن 8 أحرف.",
        });
      }
      if (mode === "edit" && password.length > 0 && password.length < 8) {
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "كلمة المرور يجب ألا تقل عن 8 أحرف.",
        });
      }
    });
}

type UserFormValues = z.infer<ReturnType<typeof buildSchema>>;

export interface UserFormDialogProps {
  mode: "create" | "edit";
  user?: UserResource;
  roles: RoleResource[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function UserFormDialog({
  mode,
  user,
  roles,
  open,
  onOpenChange,
  onSuccess,
}: UserFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [showPermissionsInfo, setShowPermissionsInfo] = useState(false);
  const schema = useMemo(() => buildSchema(mode), [mode]);
  const { user: viewer } = useUser();
  // A restricted viewer only manages accounts of their own gender (plus
  // gender-less parent accounts).
  const genderOptions: Record<string, string> = {
    ...restrictGenderLabels(staffGenderLabels, viewer, user?.gender),
    none: noGenderLabel,
  };
  const initialGender = (
    user ? (user.gender ?? "none") : defaultGender(viewer, "none")
  ) as UserFormValues["gender"];

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      phone: user?.phone ?? "",
      password: "",
      is_active: user?.is_active ?? true,
      roles: user?.roles ?? [],
      gender: initialGender,
    },
  });

  // The dialog's own React instance can outlive a single open/close cycle
  // (the "create" key stays the same across every create-mode open, so no
  // remount happens between them) - without this, whatever was last typed
  // (or a previous edit's loaded values) stays in the fields on reopen.
  // Reset to the correct defaults every time the dialog opens instead of
  // relying on mount-time defaultValues alone.
  useEffect(() => {
    if (open) {
      reset({
        name: user?.name ?? "",
        email: user?.email ?? "",
        phone: user?.phone ?? "",
        password: "",
        is_active: user?.is_active ?? true,
        roles: user?.roles ?? [],
        gender: initialGender,
      });
    }
  }, [open, user, initialGender, reset]);

  // What the picked combination means in practice (warn only, never blocks).
  const roleNotes = roleCombinationNotes(watch("roles"));

  function onSubmit(values: UserFormValues) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createUser({
              name: values.name,
              email: values.email,
              phone: values.phone || null,
              password: values.password ?? "",
              is_active: values.is_active,
              roles: values.roles,
              gender: values.gender === "none" ? null : values.gender,
            } satisfies StoreUserRequest)
          : await updateUser(user!.id, {
              name: values.name,
              email: values.email,
              phone: values.phone || null,
              ...(values.password ? { password: values.password } : {}),
              is_active: values.is_active,
              roles: values.roles,
              gender: values.gender === "none" ? null : values.gender,
            } satisfies UpdateUserRequest);

      if (!result.success) {
        const knownFields: (keyof UserFormValues)[] = [
          "name",
          "email",
          "phone",
          "password",
          "roles",
          "gender",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof UserFormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title:
            mode === "create" ? "تعذر إنشاء المستخدم" : "تعذر تحديث المستخدم",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: mode === "create" ? "تم إنشاء المستخدم" : "تم تحديث المستخدم",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === "create" ? "إضافة مستخدم" : "تعديل المستخدم"}
            </DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "أدخل بيانات المستخدم الجديد وحدد أدواره."
                : "حدّث بيانات المستخدم. اترك كلمة المرور فارغة للإبقاء عليها كما هي."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)}>
            <FieldGroup className="gap-4">
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="user-name">الاسم</FieldLabel>
                <Input
                  id="user-name"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FieldError errors={errors.name ? [errors.name] : undefined} />
              </Field>

              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="user-email">البريد الإلكتروني</FieldLabel>
                <Input
                  id="user-email"
                  type="email"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />
                <FieldError
                  errors={errors.email ? [errors.email] : undefined}
                />
              </Field>

              <Field data-invalid={!!errors.phone}>
                <FieldLabel htmlFor="user-phone">الجوال</FieldLabel>
                <Input
                  id="user-phone"
                  aria-invalid={!!errors.phone}
                  {...register("phone")}
                />
                <FieldError
                  errors={errors.phone ? [errors.phone] : undefined}
                />
              </Field>

              <Field data-invalid={!!errors.gender}>
                <FieldLabel>الجنس</FieldLabel>
                <Controller
                  control={control}
                  name="gender"
                  render={({ field }) => (
                    <Select
                      items={genderOptions}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "none")}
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

              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="user-password">
                  {mode === "create"
                    ? "كلمة المرور"
                    : "كلمة المرور الجديدة (اختياري)"}
                </FieldLabel>
                <Input
                  id="user-password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                <FieldError
                  errors={errors.password ? [errors.password] : undefined}
                />
              </Field>

              <Field data-invalid={!!errors.roles}>
                <div className="flex">
                  <FieldLabel>الأدوار</FieldLabel>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    // className="absolute top-2 left-2"
                    aria-label="شرح الصلاحيات"
                    title="شرح الصلاحيات"
                    onClick={() => setShowPermissionsInfo(true)}
                  >
                    <Info />
                  </Button>
                </div>

                <Controller
                  control={control}
                  name="roles"
                  render={({ field }) => (
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3">
                      {roles.map((role) => (
                        <label
                          key={role.id}
                          className="flex items-start gap-2 text-sm text-foreground"
                        >
                          <Checkbox
                            className="mt-0.5"
                            checked={field.value.includes(role.name)}
                            onCheckedChange={(checked) => {
                              field.onChange(
                                checked
                                  ? [...field.value, role.name]
                                  : field.value.filter((r) => r !== role.name),
                              );
                            }}
                          />
                          <span className="flex flex-col">
                            <span>{role.label}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                />
                <FieldError
                  errors={errors.roles ? [errors.roles] : undefined}
                />
                {roleNotes.length > 0 ? (
                  <div className="space-y-1.5 rounded-md border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
                    {roleNotes.map((note) => (
                      <p
                        key={note}
                        className="flex gap-2 text-sm text-amber-900 dark:text-amber-200"
                      >
                        <Info className="mt-0.5 size-4 shrink-0" />
                        {note}
                      </p>
                    ))}
                  </div>
                ) : null}
              </Field>

              <Field
                orientation="horizontal"
                className="items-center justify-between"
              >
                <FieldLabel htmlFor="user-active">الحساب نشط</FieldLabel>
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <Switch
                      id="user-active"
                      dir="ltr"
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
                  "إنشاء"
                ) : (
                  "حفظ التغييرات"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <PermissionsInfoDialog
        roles={roles}
        open={showPermissionsInfo}
        onOpenChange={setShowPermissionsInfo}
      />
    </>
  );
}
