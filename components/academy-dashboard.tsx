"use client";

import { useState, useEffect } from "react";
import { usePermission, type PermissionKey } from "./permission-context";
import { logoutAction } from "@/app/actions/auth";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileBarChart,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";

const logo =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/icon.png-Ntpg7MjmMaSVWu9wuNei5yqiPeSqTK.jpeg";
const nav: {
  key: PermissionKey;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { key: "dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { key: "students", label: "الطلاب", icon: GraduationCap },
  { key: "teachers", label: "المعلمون", icon: UserRound },
  { key: "attendance", label: "الحضور والغياب", icon: ClipboardCheck },
  { key: "quran", label: "الحلقات القرآنية", icon: BookOpen },
  { key: "workshops", label: "الدورات والورش", icon: CalendarDays },
  { key: "reports", label: "التقارير", icon: FileBarChart },
  { key: "users", label: "المستخدمون والصلاحيات", icon: Users },
  { key: "settings", label: "الإعدادات", icon: Settings },
];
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
  const { role, setRole, can } = usePermission();
  const [active, setActive] = useState<PermissionKey>("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [userDropdown, setUserDropdown] = useState(false);
  const [user, setUser] = useState<{ name?: string; email?: string } | null>(null);

  useEffect(() => {
    try {
      const match = document.cookie
        .split("; ")
        .find((row) => row.startsWith("user_data="));
      if (match) {
        const raw = decodeURIComponent(match.split("=")[1]);
        setUser(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
  }, []);

  const visibleNav = nav.filter((item) => can(item.key));
  const activeLabel =
    nav.find((item) => item.key === active)?.label ?? "لوحة التحكم";
  const isDashboard = active === "dashboard";
  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground">
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col border-l border-border bg-sidebar p-5 shadow-sm transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="mb-9 flex items-center gap-3">
          <img
            src={logo}
            alt="أكاديمية الصفوة القرآنية"
            className="h-14 w-14 rounded-xl object-cover"
          />
          <div>
            <p className="font-serif text-lg font-bold text-primary">
              أكاديمية الصفوة
            </p>
            <p className="text-xs text-muted-foreground">
              لتحفيظ القرآن الكريم
            </p>
          </div>
          <button
            aria-label="إغلاق القائمة"
            onClick={() => setMobileOpen(false)}
            className="mr-auto lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {visibleNav.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => {
                setActive(key);
                setMobileOpen(false);
              }}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${active === key ? "bg-primary text-primary-foreground shadow-sm" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}
            >
              <Icon className="size-4.5" />
              {label}
            </button>
          ))}
        </nav>
        <div className="space-y-3">
          <div className="rounded-2xl bg-primary/5 p-4">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="size-5 text-accent" />
              <span className="text-xs font-bold text-primary">
                وضع العرض التجريبي
              </span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              غيّر الدور لرؤية الصلاحيات المختلفة في الواجهة.
            </p>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as typeof role)}
              className="mt-3 w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
            >
              <option value="admin">مدير النظام</option>
              <option value="supervisor">مشرف أكاديمي</option>
              <option value="teacher">معلم</option>
            </select>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs font-bold text-destructive transition hover:bg-destructive/10"
            >
              <LogOut className="size-4" />
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>
      {mobileOpen && (
        <button
          aria-label="إغلاق القائمة"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-primary/20 lg:hidden"
        />
      )}
      <div className="lg:pr-72">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-border bg-background/95 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <button
              aria-label="فتح القائمة"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 hover:bg-muted lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <div>
              <p className="text-sm text-muted-foreground">
                الأحد، ٢٤ أغسطس ٢٠٢٦
              </p>
              <h1 className="text-xl font-bold tracking-tight md:text-2xl">
                صباح الخير، أحمد
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-5">
            <div className="hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground md:flex">
              <Search className="size-4" />
              <span>ابحث في الأكاديمية...</span>
              <kbd className="mr-4 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                ⌘ K
              </kbd>
            </div>
            <button
              onClick={() => setNotice(!notice)}
              aria-label="الإشعارات"
              className="relative rounded-xl p-2.5 hover:bg-muted"
            >
              <Bell className="size-5 text-muted-foreground" />
              {notice && (
                <span className="absolute right-0 top-0 size-2.5 rounded-full bg-accent" />
              )}
            </button>
            <div className="relative">
              <button
                onClick={() => setUserDropdown(!userDropdown)}
                className="flex items-center gap-2 border-r border-border pr-3 hover:opacity-80 transition cursor-pointer"
              >
                <div className="flex size-9 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                  {user?.name ? user.name.charAt(0) : "م"}
                </div>
                <div className="hidden text-right md:block">
                  <p className="text-sm font-semibold">{user?.name || "مدير النظام"}</p>
                  <p className="text-xs text-muted-foreground">{user?.email || "admin@hemam.org"}</p>
                </div>
                <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
              </button>

              {userDropdown && (
                <div className="absolute left-0 top-full mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="border-b border-border p-3 text-right">
                    <p className="text-sm font-bold text-foreground">{user?.name || "مدير النظام"}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email || "admin@hemam.org"}</p>
                  </div>
                  <form action={logoutAction} className="mt-1">
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-xl p-2.5 text-xs font-semibold text-destructive hover:bg-destructive/10 transition cursor-pointer"
                    >
                      <LogOut className="size-4" />
                      تسجيل الخروج
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>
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
                      <h3 className="font-bold text-primary">
                        الحضور هذا الأسبوع
                      </h3>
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
                      <h3 className="text-xl font-bold">
                        اجتماع المعلمين الشهري
                      </h3>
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
                    {notice ? "4" : "3"}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    طلبات تحتاج إلى مراجعتك
                  </p>
                  <button
                    onClick={() => setNotice(true)}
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
                  هذه شاشة عرض تجريبية لقسم {activeLabel}. يمكنك التنقل بين
                  الأقسام من القائمة الجانبية وتغيير الدور لرؤية الصلاحيات
                  المختلفة.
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
      </div>
    </div>
  );
}
