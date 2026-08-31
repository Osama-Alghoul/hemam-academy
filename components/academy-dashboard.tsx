"use client";

import { useState, useEffect } from "react";
import { type PermissionKey } from "./permission-context";
import {
  BookOpen,
  CalendarDays,
  Check,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { navLinks } from "./layout/navLinks";

const stats = [
  {
    label: "إجمالي الطلاب",
    value: "248",
    note: "+12 هذا الشهر",
    icon: GraduationCap,
    tone: "blue",
  },
  {
    label: "نسبة الحضور اليوم",
    value: "94%",
    note: "+3.2% من الأمس",
    icon: ClipboardCheck,
    tone: "green",
  },
  {
    label: "الحلقات النشطة",
    value: "32",
    note: "8 حلقات تبدأ اليوم",
    icon: BookOpen,
    tone: "gold",
  },
  {
    label: "المعلمون",
    value: "46",
    note: "3 طلبات انضمام",
    icon: Users,
    tone: "navy",
  },
];
const sessions = [
  {
    name: "حلقة النور",
    teacher: "أ. محمد العتيبي",
    time: "04:00 م",
    progress: "88%",
    color: "bg-primary",
  },
  {
    name: "حلقة الإتقان",
    teacher: "أ. سارة القحطاني",
    time: "05:30 م",
    progress: "72%",
    color: "bg-emerald-500",
  },
  {
    name: "حلقة التلاوة",
    teacher: "أ. خالد الشهري",
    time: "07:00 م",
    progress: "64%",
    color: "bg-accent",
  },
];

export default function AcademyDashboard() {
  const [active, setActive] = useState<PermissionKey>("dashboard");

  useEffect(() => {
    try {
      const match = document.cookie
        .split("; ")
        .find((row) => row.startsWith("user_data="));
      if (match) {
        decodeURIComponent(match.split("=")[1]);
      }
    } catch {
      // ignore
    }
  }, []);

  const activeLabel =
    navLinks.find((item) => item.key === active)?.label ?? "لوحة التحكم";
  const isDashboard = active === "dashboard";
  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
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
        </div>
        <button className="flex w-fit items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90">
          <CalendarDays className="size-4" />
          عرض جدول اليوم
        </button>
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
          </section>
          <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-primary">الحضور هذا الأسبوع</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    متوسط الحضور اليومي للطلاب
                  </p>
                </div>
                <button className="text-xs font-bold text-primary hover:underline">
                  التقرير الكامل
                </button>
              </div>
              <div className="flex h-52 items-end justify-between gap-2 px-2">
                {[
                  "السبت",
                  "الأحد",
                  "الإثنين",
                  "الثلاثاء",
                  "الأربعاء",
                  "الخميس",
                  "الجمعة",
                ].map((day, i) => (
                  <div
                    key={day}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <span className="text-[10px] font-bold text-primary">
                      {[88, 94, 91, 96, 89, 93, 95][i]}%
                    </span>
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-primary/10"
                      style={{
                        height: `${[68, 84, 76, 90, 70, 80, 86][i]}%`,
                      }}
                    >
                      <div
                        className="h-full w-full rounded-t-lg bg-primary"
                        style={{ opacity: i === 3 ? 1 : 0.72 }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {day}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-primary">الحلقات اليوم</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    تقدم الحلقات النشطة
                  </p>
                </div>
                <BookOpen className="size-5 text-accent" />
              </div>
              <div className="space-y-5">
                {sessions.map((session) => (
                  <div key={session.name}>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold">{session.name}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {session.teacher} · {session.time}
                        </p>
                      </div>
                      <span className="font-bold text-primary">
                        {session.progress}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${session.color}`}
                        style={{ width: session.progress }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-primary p-6 text-primary-foreground lg:col-span-2">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <p className="mb-2 text-sm text-primary-foreground/70">
                    تذكير اليوم
                  </p>
                  <h3 className="text-xl font-bold">اجتماع المعلمين الشهري</h3>
                  <p className="mt-2 text-sm text-primary-foreground/75">
                    قاعة الاجتماعات الرئيسية · ٠٨:٠٠ مساءً
                  </p>
                </div>
                <button className="flex w-fit items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-primary hover:brightness-105">
                  <CalendarDays className="size-4" />
                  فتح التقويم
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <p className="text-sm font-semibold text-muted-foreground">
                رسائل معلقة
              </p>
              <p className="mt-2 text-3xl font-bold text-primary">
                {/* {notice ? "4" : "3"} */}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                طلبات تحتاج إلى مراجعتك
              </p>
              <button
                // onClick={() => setNotice(true)}
                className="mt-4 text-xs font-bold text-primary hover:underline"
              >
                مراجعة الطلبات ←
              </button>
            </div>{" "}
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
              من القائمة الجانبية وتغيير الدور لرؤية الصلاحيات المختلفة.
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
