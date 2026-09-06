"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginAction, type ActionResponse } from "@/app/actions/auth";
import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import Image from "next/image";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "البريد الإلكتروني مطلوب.")
    .email("صيغة البريد الإلكتروني غير صحيحة."),
  password: z.string().min(1, "كلمة المرور مطلوبة."),
  remember: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const LoginPage = () => {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/";

  const [actionState, setActionState] = useState<ActionResponse | null>(null);
  const [isPending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  function showToast() {
    toast.add({
      title: "نسيت كلمة المرور",
      description: "يرجى التواصل مع مدير النظام لإعادة تعيين كلمة المرور.",
      type: "info",
    });
  }

  function onSubmit(values: LoginFormValues) {
    const formData = new FormData();
    formData.append("email", values.email);
    formData.append("password", values.password);
    formData.append("redirectTo", from);
    if (values.remember) {
      formData.append("remember", "on");
    }

    startTransition(async () => {
      const result = await loginAction(formData);
      setActionState(result);
    });
  }

  return (
    <div
      dir="rtl"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-linear-to-br from-background via-secondary/30 to-background p-4 sm:p-6 lg:p-8"
    >
      {/* Background Decorative Blobs */}
      <div className="pointer-events-none absolute -top-40 right-1/4 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />

      <div className="relative w-full max-w-md">
        {/* Card Container */}
        <div className="overflow-hidden rounded-3xl border border-border bg-card/85 p-6 shadow-xl backdrop-blur-md sm:p-8">
          {/* Header */}
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="relative mb-4 flex items-center justify-center">
              <div className="absolute -inset-2 rounded-2xl bg-linear-to-r from-primary to-accent opacity-20 blur-md" />
              <Image
                src="/icon.jpeg"
                alt="أكاديمية الصفوة"
                loading="eager"
                width={100}
                height={100}
                className="relative h-24 w-24 rounded-2xl object-cover shadow-sm ring-2 ring-primary/20"
              />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              أكاديمية الصفوة
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              منصة إدارة الأكاديمية والمسارات القرآنية
            </p>
          </div>

          {/* Error Message Alert */}
          {actionState?.message && !actionState.success && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">{actionState.message}</p>
                {actionState.errors && (
                  <ul className="mt-1 list-inside list-disc text-xs space-y-0.5">
                    {Object.values(actionState.errors)
                      .flat()
                      .map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FieldGroup className="gap-4">
              {/* Email Field */}
              <Field data-invalid={!!errors.email}>
                <FieldLabel
                  htmlFor="email"
                  className="text-xs font-bold text-foreground"
                >
                  البريد الإلكتروني
                </FieldLabel>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-3.5 text-muted-foreground">
                    <Mail className="size-4" />
                  </div>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    aria-invalid={!!errors.email}
                    className="h-auto rounded-xl bg-background/70 py-2.5 pr-10 pl-3 text-sm focus-visible:bg-background"
                    {...register("email")}
                  />
                </div>
                <FieldError
                  errors={errors.email ? [errors.email] : undefined}
                />
              </Field>

              {/* Password Field */}
              <Field data-invalid={!!errors.password}>
                <div className="flex items-center justify-between">
                  <FieldLabel
                    htmlFor="password"
                    className="text-xs font-bold text-foreground"
                  >
                    كلمة المرور
                  </FieldLabel>
                  <Button
                    type="button"
                    onClick={showToast}
                    variant="link"
                    className="h-auto p-0 text-xs text-primary font-normal hover:underline"
                  >
                    نسيت كلمة المرور؟
                  </Button>
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-3.5 text-muted-foreground">
                    <Lock className="size-4" />
                  </div>
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    aria-invalid={!!errors.password}
                    className="h-auto rounded-xl bg-background/70 py-2.5 pr-10 pl-10 text-sm focus-visible:bg-background"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 left-0 z-10 flex items-center pl-3 text-muted-foreground hover:text-foreground"
                    aria-label={
                      showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                <FieldError
                  errors={errors.password ? [errors.password] : undefined}
                />
              </Field>

              {/* Remember Me */}
              <Field
                orientation="horizontal"
                className="items-center gap-2 pt-1"
              >
                <Controller
                  control={control}
                  name="remember"
                  render={({ field }) => (
                    <Checkbox
                      id="remember"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <FieldLabel
                  htmlFor="remember"
                  className="text-xs font-normal text-muted-foreground"
                >
                  تذكرني على هذا الجهاز
                </FieldLabel>
              </Field>
            </FieldGroup>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isPending}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 px-4 text-sm font-bold text-primary-foreground shadow-md transition hover:bg-primary/90 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-70 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>جاري تسجيل الدخول...</span>
                </>
              ) : (
                <>
                  <span>تسجيل الدخول</span>
                  <ArrowLeft className="size-4" />
                </>
              )}
            </button>
          </form>

          {/* Footer Features */}
          <div className="mt-8 border-t border-border pt-6 text-center">
            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-accent" />
                اتصال آمن ومشفّر
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <GraduationCap className="size-3.5 text-primary" />
                نظام إدارة الحلقات
              </span>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground/80">
              © 2026 رواد الهمم — جميع الحقوق محفوظة
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
