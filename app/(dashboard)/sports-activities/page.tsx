import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { SportsActivitiesManagement } from "@/components/sports-activities/sports-activities-management";

export default async function SportsActivitiesPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/sports-activities")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الأنشطة الرياضية
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إدارة الفعاليات والأنشطة الرياضية بالأكاديمية.
        </p>
      </section>
      <SportsActivitiesManagement
        canCreate={permissions.includes("sports.create")}
        canEdit={permissions.includes("sports.edit")}
        canDelete={permissions.includes("sports.delete")}
      />
    </main>
  );
}
