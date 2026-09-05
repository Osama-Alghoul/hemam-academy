import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import {
  getStudent,
  getStudentBehavior,
  getStudentQuranProfile,
  getStudentSportsEvaluations,
} from "@/lib/api/resources/students";
import { roleLabels } from "@/lib/rbac-labels";
import { Badge } from "@/components/ui/badge";
import { ExportStudentButton, type ExportSection } from "@/components/students/export-student-button";

const stageLabels: Record<string, string> = {
  primary: "ابتدائي",
  middle: "متوسط",
  secondary: "ثانوي",
  intermediate: "متوسط", // legacy seed data used this label before a rename
};

const quranPathLabels: Record<string, string> = {
  general: "المسار العام",
  special: "المسار الخاص",
};

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "—";
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const user = await getCurrentUser();
  // Merges the student record with its linked login account, so it needs
  // both students.view and users.view — see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/students/${id}`)!(user)) {
    redirect("/");
  }

  let student;
  try {
    student = await getStudent(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const permissions = user.permissions ?? [];
  const [quranProfile, behavior, sports] = await Promise.all([
    permissions.includes("quran_circles.view")
      ? getStudentQuranProfile(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("behavior.view")
      ? getStudentBehavior(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("sports.view")
      ? getStudentSportsEvaluations(id).catch(() => null)
      : Promise.resolve(null),
  ]);

  const exportSections: ExportSection[] = [
    {
      title: "بيانات الطالب",
      rows: [
        { label: "الاسم الكامل", value: student.full_name },
        { label: "الحالة", value: student.is_active ? "نشط" : "موقوف" },
        { label: "رقم الهوية", value: student.national_id ?? "—" },
        { label: "تاريخ الميلاد", value: formatDate(student.birth_date) },
        { label: "الجنس", value: student.gender === "male" ? "ذكر" : "أنثى" },
        {
          label: "المرحلة الدراسية",
          value: stageLabels[student.educational_stage] ?? student.educational_stage,
        },
        {
          label: "المسار القرآني",
          value: quranPathLabels[student.quran_path] ?? student.quran_path,
        },
        { label: "تاريخ الإضافة", value: formatDate(student.created_at) },
        { label: "ملاحظات طبية", value: student.medical_notes ?? "—" },
      ],
    },
  ];

  if (student.parent) {
    exportSections.push({
      title: "ولي الأمر",
      rows: [
        { label: "الاسم", value: student.parent.user?.name ?? "—" },
        { label: "البريد الإلكتروني", value: student.parent.user?.email ?? "—" },
        { label: "جوال الطوارئ", value: student.parent.emergency_phone ?? "—" },
        { label: "صلة القرابة", value: student.parent.relationship },
      ],
    });
  }

  if (student.user) {
    exportSections.push({
      title: "حساب الدخول",
      rows: [
        { label: "البريد الإلكتروني", value: student.user.email },
        { label: "الجوال", value: student.user.phone ?? "—" },
        { label: "الحالة", value: student.user.is_active ? "نشط" : "موقوف" },
        {
          label: "الأدوار",
          value: student.user.roles.map((r) => roleLabels[r] ?? r).join("، ") || "—",
        },
      ],
    });
  }

  if (quranProfile) {
    exportSections.push({
      title: "الملف القرآني",
      rows: [
        { label: "الحلقة القرآنية", value: quranProfile.quran_circle?.name ?? "—" },
        { label: "الجزء الحالي", value: String(quranProfile.current_juz) },
        { label: "السورة الحالية", value: quranProfile.current_surah ?? "—" },
        { label: "الورد اليومي المستهدف", value: `${quranProfile.target_daily_pages} صفحة` },
        { label: "إجمالي الأجزاء المحفوظة", value: String(quranProfile.total_memorized_juz) },
      ],
    });
  }

  if (behavior) {
    exportSections.push({
      title: "السجل السلوكي",
      rows: [
        { label: "إجمالي السجلات", value: String(behavior.summary.total_records) },
        { label: "إيجابي", value: String(behavior.summary.positive_count) },
        { label: "سلبي", value: String(behavior.summary.negative_count) },
        { label: "تم الحل", value: String(behavior.summary.resolved_count) },
        ...behavior.incidents.map((incident) => ({
          label: `${incident.title} (${formatDate(incident.incident_date)})`,
          value: incident.description ?? (incident.type === "positive" ? "إيجابي" : "سلبي"),
        })),
      ],
    });
  }

  if (sports) {
    exportSections.push({
      title: "الأداء الرياضي",
      rows: [
        { label: "عدد التقييمات", value: String(sports.summary.total_activities_evaluated) },
        { label: "المعدل العام", value: sports.summary.overall_average.toFixed(1) },
        ...sports.evaluations.map((evaluation, index) => ({
          label: `تقييم ${index + 1}`,
          value: `اللياقة: ${evaluation.fitness_score ?? "—"} — المهارة: ${evaluation.skill_score ?? "—"} — الروح الرياضية: ${evaluation.sportsmanship_score ?? "—"} — المعدل: ${evaluation.average_score}`,
        })),
      ],
    });
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/students"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الطلاب
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
              {student.full_name}
            </h2>
            <Badge variant={student.is_active ? "default" : "outline"}>
              {student.is_active ? "نشط" : "موقوف"}
            </Badge>
          </div>
          <ExportStudentButton
            fileName={`student-${student.id}-${student.full_name}`}
            sheetName={student.full_name}
            sections={exportSections}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">الملف الكامل للطالب</p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">بيانات الطالب</h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="رقم الهوية" value={student.national_id ?? "—"} />
          <Field label="تاريخ الميلاد" value={formatDate(student.birth_date)} />
          <Field label="الجنس" value={student.gender === "male" ? "ذكر" : "أنثى"} />
          <Field
            label="المرحلة الدراسية"
            value={stageLabels[student.educational_stage] ?? student.educational_stage}
          />
          <Field
            label="المسار القرآني"
            value={quranPathLabels[student.quran_path] ?? student.quran_path}
          />
          <Field label="تاريخ الإضافة" value={formatDate(student.created_at)} />
        </dl>
        {student.medical_notes ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">ملاحظات طبية</p>
            <p className="mt-1 text-sm text-foreground">{student.medical_notes}</p>
          </div>
        ) : null}
      </div>

      {student.parent ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">ولي الأمر</h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="الاسم" value={student.parent.user?.name ?? "—"} />
            <Field label="البريد الإلكتروني" value={student.parent.user?.email ?? "—"} />
            <Field label="جوال الطوارئ" value={student.parent.emergency_phone ?? "—"} />
            <Field label="صلة القرابة" value={student.parent.relationship} />
          </dl>
        </div>
      ) : null}

      {/* Requires users.view (already enforced by the page guard above) — this is the reason the detail page needs both permissions. */}
      {student.user ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">حساب الدخول</h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="البريد الإلكتروني" value={student.user.email} />
            <Field label="الجوال" value={student.user.phone ?? "—"} />
            <Field label="الحالة" value={student.user.is_active ? "نشط" : "موقوف"} />
            <Field
              label="الأدوار"
              value={student.user.roles.map((r) => roleLabels[r] ?? r).join("، ") || "—"}
            />
          </dl>
        </div>
      ) : null}

      {quranProfile ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">الملف القرآني</h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="الحلقة القرآنية" value={quranProfile.quran_circle?.name ?? "—"} />
            <Field label="الجزء الحالي" value={String(quranProfile.current_juz)} />
            <Field label="السورة الحالية" value={quranProfile.current_surah ?? "—"} />
            <Field
              label="الورد اليومي المستهدف"
              value={`${quranProfile.target_daily_pages} صفحة`}
            />
            <Field
              label="إجمالي الأجزاء المحفوظة"
              value={String(quranProfile.total_memorized_juz)}
            />
          </dl>
        </div>
      ) : null}

      {behavior ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">السجل السلوكي</h3>
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">إجمالي: {behavior.summary.total_records}</Badge>
            <Badge variant="outline">إيجابي: {behavior.summary.positive_count}</Badge>
            <Badge variant="outline">سلبي: {behavior.summary.negative_count}</Badge>
            <Badge variant="outline">تم الحل: {behavior.summary.resolved_count}</Badge>
          </div>
          {behavior.incidents.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا يوجد سجلات سلوكية.</p>
          ) : (
            <ul className="space-y-3">
              {behavior.incidents.map((incident) => (
                <li key={incident.id} className="rounded-xl border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{incident.title}</p>
                    <Badge variant={incident.type === "positive" ? "default" : "outline"}>
                      {incident.type === "positive" ? "إيجابي" : "سلبي"}
                    </Badge>
                  </div>
                  {incident.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{incident.description}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatDate(incident.incident_date)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {sports ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">الأداء الرياضي</h3>
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">
              عدد التقييمات: {sports.summary.total_activities_evaluated}
            </Badge>
            <Badge variant="outline">المعدل العام: {sports.summary.overall_average.toFixed(1)}</Badge>
          </div>
          {sports.evaluations.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا يوجد تقييمات رياضية.</p>
          ) : (
            <ul className="space-y-3">
              {sports.evaluations.map((evaluation) => (
                <li key={evaluation.id} className="rounded-xl border border-border p-4 text-sm">
                  <div className="flex flex-wrap gap-4">
                    <span>اللياقة: {evaluation.fitness_score ?? "—"}</span>
                    <span>المهارة: {evaluation.skill_score ?? "—"}</span>
                    <span>الروح الرياضية: {evaluation.sportsmanship_score ?? "—"}</span>
                    <span>المعدل: {evaluation.average_score}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </main>
  );
}
