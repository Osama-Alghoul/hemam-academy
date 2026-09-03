import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { EnrollmentsManagement } from "@/components/reports/enrollments-management";

export default async function ReportsPage() {
  const user = await getCurrentUser();
  // reports.view is granted to every role in the live matrix (including
  // student/parent), so it can't gate this page — it's a full enrollment-
  // management CRUD screen. Gate on students.manage instead, matching
  // components/permission-context.tsx's "reports" nav-visibility rule.
  if (!user?.permissions?.includes("students.manage")) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          التقارير
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          سجلّات تسجيل الطلاب في الفصول الدراسية.
        </p>
      </section>
      <EnrollmentsManagement />
    </main>
  );
}
