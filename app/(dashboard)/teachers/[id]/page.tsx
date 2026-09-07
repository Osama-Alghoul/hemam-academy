import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, Users } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getTeacherProfile } from "@/lib/api/resources/teachers";
import { roleLabels } from "@/lib/rbac-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

const stageLabels: Record<string, string> = {
  primary: "ابتدائي",
  middle: "متوسط",
  secondary: "ثانوي",
};

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

export default async function TeacherDetailPage({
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
  // Same audience as the list — GET /teachers/{id} needs the same
  // users.view permission as GET /teachers.
  if (!user || !getRouteGuard("/teachers")!(user)) {
    redirect("/");
  }

  let profile;
  try {
    profile = await getTeacherProfile(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const { teacher, quran_circle: circle, educational_group: group } = profile;
  const permissions = user.permissions ?? [];
  const canOpenStudentProfile =
    permissions.includes("students.view") && permissions.includes("users.view");

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/teachers"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى المعلمين
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {teacher.name}
          </h2>
          <Badge variant={teacher.is_active ? "default" : "outline"}>
            {teacher.is_active ? "نشط" : "موقوف"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">بروفايل المعلم</p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">بيانات المعلم</h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="البريد الإلكتروني" value={teacher.email} />
          <Field label="الجوال" value={teacher.phone ?? "—"} />
          <Field
            label="تاريخ الإنشاء"
            value={
              teacher.created_at
                ? new Date(teacher.created_at).toLocaleDateString("ar")
                : "—"
            }
          />
        </dl>
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
            الأدوار
          </p>
          <div className="flex flex-wrap gap-1.5">
            {teacher.roles.length === 0 ? (
              <span className="text-sm text-muted-foreground">—</span>
            ) : (
              teacher.roles.map((role) => (
                <Badge key={role} variant="outline">
                  {roleLabels[role] ?? role}
                </Badge>
              ))
            )}
          </div>
        </div>
      </div>

      {circle ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-muted-foreground" />
              <h3 className="text-sm font-bold text-foreground">
                الحلقة القرآنية — {circle.name}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {circle.academic_term ?? "—"} — {circle.students_count} طالب من
              أصل {circle.max_capacity}
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الاسم</TableHead>
                <TableHead>المرحلة الدراسية</TableHead>
                <TableHead>الحالة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {circle.students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center">
                    <p className="text-sm text-muted-foreground">
                      لا يوجد طلاب مسجّلون في هذه الحلقة بعد.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                circle.students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell className="whitespace-normal font-semibold text-foreground">
                      {canOpenStudentProfile ? (
                        <Link
                          href={`/students/${student.id}`}
                          className="hover:underline"
                        >
                          {student.full_name}
                        </Link>
                      ) : (
                        student.full_name
                      )}
                    </TableCell>
                    <TableCell>
                      {stageLabels[student.educational_stage] ??
                        student.educational_stage}
                    </TableCell>
                    <TableCell>
                      <Badge variant={student.is_active ? "default" : "outline"}>
                        {student.is_active ? "نشط" : "موقوف"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {group ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-muted-foreground" />
              <h3 className="text-sm font-bold text-foreground">
                المجموعة التربوية — {group.name}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {group.academic_term ?? "—"} — {group.students_count} طالب من
              أصل {group.max_capacity} — {genderLabels[group.gender] ?? group.gender}
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الاسم</TableHead>
                <TableHead>المرحلة الدراسية</TableHead>
                <TableHead>الحالة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center">
                    <p className="text-sm text-muted-foreground">
                      لا يوجد طلاب مسجّلون في هذه المجموعة بعد.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                group.students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell className="whitespace-normal font-semibold text-foreground">
                      {canOpenStudentProfile ? (
                        <Link
                          href={`/students/${student.id}`}
                          className="hover:underline"
                        >
                          {student.full_name}
                        </Link>
                      ) : (
                        student.full_name
                      )}
                    </TableCell>
                    <TableCell>
                      {stageLabels[student.educational_stage] ??
                        student.educational_stage}
                    </TableCell>
                    <TableCell>
                      <Badge variant={student.is_active ? "default" : "outline"}>
                        {student.is_active ? "نشط" : "موقوف"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {!circle && !group ? (
        <div className="flex items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          لا توجد حلقة قرآنية أو مجموعة تربوية مسندة لهذا المعلم حاليًا.
        </div>
      ) : null}
    </main>
  );
}
