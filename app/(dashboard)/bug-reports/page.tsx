import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { BugReportsManagement } from "@/components/bug-reports/bug-reports-management";

export default async function BugReportsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/bug-reports")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الشكاوى وبلاغات الأخطاء
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          بلاغات الأعطال والشكاوى الفنية المُرسلة من جميع المستخدمين.
        </p>
      </section>
      <BugReportsManagement canManage={permissions.includes("bug_reports.manage")} />
    </main>
  );
}
