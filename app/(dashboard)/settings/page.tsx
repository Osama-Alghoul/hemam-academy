import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { SettingsManagement } from "@/components/settings/settings-management";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/settings")!(user)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الإعدادات
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إدارة الفصول الدراسية والأدوار والصلاحيات.
        </p>
      </section>
      <SettingsManagement />
    </main>
  );
}
