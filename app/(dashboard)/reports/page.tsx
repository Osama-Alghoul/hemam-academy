import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { Settings } from "lucide-react";
// import { EnrollmentsManagement } from "@/components/reports/enrollments-management";

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/reports")!(user)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">
          إدارة الأكاديمية
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          التقارير
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          سجلّات تسجيل الطلاب في الفصول الدراسية.
        </p>
      </section>
      {/*
      <EnrollmentsManagement />
      */}
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-10 text-center text-3xl text-muted-foreground shadow-sm">
        <Settings className="h-16 w-16" />
        قيد التطوير
      </div>
    </main>
  );
}
