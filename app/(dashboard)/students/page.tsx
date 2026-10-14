import { redirect } from "next/navigation";
import Link from "next/link";
import { FileClock } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { hasStaffRole, isScopedToOwnQuranCircle } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { StudentsManagement } from "@/components/students/students-management";
import { MyChildren } from "@/components/students/my-children";
import { MyCircleStudents } from "@/components/students/my-circle-students";

export default async function StudentsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/students")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];
  const roles = user.roles ?? [];

  // Role-based, not permission-based: super_admin also holds
  // parent.children.view (it holds every permission in the live matrix), so
  // checking the permission here would wrongly route real staff accounts
  // into the parent-only "my children" view instead of the students list.
  //
  // Roles are additive (lib/roles.ts): each applicable view is shown, and a
  // narrow role never hides a broader one. A quran_teacher who is also a
  // quran_supervisor gets the full list (the BE returns every student for
  // them), not the own-circle view.
  const isParent = roles.includes("parent");
  const isStaff = hasStaffRole(roles);
  // The own-circle view (with Quran progress) only fits an account whose
  // only scoped role is quran_teacher. A teacher who is also a group_guide /
  // sports_officer gets the plain list instead, which the BE (AccessScope)
  // limits to the students of all their roles combined.
  const isQuranTeacher =
    isScopedToOwnQuranCircle(roles) &&
    !roles.some((role) => ["group_guide", "sports_officer"].includes(role));
  const canView = permissions.includes("students.view");
  const canViewLogs = permissions.includes("student_logs.view");

  const subtitle =
    isParent && !isStaff
    ? "تابع بيانات ونتائج أبنائك."
    : isQuranTeacher
      ? "تابع طلاب حلقتك وتقدمهم في الحفظ."
      : "أضف الطلاب وحدّث بياناتهم وتابع حالاتهم.";

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-2 text-sm font-semibold text-accent">
              إدارة الأكاديمية
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
              الطلاب
            </h2>
          </div>
          {canViewLogs ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/students/logs" />}
            >
              <FileClock className="size-4" />
              سجل التعديلات
            </Button>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </section>
      {isParent ? <MyChildren /> : null}
      {isStaff && isQuranTeacher ? <MyCircleStudents /> : null}
      {isStaff && !isQuranTeacher && canView ? (
        <StudentsManagement
          canCreate={permissions.includes("students.create")}
          canEdit={permissions.includes("students.edit")}
          canDelete={permissions.includes("students.delete")}
          canViewDetails={permissions.includes("users.view")}
        />
      ) : null}
    </main>
  );
}
