import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getGroup, getGroupStudents } from "@/lib/api/resources/groups";
import type { StudentResource } from "@/lib/api/resources/students";
import { Badge } from "@/components/ui/badge";
import { ManageRosterButton } from "@/components/shared/manage-roster-button";
import { dayOfWeekLabels, type DayOfWeek } from "@/lib/schedule";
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

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

export default async function GroupDetailPage({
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
  // GET /groups/{id} needs groups.view — see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/groups/${id}`)!(user)) {
    redirect("/");
  }

  let group;
  try {
    group = await getGroup(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const students = await getGroupStudents(id).catch(
    () => [] as StudentResource[],
  );

  const permissions = user.permissions ?? [];
  // Full student profile route needs students.view + users.view together.
  const canOpenStudentProfile =
    permissions.includes("students.view") && permissions.includes("users.view");
  const canAssignStudents = permissions.includes("groups.assign_students");

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/groups"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى المجموعات
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {group.name}
          </h2>
          <Badge variant={group.is_active ? "default" : "outline"}>
            {group.is_active ? "مفعّلة" : "معطّلة"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          تفاصيل المجموعة التربوية
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">
          بيانات المجموعة
        </h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="الموجّه" value={group.supervisor?.name ?? "—"} />
          <Field
            label="الفصل الدراسي"
            value={group.academic_term?.name ?? "—"}
          />
          <Field
            label="النوع"
            value={genderLabels[group.gender] ?? group.gender}
          />
          <Field label="السعة القصوى" value={String(group.max_capacity)} />
          <Field
            label="عدد الطلاب"
            value={String(group.students_count ?? students.length)}
          />
          <Field
            label="يوم اللقاء الأسبوعي"
            value={
              dayOfWeekLabels[group.default_day_of_week as DayOfWeek] ??
              group.default_day_of_week
            }
          />
          <Field label="وقت اللقاء" value={group.default_time ?? "—"} />
          <Field
            label="تاريخ الإنشاء"
            value={
              group.created_at
                ? new Date(group.created_at).toLocaleDateString("ar")
                : "—"
            }
          />
        </dl>
        {group.description ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">
              الوصف
            </p>
            <p className="mt-1 text-sm text-foreground">
              {group.description}
            </p>
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">
              طلاب المجموعة ({students.length})
            </h3>
          </div>
          {canAssignStudents ? (
            <ManageRosterButton kind="group" id={id} title={group.name} />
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
                    لا يوجد طلاب مسجّلون في هذه المجموعة بعد.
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
