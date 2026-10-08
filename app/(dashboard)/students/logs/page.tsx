import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { StudentActivityLogsManagement } from "@/components/students/student-activity-logs-management";

export default async function StudentActivityLogsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/students/logs")!(user)) {
    redirect("/");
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
        <p className="mb-2 text-sm font-semibold text-accent">
          إدارة الأكاديمية
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          سجل تعديلات الطلاب
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إضافة وتعديل وحذف ملفات الطلاب - آخر 30 يوماً.
        </p>
      </section>
      <StudentActivityLogsManagement />
    </main>
  );
}
