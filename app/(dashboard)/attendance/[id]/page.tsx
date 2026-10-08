import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getAttendance } from "@/lib/api/resources/attendance";
import {
  typeLabels,
  statusLabels,
} from "@/components/attendance/attendance-tab";
import { Badge } from "@/components/ui/badge";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

export default async function AttendanceDetailPage({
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
  // GET /attendance/{id} is gated on attendance.view - see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/attendance/${id}`)!(user)) {
    redirect("/");
  }

  let record;
  try {
    record = await getAttendance(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const permissions = user.permissions ?? [];
  const canOpenStudentProfile =
    permissions.includes("students.view") && permissions.includes("users.view");

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/attendance"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الحضور والغياب
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {record.student?.full_name ?? `طالب #${record.student_id}`}
          </h2>
          <Badge variant={record.status === "present" ? "default" : "outline"}>
            {statusLabels[record.status] ?? record.status}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">تفاصيل سجل الحضور</p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">بيانات السجل</h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="النوع" value={typeLabels[record.type] ?? record.type} />
          <Field label="التاريخ" value={record.date} />
          <Field
            label="الفصل الدراسي"
            value={record.academic_term?.name ?? "-"}
          />
          <Field label="المجموعة" value={record.group?.name ?? "-"} />
          <Field
            label="الحلقة القرآنية"
            value={record.quran_circle?.name ?? "-"}
          />
          <Field label="سجّله" value={record.recorder?.name ?? "-"} />
          <Field label="تاريخ الإنشاء" value={formatDate(record.created_at)} />
          <Field label="آخر تحديث" value={formatDate(record.updated_at)} />
        </dl>
        {record.notes ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">
              ملاحظات
            </p>
            <p className="mt-1 text-sm text-foreground">{record.notes}</p>
          </div>
        ) : null}
      </div>

      {canOpenStudentProfile ? (
        <Link
          href={`/students/${record.student_id}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          عرض الملف الكامل للطالب
          <ArrowRight className="size-4 rotate-180" />
        </Link>
      ) : null}
    </main>
  );
}
