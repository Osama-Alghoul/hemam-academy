"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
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

const LOGO_URL =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/icon.png-Ntpg7MjmMaSVWu9wuNei5yqiPeSqTK.jpeg";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/";

  const [state, formAction, isPending] = useActionState(loginAction, null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  function showToast() {
    toast.add({
      title: "نسيت كلمة المرور",
      description: "يرجى التواصل مع مدير النظام لإعادة تعيين كلمة المرور.",
      type: "info",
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
              <img
                src={LOGO_URL}
                alt="أكاديمية الصفوة"
                className="relative h-16 w-16 rounded-2xl object-cover shadow-sm ring-2 ring-primary/20"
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
          {state?.message && !state.success && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">{state.message}</p>
                {state.errors && (
                  <ul className="mt-1 list-inside list-disc text-xs space-y-0.5">
                    {Object.values(state.errors)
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
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="redirectTo" value={from} />

            {/* Email Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-bold text-foreground"
              >
                البريد الإلكتروني
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-muted-foreground">
                  <Mail className="size-4" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-input bg-background/70 py-2.5 pr-10 pl-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20 focus:outline-none transition"
                />
              </div>
              {state?.errors?.email && (
                <p className="text-xs text-destructive">
                  {state.errors.email[0]}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-foreground"
                >
                  كلمة المرور
                </label>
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
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-muted-foreground">
                  <Lock className="size-4" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-input bg-background/70 py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20 focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground hover:text-foreground"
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
              {state?.errors?.password && (
                <p className="text-xs text-destructive">
                  {state.errors.password[0]}
                </p>
              )}
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-2 pt-1">
              <input
                id="remember"
                name="remember"
                type="checkbox"
                defaultChecked
                className="size-4 rounded border-input text-primary focus:ring-primary/30"
              />
              <label
                htmlFor="remember"
                className="text-xs text-muted-foreground select-none cursor-pointer"
              >
                تذكرني على هذا الجهاز
              </label>
            </div>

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
}
