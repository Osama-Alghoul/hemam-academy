import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { UsersManagement } from "@/components/users/users-management";

export default async function TeachersPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/teachers")!(user)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          المعلمون
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          عرض حسابات معلمي القرآن.
        </p>
      </section>
      <UsersManagement
        initialRoleFilter="quran_teacher"
        readOnly
        profileBasePath="/teachers"
      />
    </main>
  );
}
