import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { WorkshopsManagement } from "@/components/workshops/workshops-management";

export default async function WorkshopsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/workshops")!(user)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الدورات والورش
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إدارة الدورات، تحضير جلسات المجموعات، والأنشطة الرياضية.
        </p>
      </section>
      <WorkshopsManagement />
    </main>
  );
}
