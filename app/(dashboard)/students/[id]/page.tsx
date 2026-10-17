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
import { getAttendanceSummary } from "@/lib/api/resources/attendance";
import { getStudentMemorizationPlan } from "@/lib/api/resources/memorization-plans";
import { getStudentProgression } from "@/lib/api/resources/student-progression";
import { listQuranPaths } from "@/lib/api/resources/quran-paths";
import { listParents, type ParentResource } from "@/lib/api/resources/parents";
import { listTerms } from "@/lib/api/resources/terms";
import { roleLabels } from "@/lib/rbac-labels";
import { formatQuranPosition } from "@/lib/quran-surahs";
import { Badge } from "@/components/ui/badge";
import {
  ExportStudentButton,
  type ExportSection,
} from "@/components/students/export-student-button";
import { QuranPlanRangeBar } from "@/components/students/quran-plan-range-bar";
import { StudentProgressionSection } from "@/components/students/student-progression-section";
import { StudentBehaviorSection } from "@/components/students/student-behavior-section";
import { EditStudentButton } from "@/components/students/edit-student-button";

const memorizationPlanStatusLabels: Record<string, string> = {
  active: "نشطة",
  completed: "مكتملة",
  paused: "متوقفة",
};

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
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
  // both students.view and users.view - see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/students/${id}`)!(user)) {
    redirect("/");
  }

  let student;
  try {
    student = await getStudent(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const permissions = user.permissions ?? [];
  // Shared by the progression "initiative" quick-log buttons and the
  // behavior section's "إضافة ملاحظة سلوكية" button - same permission.
  const canLogInitiative = permissions.includes("behavior.create");
  const canEditBehavior = permissions.includes("behavior.edit");
  const canDeleteBehavior = permissions.includes("behavior.delete");
  const canViewFinancial = permissions.includes("financial.view");
  // Phone numbers, health insurance and payment status are omitted by the BE
  // for teachers / guides / sports officers (AccessScope::
  // canSeePrivateStudentData) - is_paid is always sent otherwise, so its
  // presence tells us which view this is.
  const showPrivate = student.is_paid !== undefined;
  const canAdjustPoints = permissions.includes("student_points.adjust");
  const canManagePoints = permissions.includes("student_points.manage");
  const canEdit = permissions.includes("students.edit");
  // parents.view is narrower than students.edit - quran_supervisor holds
  // the latter but not the former, so fetch only when both are held
  // (StudentFormDialog degrades fine with an empty parents list: "none" is
  // still offered, only the named-parent picker options are unavailable).
  const canPickParents = canEdit && permissions.includes("parents.view");
  const [
    quranProfile,
    behavior,
    sports,
    memorizationPlan,
    attendanceSummary,
    progression,
    quranPaths,
    parents,
    behaviorTerms,
  ] = await Promise.all([
    permissions.includes("quran_circles.view")
      ? getStudentQuranProfile(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("behavior.view")
      ? getStudentBehavior(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("sports.view")
      ? getStudentSportsEvaluations(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("quran_circles.view")
      ? getStudentMemorizationPlan(id).catch(() => null)
      : Promise.resolve(null),
    permissions.includes("attendance.summary")
      ? getAttendanceSummary({ student_id: id }).catch(() => null)
      : Promise.resolve(null),
    // GET /students/{id}/progression-summary only needs students.view,
    // already required by this page's own guard - no extra permission
    // check needed, unlike the sections above.
    getStudentProgression(id).catch(() => null),
    // quran_paths.view is held by every role that can also hold
    // users.view (this page's own guard already requires it alongside
    // students.view), so this is always safe to fetch unconditionally.
    listQuranPaths().catch(() => []),
    // 500, not 100 - see the same fix/comment in students-management.tsx.
    canPickParents
      ? listParents({ per_page: 500 })
          .then((r) => r.items)
          .catch(() => [] as ParentResource[])
      : Promise.resolve([] as ParentResource[]),
    // Needed for the "إضافة ملاحظة سلوكية" dialog's term picker - only
    // fetched when the viewer can actually create a behavior record.
    canLogInitiative && permissions.includes("terms.view")
      ? listTerms({ per_page: 50 })
          .then((r) => r.items)
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const quranPathLabels: Record<string, string> = Object.fromEntries(
    quranPaths.map((p) => [p.key, p.name]),
  );

  const exportSections: ExportSection[] = [
    {
      title: "بيانات الطالب",
      rows: [
        { label: "الاسم الكامل", value: student.full_name },
        { label: "الحالة", value: student.is_active ? "نشط" : "موقوف" },
        { label: "رقم الهوية", value: student.national_id ?? "-" },
        { label: "تاريخ الميلاد", value: formatDate(student.birth_date) },
        { label: "الجنس", value: student.gender === "male" ? "ذكر" : "أنثى" },
        {
          label: "الفئة",
          value: student.educational_stage_label ?? student.educational_stage,
        },
        {
          label: "المسار القرآني",
          value: quranPathLabels[student.quran_path] ?? student.quran_path,
        },
        { label: "تاريخ الإضافة", value: formatDate(student.created_at) },
        { label: "ملاحظات طبية", value: student.medical_notes ?? "-" },
        { label: "الحلقة القرآنية", value: student.quran_circle_name ?? "-" },
        { label: "المجموعة التربوية", value: student.group_name ?? "-" },
        { label: "العنوان", value: student.address ?? "-" },
        { label: "المدرسة", value: student.school ?? "-" },
        ...(showPrivate
          ? [
              { label: "هاتف الأم", value: student.mother_phone ?? "-" },
              { label: "هاتف الأب", value: student.father_phone ?? "-" },
              {
                label: "التأمين الصحي",
                value: student.health_insurance ?? "-",
              },
            ]
          : []),
      ],
    },
  ];

  if (showPrivate) {
    exportSections.push({
      title: "الحالة المالية",
      rows: canViewFinancial
        ? [
            { label: "الحالة", value: student.is_paid ? "مدفوع" : "غير مدفوع" },
            {
              label: "الاشتراك",
              value:
                student.subscription_fee != null
                  ? String(student.subscription_fee)
                  : "-",
            },
            {
              label: "المبلغ المدفوع",
              value:
                student.amount_paid != null ? String(student.amount_paid) : "-",
            },
            { label: "اسم الخصم", value: student.discount_name ?? "-" },
            {
              label: "قيمة الخصم",
              value:
                student.discount_value != null
                  ? String(student.discount_value)
                  : "-",
            },
            {
              label: "المتبقي",
              value: student.net_due != null ? String(student.net_due) : "-",
            },
          ]
        : [{ label: "الحالة", value: student.is_paid ? "مدفوع" : "غير مدفوع" }],
    });
  }

  if (student.parent) {
    exportSections.push({
      title: "ولي الأمر",
      rows: [
        { label: "الاسم", value: student.parent.name ?? "-" },
        ...(showPrivate
          ? [{ label: "الهاتف", value: student.parent.phone ?? "-" }]
          : []),
        {
          label: "البريد الإلكتروني",
          value: student.parent.user?.email ?? "-",
        },
        ...(showPrivate
          ? [
              {
                label: "جوال الطوارئ",
                value: student.parent.emergency_phone ?? "-",
              },
            ]
          : []),
        { label: "صلة القرابة", value: student.parent.relationship },
      ],
    });
  }

  if (student.user) {
    exportSections.push({
      title: "حساب الدخول",
      rows: [
        { label: "البريد الإلكتروني", value: student.user.email },
        ...(showPrivate
          ? [{ label: "الجوال", value: student.user.phone ?? "-" }]
          : []),
        { label: "الحالة", value: student.user.is_active ? "نشط" : "موقوف" },
        {
          label: "الأدوار",
          value:
            student.user.roles.map((r) => roleLabels[r] ?? r).join("، ") || "-",
        },
      ],
    });
  }

  if (quranProfile) {
    exportSections.push({
      title: "الملف القرآني",
      rows: [
        {
          label: "الحلقة القرآنية",
          value: quranProfile.quran_circle?.name ?? "-",
        },
        { label: "الجزء الحالي", value: String(quranProfile.current_juz) },
        { label: "السورة الحالية", value: quranProfile.current_surah ?? "-" },
        {
          label: "الورد اليومي المستهدف",
          value: `${quranProfile.target_daily_pages} صفحة`,
        },
        {
          label: "إجمالي الأجزاء المحفوظة",
          value: String(quranProfile.total_memorized_juz),
        },
      ],
    });
  }

  if (memorizationPlan) {
    exportSections.push({
      title: "خطة الحفظ",
      rows: [
        {
          label: "من",
          value: formatQuranPosition(
            memorizationPlan.start_surah,
            memorizationPlan.start_page,
          ),
        },
        {
          label: "إلى",
          value: formatQuranPosition(
            memorizationPlan.end_surah,
            memorizationPlan.end_page,
          ),
        },
        {
          label: "الهدف الأسبوعي",
          value: `${memorizationPlan.weekly_target_pages} صفحة`,
        },
        {
          label: "الحالة",
          value:
            memorizationPlanStatusLabels[memorizationPlan.status] ??
            memorizationPlan.status,
        },
      ],
    });
  }

  if (attendanceSummary) {
    exportSections.push({
      title: "نسبة الحضور",
      rows: [
        {
          label: "نسبة الحضور",
          value: `${attendanceSummary.attendanceRatePct}%`,
        },
        {
          label: "إجمالي السجلات",
          value: String(attendanceSummary.totalRecords),
        },
        { label: "حاضر", value: String(attendanceSummary.presentCount) },
        { label: "غائب", value: String(attendanceSummary.absentCount) },
        { label: "متأخر", value: String(attendanceSummary.lateCount) },
        { label: "بعذر", value: String(attendanceSummary.excusedCount) },
      ],
    });
  }

  if (behavior) {
    exportSections.push({
      title: "السجل السلوكي",
      rows: [
        {
          label: "إجمالي السجلات",
          value: String(behavior.summary.total_records),
        },
        { label: "إيجابي", value: String(behavior.summary.positive_count) },
        { label: "سلبي", value: String(behavior.summary.negative_count) },
        { label: "تم الحل", value: String(behavior.summary.resolved_count) },
        ...behavior.incidents.map((incident) => ({
          label: `${incident.title} (${formatDate(incident.incident_date)})`,
          value:
            incident.description ??
            (incident.type === "positive" ? "إيجابي" : "سلبي"),
        })),
      ],
    });
  }

  if (sports) {
    exportSections.push({
      title: "الأداء الرياضي",
      rows: [
        {
          label: "عدد التقييمات",
          value: String(sports.summary.total_activities_evaluated),
        },
        {
          label: "المعدل العام",
          value: sports.summary.overall_average.toFixed(1),
        },
        ...sports.evaluations.map((evaluation, index) => ({
          label: `تقييم ${index + 1}`,
          value: `اللياقة: ${evaluation.fitness_score ?? "-"} - المهارة: ${evaluation.skill_score ?? "-"} - الروح الرياضية: ${evaluation.sportsmanship_score ?? "-"} - المعدل: ${evaluation.average_score}`,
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
          <div className="flex items-center gap-2">
            {canEdit ? (
              <EditStudentButton student={student} parents={parents} />
            ) : null}
            <ExportStudentButton
              fileName={`student-${student.id}-${student.full_name}`}
              sheetName={student.full_name}
              sections={exportSections}
            />
          </div>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          الملف الكامل للطالب
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">
          بيانات الطالب
        </h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="رقم الهوية" value={student.national_id ?? "-"} />
          <Field label="تاريخ الميلاد" value={formatDate(student.birth_date)} />
          <Field
            label="الجنس"
            value={student.gender === "male" ? "ذكر" : "أنثى"}
          />
          <Field
            label="الفئة"
            value={student.educational_stage_label ?? student.educational_stage}
          />
          <Field
            label="المسار القرآني"
            value={quranPathLabels[student.quran_path] ?? student.quran_path}
          />
          <Field label="تاريخ الإضافة" value={formatDate(student.created_at)} />
          <Field
            label="الحلقة القرآنية"
            value={student.quran_circle_name ?? "-"}
          />
          <Field label="المجموعة التربوية" value={student.group_name ?? "-"} />
        </dl>
        {student.medical_notes ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">
              ملاحظات طبية
            </p>
            <p className="mt-1 text-sm text-foreground">
              {student.medical_notes}
            </p>
          </div>
        ) : null}
      </div>

      {student.address ||
      student.school ||
      (showPrivate &&
        (student.mother_phone ||
          student.father_phone ||
          student.health_insurance)) ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            بيانات إضافية
          </h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="العنوان" value={student.address ?? "-"} />
            <Field label="المدرسة" value={student.school ?? "-"} />
            {showPrivate ? (
              <>
                <Field label="هاتف الأم" value={student.mother_phone ?? "-"} />
                <Field label="هاتف الأب" value={student.father_phone ?? "-"} />
                <Field
                  label="التأمين الصحي"
                  value={student.health_insurance ?? "-"}
                />
              </>
            ) : null}
          </dl>
        </div>
      ) : null}

      {showPrivate ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-foreground">
              الحالة المالية
            </h3>
            <Badge variant={student.is_paid ? "default" : "destructive"}>
              {student.is_paid ? "مدفوع" : "غير مدفوع"}
            </Badge>
          </div>
          {canViewFinancial ? (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="الاشتراك"
                value={
                  student.subscription_fee != null
                    ? String(student.subscription_fee)
                    : "-"
                }
              />
              <Field
                label="المبلغ المدفوع"
                value={
                  student.amount_paid != null
                    ? String(student.amount_paid)
                    : "-"
                }
              />
              <Field label="اسم الخصم" value={student.discount_name ?? "-"} />
              <Field
                label="قيمة الخصم"
                value={
                  student.discount_value != null
                    ? String(student.discount_value)
                    : "-"
                }
              />
              <Field
                label="المتبقي"
                value={student.net_due != null ? String(student.net_due) : "-"}
              />
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              التفاصيل المالية متاحة فقط لمدير النظام.
            </p>
          )}
        </div>
      ) : null}

      {progression ? (
        <StudentProgressionSection
          studentId={id}
          initialSummary={progression}
          canLogInitiative={canLogInitiative}
          canAdjustPoints={canAdjustPoints}
          canManagePoints={canManagePoints}
          studentName={student.full_name}
        />
      ) : null}

      {student.parent ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">ولي الأمر</h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="الاسم" value={student.parent.name ?? "-"} />
            {showPrivate ? (
              <Field label="الهاتف" value={student.parent.phone ?? "-"} />
            ) : null}
            <Field
              label="البريد الإلكتروني"
              value={student.parent.user?.email ?? "-"}
            />
            {showPrivate ? (
              <Field
                label="جوال الطوارئ"
                value={student.parent.emergency_phone ?? "-"}
              />
            ) : null}
            <Field label="صلة القرابة" value={student.parent.relationship} />
          </dl>
        </div>
      ) : null}

      {/* Requires users.view (already enforced by the page guard above) - this is the reason the detail page needs both permissions. */}
      {student.user ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            حساب الدخول
          </h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="البريد الإلكتروني" value={student.user.email} />
            {showPrivate ? (
              <Field label="الجوال" value={student.user.phone ?? "-"} />
            ) : null}
            <Field
              label="الحالة"
              value={student.user.is_active ? "نشط" : "موقوف"}
            />
            <Field
              label="الأدوار"
              value={
                student.user.roles.map((r) => roleLabels[r] ?? r).join("، ") ||
                "-"
              }
            />
          </dl>
        </div>
      ) : null}

      {quranProfile ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            الملف القرآني
          </h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              label="الحلقة القرآنية"
              value={quranProfile.quran_circle?.name ?? "-"}
            />
            <Field
              label="الجزء الحالي"
              value={String(quranProfile.current_juz)}
            />
            <Field
              label="السورة الحالية"
              value={quranProfile.current_surah ?? "-"}
            />
            <Field
              label="الورد اليومي المستهدف"
              value={`${quranProfile.target_daily_pages} صفحة`}
            />
            <Field
              label="إجمالي الأجزاء المحفوظة"
              value={String(quranProfile.total_memorized_juz)}
            />
          </dl>
          {memorizationPlan ? (
            <div className="mt-6 border-t border-border pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  خطة الحفظ
                </p>
                <Badge
                  variant={
                    memorizationPlan.status === "active" ? "default" : "outline"
                  }
                >
                  {memorizationPlanStatusLabels[memorizationPlan.status] ??
                    memorizationPlan.status}
                </Badge>
              </div>
              <QuranPlanRangeBar
                startSurah={memorizationPlan.start_surah}
                startPage={memorizationPlan.start_page}
                endSurah={memorizationPlan.end_surah}
                endPage={memorizationPlan.end_page}
              />
              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field
                  label="الهدف الأسبوعي"
                  value={`${memorizationPlan.weekly_target_pages} صفحة`}
                />
              </dl>
              {memorizationPlan.notes ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  {memorizationPlan.notes}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {attendanceSummary ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            نسبة الحضور
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge
              variant={
                attendanceSummary.attendanceRatePct >= 75
                  ? "default"
                  : "outline"
              }
            >
              نسبة الحضور: {attendanceSummary.attendanceRatePct}%
            </Badge>
            <Badge variant="outline">
              إجمالي السجلات: {attendanceSummary.totalRecords}
            </Badge>
            <Badge variant="outline">
              حاضر: {attendanceSummary.presentCount}
            </Badge>
            <Badge variant="outline">
              غائب: {attendanceSummary.absentCount}
            </Badge>
            <Badge variant="outline">
              متأخر: {attendanceSummary.lateCount}
            </Badge>
            <Badge variant="outline">
              بعذر: {attendanceSummary.excusedCount}
            </Badge>
          </div>
        </div>
      ) : null}

      {behavior ? (
        <StudentBehaviorSection
          studentId={id}
          studentName={student.full_name}
          initialBehavior={behavior}
          terms={behaviorTerms}
          canCreate={canLogInitiative}
          canEdit={canEditBehavior}
          canDelete={canDeleteBehavior}
        />
      ) : null}

      {sports ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            الأداء الرياضي
          </h3>
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">
              عدد التقييمات: {sports.summary.total_activities_evaluated}
            </Badge>
            <Badge variant="outline">
              المعدل العام: {sports.summary.overall_average.toFixed(1)}
            </Badge>
          </div>
          {sports.evaluations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              لا يوجد تقييمات رياضية.
            </p>
          ) : (
            <ul className="space-y-3">
              {sports.evaluations.map((evaluation) => (
                <li
                  key={evaluation.id}
                  className="rounded-xl border border-border p-4 text-sm"
                >
                  <div className="flex flex-wrap gap-4">
                    <span>اللياقة: {evaluation.fitness_score ?? "-"}</span>
                    <span>المهارة: {evaluation.skill_score ?? "-"}</span>
                    <span>
                      الروح الرياضية: {evaluation.sportsmanship_score ?? "-"}
                    </span>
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
