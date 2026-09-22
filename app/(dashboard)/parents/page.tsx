import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ParentsManagement } from "@/components/parents/parents-management";

export default async function ParentsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/parents")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          أولياء الأمور
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إدارة ملفات أولياء الأمور وإنشاء حسابات الدخول لهم.
        </p>
      </section>
      <ParentsManagement
        canEdit={permissions.includes("parents.edit")}
        canDelete={permissions.includes("parents.delete")}
        canRelinkParents={permissions.includes("students.edit")}
      />
    </main>
  );
}
