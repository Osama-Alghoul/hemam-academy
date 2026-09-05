import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { AttendanceManagement } from "@/components/attendance/attendance-management";

export default async function AttendancePage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/attendance")!(user)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الحضور والغياب
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          سجّل الحضور وتابع الملاحظات السلوكية للطلاب.
        </p>
      </section>
      <AttendanceManagement />
    </main>
  );
}
