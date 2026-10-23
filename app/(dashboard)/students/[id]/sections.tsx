import { cache } from "react";
import { FileDown } from "lucide-react";
import {
  getStudentBehavior,
  getStudentQuranProfile,
  getStudentSportsEvaluations,
  type StudentResource,
} from "@/lib/api/resources/students";
import { getAttendanceSummary } from "@/lib/api/resources/attendance";
import { getStudentMemorizationPlan } from "@/lib/api/resources/memorization-plans";
import { getStudentProgression } from "@/lib/api/resources/student-progression";
import { listTerms } from "@/lib/api/resources/terms";
import { roleLabels } from "@/lib/rbac-labels";
import { formatQuranPosition } from "@/lib/quran-surahs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ExportStudentButton,
  type ExportSection,
} from "@/components/students/export-student-button";
import { QuranPlanRangeBar } from "@/components/students/quran-plan-range-bar";
import { StudentProgressionSection } from "@/components/students/student-progression-section";
import { StudentBehaviorSection } from "@/components/students/student-behavior-section";

/*
 * The /students/[id] sections, each an async server component rendered in
 * its own <Suspense> by page.tsx, so the page shows as soon as the student
 * itself has loaded and each section fills in when its data arrives.
 *
 * The loaders are wrapped in React cache(): the export button needs every
 * section's data too, and cache() makes the section and the export share
 * one request per render instead of fetching twice. A failed or forbidden
 * fetch is null and its section is left out, as before.
 */

const loadQuranProfile = cache((id: number) =>
  getStudentQuranProfile(id).catch(() => null),
);
const loadMemorizationPlan = cache((id: number) =>
  getStudentMemorizationPlan(id).catch(() => null),
);
const loadBehavior = cache((id: number) =>
  getStudentBehavior(id).catch(() => null),
);
const loadSports = cache((id: number) =>
  getStudentSportsEvaluations(id).catch(() => null),
);
const loadAttendance = cache((id: number) =>
  getAttendanceSummary({ student_id: id }).catch(() => null),
);
const loadProgression = cache((id: number) =>
  getStudentProgression(id).catch(() => null),
);
const loadBehaviorTerms = cache(() =>
  listTerms({ per_page: 50 })
    .then((r) => r.items)
    .catch(() => []),
);

/** Which sections the viewer may load - each mirrors the BE permission behind it. */
export interface SectionAccess {
  quran: boolean; // quran_circles.view
  behavior: boolean; // behavior.view
  sports: boolean; // sports.view
  attendance: boolean; // attendance.summary
}

export const memorizationPlanStatusLabels: Record<string, string> = {
  active: "نشطة",
  completed: "مكتملة",
  paused: "متوقفة",
};

export function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

export function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

/** Placeholder card while a section loads. */
export function SectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <Skeleton className="h-6 w-40" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: rows * 3 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    </div>
  );
}

export async function ProgressionSection({
  id,
  studentName,
  canLogInitiative,
  canAdjustPoints,
  canManagePoints,
}: {
  id: number;
  studentName: string;
  canLogInitiative: boolean;
  canAdjustPoints: boolean;
  canManagePoints: boolean;
}) {
  // Only needs students.view, already required by the page's own guard.
  const progression = await loadProgression(id);
  if (!progression) {
    return null;
  }
  return (
    <StudentProgressionSection
      studentId={id}
      initialSummary={progression}
      canLogInitiative={canLogInitiative}
      canAdjustPoints={canAdjustPoints}
      canManagePoints={canManagePoints}
      studentName={studentName}
    />
  );
}

export async function QuranProfileSection({ id }: { id: number }) {
  const [quranProfile, memorizationPlan] = await Promise.all([
    loadQuranProfile(id),
    loadMemorizationPlan(id),
  ]);
  if (!quranProfile) {
    return null;
  }
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-bold text-foreground">الملف القرآني</h3>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label="الحلقة القرآنية"
          value={quranProfile.quran_circle?.name ?? "-"}
        />
        <Field label="الجزء الحالي" value={String(quranProfile.current_juz)} />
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
            <p className="text-sm font-semibold text-foreground">خطة الحفظ</p>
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
  );
}

export async function AttendanceSection({ id }: { id: number }) {
  const attendanceSummary = await loadAttendance(id);
  if (!attendanceSummary) {
    return null;
  }
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-bold text-foreground">نسبة الحضور</h3>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge
          variant={
            attendanceSummary.attendanceRatePct >= 75 ? "default" : "outline"
          }
        >
          نسبة الحضور: {attendanceSummary.attendanceRatePct}%
        </Badge>
        <Badge variant="outline">
          إجمالي السجلات: {attendanceSummary.totalRecords}
        </Badge>
        <Badge variant="outline">حاضر: {attendanceSummary.presentCount}</Badge>
        <Badge variant="outline">غائب: {attendanceSummary.absentCount}</Badge>
        <Badge variant="outline">متأخر: {attendanceSummary.lateCount}</Badge>
        <Badge variant="outline">بعذر: {attendanceSummary.excusedCount}</Badge>
      </div>
    </div>
  );
}

export async function BehaviorSection({
  id,
  studentName,
  canCreate,
  canEdit,
  canDelete,
  canListTerms,
}: {
  id: number;
  studentName: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  /** behavior.create + terms.view: the "إضافة ملاحظة سلوكية" dialog's term picker. */
  canListTerms: boolean;
}) {
  const [behavior, terms] = await Promise.all([
    loadBehavior(id),
    canListTerms ? loadBehaviorTerms() : Promise.resolve([]),
  ]);
  if (!behavior) {
    return null;
  }
  return (
    <StudentBehaviorSection
      studentId={id}
      studentName={studentName}
      initialBehavior={behavior}
      terms={terms}
      canCreate={canCreate}
      canEdit={canEdit}
      canDelete={canDelete}
    />
  );
}

export async function SportsSection({ id }: { id: number }) {
  const sports = await loadSports(id);
  if (!sports) {
    return null;
  }
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-bold text-foreground">الأداء الرياضي</h3>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Badge variant="outline">
          عدد التقييمات: {sports.summary.total_activities_evaluated}
        </Badge>
        <Badge variant="outline">
          المعدل العام: {sports.summary.overall_average.toFixed(1)}
        </Badge>
      </div>
      {sports.evaluations.length === 0 ? (
        <p className="text-sm text-muted-foreground">لا يوجد تقييمات رياضية.</p>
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
  );
}

/** Shown in place of the export button until every section's data is in. */
export function ExportButtonFallback() {
  return (
    <Button variant="outline" disabled>
      <FileDown className="size-4" />
      تصدير إلى Excel
    </Button>
  );
}

/**
 * The Excel export mirrors what the page shows, so it waits for every
 * section (sharing their requests through cache()).
 */
export async function StudentExport({
  student,
  quranPathLabels,
  access,
  showPrivate,
  canViewFinancial,
}: {
  student: StudentResource;
  quranPathLabels: Record<string, string>;
  access: SectionAccess;
  showPrivate: boolean;
  canViewFinancial: boolean;
}) {
  const id = student.id;
  const [
    quranProfile,
    memorizationPlan,
    attendanceSummary,
    behavior,
    sports,
  ] = await Promise.all([
    access.quran ? loadQuranProfile(id) : Promise.resolve(null),
    access.quran ? loadMemorizationPlan(id) : Promise.resolve(null),
    access.attendance ? loadAttendance(id) : Promise.resolve(null),
    access.behavior ? loadBehavior(id) : Promise.resolve(null),
    access.sports ? loadSports(id) : Promise.resolve(null),
  ]);

  const sections: ExportSection[] = [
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    sections.push({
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
    <ExportStudentButton
      fileName={`student-${student.id}-${student.full_name}`}
      sheetName={student.full_name}
      sections={sections}
    />
  );
}
