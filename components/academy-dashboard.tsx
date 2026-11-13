"use client";

import { useState } from "react";
import Link from "next/link";
import { type PermissionKey } from "./permission-context";
import {
  BookOpen,
  Bug,
  Check,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { navLinks } from "./layout/navLinks";
import type { AdminDashboardResource } from "@/lib/api/resources/dashboard";

const TEACHER_ROLES = new Set([
  "quran_teacher",
  "group_guide",
  "sports_officer",
]);

export interface AcademyDashboardProps {
  dashboard: AdminDashboardResource;
  attendanceRatePct: number | null;
  weeklyAttendance: { day: string; pct: number }[];
  // Every viewer of this dashboard holds dashboard.admin (super_admin or
  // general_manager), and both hold bug_reports.view. null when it failed.
  pendingBugReports: number | null;
}

export default function AcademyDashboard({
  dashboard,
  attendanceRatePct,
  weeklyAttendance,
  pendingBugReports,
}: AcademyDashboardProps) {
  const [active, setActive] = useState<PermissionKey>("dashboard");

  const activeLabel =
    navLinks.find((item) => item.key === active)?.label ?? "لوحة التحكم";
  const isDashboard = active === "dashboard";

  const teacherCount = dashboard.users_summary.by_role
    .filter((r) => TEACHER_ROLES.has(r.role))
    .reduce((sum, r) => sum + r.count, 0);

  const stats = [
    {
      label: "إجمالي الطلاب",
      value: String(dashboard.students_summary.total),
      note: `${dashboard.students_summary.active} نشط`,
      icon: GraduationCap,
      tone: "blue",
    },
    {
      label: "نسبة الحضور اليوم",
      value:
        attendanceRatePct !== null ? `${attendanceRatePct.toFixed(0)}%` : "-",
      note: `${dashboard.educational_groups_summary.total_students_in_groups} طالب مسجل بالمجموعات`,
      icon: ClipboardCheck,
      tone: "green",
    },
    {
      label: "الحلقات النشطة",
      value: String(dashboard.quran_circles_summary.active_circles),
      note: `من إجمالي ${dashboard.quran_circles_summary.total_circles} حلقة`,
      icon: BookOpen,
      tone: "gold",
    },
    {
      label: "المعلمون",
      value: String(teacherCount),
      note: `من إجمالي ${dashboard.users_summary.total} مستخدم`,
      icon: Users,
      tone: "navy",
    },
  ];

  const maxWeeklyPct = Math.max(1, ...weeklyAttendance.map((d) => d.pct));

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">
          {isDashboard ? "نظرة عامة" : "إدارة الأكاديمية"}
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          {activeLabel}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {isDashboard
            ? "إليك ملخص أداء الأكاديمية لهذا اليوم."
            : `استعرض وأدر بيانات قسم ${activeLabel} من الواجهة التجريبية.`}
        </p>
      </section>
      {isDashboard ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, note, icon: Icon, tone }) => (
              <div
                key={label}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{label}</p>
                    <p className="mt-3 text-3xl font-bold text-primary">
                      {value}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl p-3 ${tone === "gold" ? "bg-accent/15 text-accent" : tone === "green" ? "bg-emerald-50 text-emerald-600" : tone === "navy" ? "bg-primary/10 text-primary" : "bg-sky-50 text-sky-600"}`}
                  >
                    <Icon className="size-5" />
                  </div>
                </div>
                <p className="mt-4 flex items-center gap-1 text-xs font-medium text-emerald-600">
                  <Check className="size-3" />
                  {note}
                </p>
              </div>
            ))}
            <Link
              href="/bug-reports"
              className="rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-destructive/40"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    الشكاوى وبلاغات الأخطاء
                  </p>
                  <p className="mt-3 text-3xl font-bold text-primary">
                    {pendingBugReports ?? "-"}
                  </p>
                </div>
                <div className="rounded-xl bg-destructive/10 p-3 text-destructive">
                  <Bug className="size-5" />
                </div>
              </div>
              <p className="mt-4 text-xs font-medium text-muted-foreground">
                بلاغ قيد الانتظار - اضغط لعرض الكل
              </p>
            </Link>
          </section>
          <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-6">
                <h3 className="font-bold text-primary">الحضور هذا الأسبوع</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  نسبة الحضور اليومية للطلاب
                </p>
              </div>
              {weeklyAttendance.length === 0 ? (
                <p className="flex h-52 items-center justify-center text-sm text-muted-foreground">
                  تعذر تحميل بيانات الحضور هذا الأسبوع.
                </p>
              ) : (
                <div className="flex h-52 items-end justify-between gap-2 px-2">
                  {weeklyAttendance.map(({ day, pct }, i) => (
                    <div
                      key={`${day}-${i}`}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span className="text-[10px] font-bold text-primary">
                        {pct.toFixed(0)}%
                      </span>
                      <div
                        className="w-full max-w-10 rounded-t-lg bg-primary/10"
                        style={{ height: `${(pct / maxWeeklyPct) * 100}%` }}
                      >
                        <div
                          className="h-full w-full rounded-t-lg bg-primary"
                          style={{
                            opacity:
                              i === weeklyAttendance.length - 1 ? 1 : 0.72,
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {day}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-primary">
                    أحدث الطلاب المسجلين
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    آخر الطلاب المضافين للأكاديمية
                  </p>
                </div>
                <BookOpen className="size-5 text-accent" />
              </div>
              <div className="space-y-4">
                {dashboard.recent_activity.recent_students.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    لا يوجد طلاب مضافون مؤخراً.
                  </p>
                ) : (
                  dashboard.recent_activity.recent_students.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-semibold">{student.full_name}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {new Date(student.created_at).toLocaleDateString(
                            "ar",
                          )}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                        {student.quran_path}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
          <section className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-primary p-6 text-primary-foreground lg:col-span-2">
              <p className="mb-2 text-sm text-primary-foreground/70">
                الفصل الدراسي الحالي
              </p>
              <h3 className="text-xl font-bold">
                {dashboard.academic_terms_summary.current_term?.name ??
                  "لا يوجد فصل نشط"}
              </h3>
              {dashboard.academic_terms_summary.current_term ? (
                <p className="mt-2 text-sm text-primary-foreground/75">
                  {dashboard.academic_terms_summary.current_term.start_date} -{" "}
                  {dashboard.academic_terms_summary.current_term.end_date}
                </p>
              ) : null}
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <p className="text-sm font-semibold text-muted-foreground">
                إجمالي أولياء الأمور
              </p>
              <p className="mt-2 text-3xl font-bold text-primary">
                {dashboard.parents_summary.total}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                ولي أمر مسجل في الأكاديمية
              </p>
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          <div className="flex min-h-64 flex-col items-center justify-center text-center">
            <div className="mb-4 rounded-2xl bg-primary/10 p-4 text-primary">
              <ShieldCheck className="size-8" />
            </div>
            <h3 className="text-xl font-bold text-primary">
              قسم {activeLabel}
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              هذه شاشة عرض تجريبية لقسم {activeLabel}. يمكنك التنقل بين الأقسام
              من القائمة الجانبية.
            </p>
            <button
              onClick={() => setActive("dashboard")}
              className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
            >
              العودة إلى لوحة التحكم
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
