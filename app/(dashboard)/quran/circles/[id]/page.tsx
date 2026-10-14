import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import {
  getQuranCircle,
  getQuranCircleStudents,
} from "@/lib/api/resources/quran-circles";
import { listQuranPaths } from "@/lib/api/resources/quran-paths";
import type { StudentResource } from "@/lib/api/resources/students";
import { Badge } from "@/components/ui/badge";
import { ManageRosterButton } from "@/components/shared/manage-roster-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { hasOversightRole } from "@/lib/roles";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

const dayOfWeekLabels: Record<string, string> = {
  saturday: "السبت",
  sunday: "الأحد",
  monday: "الإثنين",
  tuesday: "الثلاثاء",
  wednesday: "الأربعاء",
  thursday: "الخميس",
  friday: "الجمعة",
};

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

export default async function QuranCircleDetailPage({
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
  // GET /quran-circles/{id} needs quran_circles.view - see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/quran/circles/${id}`)!(user)) {
    redirect("/");
  }

  let circle;
  try {
    circle = await getQuranCircle(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const [pathLabel, students] = await Promise.all([
    circle.quran_path
      ? listQuranPaths()
          .then(
            (paths) =>
              paths.find((p) => p.key === circle.quran_path)?.name ??
              circle.quran_path,
          )
          .catch(() => circle.quran_path)
      : Promise.resolve("-"),
    getQuranCircleStudents(id, 200)
      .then((r) => r.items)
      .catch(() => [] as StudentResource[]),
  ]);

  const permissions = user.permissions ?? [];
  // Full student profile route needs students.view + users.view together.
  const canOpenStudentProfile =
    permissions.includes("students.view") && permissions.includes("users.view");
  const canAssignStudents =
    hasOversightRole(user.roles) &&
    permissions.includes("quran_circles.assign_students");

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/quran"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الحلقات القرآنية
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {circle.name}
          </h2>
          <Badge variant={circle.is_active ? "default" : "outline"}>
            {circle.is_active ? "مفعّلة" : "معطّلة"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          تفاصيل الحلقة القرآنية
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">
          بيانات الحلقة
        </h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="المعلم" value={circle.teacher?.name ?? "-"} />
          <Field
            label="الفصل الدراسي"
            value={circle.academic_term?.name ?? "-"}
          />
          <Field
            label="الجنس"
            value={genderLabels[circle.gender] ?? circle.gender}
          />
          <Field label="المسار القرآني" value={pathLabel} />
          <Field label="السعة القصوى" value={String(circle.max_capacity)} />
          <Field
            label="يوم اللقاء الأسبوعي"
            value={
              dayOfWeekLabels[circle.default_day_of_week] ??
              circle.default_day_of_week
            }
          />
          <Field label="وقت اللقاء" value={circle.default_time ?? "-"} />
          <Field
            label="عدد الطلاب"
            value={String(circle.students_count ?? students.length)}
          />
          <Field
            label="تاريخ الإنشاء"
            value={
              circle.created_at
                ? new Date(circle.created_at).toLocaleDateString("ar")
                : "-"
            }
          />
        </dl>
        {circle.description ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">الوصف</p>
            <p className="mt-1 text-sm text-foreground">{circle.description}</p>
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">
              طلاب الحلقة ({students.length})
            </h3>
          </div>
          {canAssignStudents ? (
            <ManageRosterButton kind="circle" id={id} title={circle.name} />
          ) : null}
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الفئة</TableHead>
              <TableHead>الحالة</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    لا يوجد طلاب مسجّلون في هذه الحلقة بعد.
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              students.map((student) => (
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
                    {student.educational_stage_label ??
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
    </main>
  );
}
