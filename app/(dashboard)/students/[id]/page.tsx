import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getStudent } from "@/lib/api/resources/students";
import { listQuranPaths } from "@/lib/api/resources/quran-paths";
import { roleLabels } from "@/lib/rbac-labels";
import { Badge } from "@/components/ui/badge";
import { EditStudentButton } from "@/components/students/edit-student-button";
import {
  AttendanceSection,
  BehaviorSection,
  ExportButtonFallback,
  Field,
  ProgressionSection,
  QuranProfileSection,
  SectionSkeleton,
  SportsSection,
  StudentExport,
  formatDate,
  type SectionAccess,
} from "./sections";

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

  // Only the student itself (and the small Quran paths list, for the path
  // label) holds up the page; every other section streams in through its
  // own <Suspense> below (see ./sections.tsx).
  let student;
  let quranPaths;
  try {
    [student, quranPaths] = await Promise.all([
      getStudent(id),
      // quran_paths.view is held by every role that can also hold
      // users.view (this page's own guard already requires it alongside
      // students.view), so this is always safe to fetch unconditionally.
      listQuranPaths().catch(() => []),
    ]);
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
  const canViewFinancial = permissions.includes("financial.view");
  // Phone numbers, health insurance and payment status are omitted by the BE
  // for teachers / guides / sports officers (AccessScope::
  // canSeePrivateStudentData) - is_paid is always sent otherwise, so its
  // presence tells us which view this is.
  const showPrivate = student.is_paid !== undefined;
  const canEdit = permissions.includes("students.edit");
  const access: SectionAccess = {
    quran: permissions.includes("quran_circles.view"),
    behavior: permissions.includes("behavior.view"),
    sports: permissions.includes("sports.view"),
    attendance: permissions.includes("attendance.summary"),
  };

  const quranPathLabels: Record<string, string> = Object.fromEntries(
    quranPaths.map((p) => [p.key, p.name]),
  );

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
              <EditStudentButton
                student={student}
                // parents.view is narrower than students.edit -
                // quran_supervisor holds the latter but not the former
                // (StudentFormDialog degrades fine: "none" and the current
                // parent are still offered).
                canPickParents={permissions.includes("parents.view")}
              />
            ) : null}
            <Suspense fallback={<ExportButtonFallback />}>
              <StudentExport
                student={student}
                quranPathLabels={quranPathLabels}
                access={access}
                showPrivate={showPrivate}
                canViewFinancial={canViewFinancial}
              />
            </Suspense>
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

      <Suspense fallback={<SectionSkeleton rows={1} />}>
        <ProgressionSection
          id={id}
          studentName={student.full_name}
          canLogInitiative={canLogInitiative}
          canAdjustPoints={permissions.includes("student_points.adjust")}
          canManagePoints={permissions.includes("student_points.manage")}
        />
      </Suspense>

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

      {access.quran ? (
        <Suspense fallback={<SectionSkeleton />}>
          <QuranProfileSection id={id} />
        </Suspense>
      ) : null}

      {access.attendance ? (
        <Suspense fallback={<SectionSkeleton rows={1} />}>
          <AttendanceSection id={id} />
        </Suspense>
      ) : null}

      {access.behavior ? (
        <Suspense fallback={<SectionSkeleton />}>
          <BehaviorSection
            id={id}
            studentName={student.full_name}
            canCreate={canLogInitiative}
            canEdit={permissions.includes("behavior.edit")}
            canDelete={permissions.includes("behavior.delete")}
            canListTerms={canLogInitiative && permissions.includes("terms.view")}
          />
        </Suspense>
      ) : null}

      {access.sports ? (
        <Suspense fallback={<SectionSkeleton rows={1} />}>
          <SportsSection id={id} />
        </Suspense>
      ) : null}
    </main>
  );
}
