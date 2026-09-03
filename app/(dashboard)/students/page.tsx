import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { StudentsManagement } from "@/components/students/students-management";
import { MyChildren } from "@/components/students/my-children";
import { MyCircleStudents } from "@/components/students/my-circle-students";

export default async function StudentsPage() {
  const user = await getCurrentUser();
  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];

  const canManage = permissions.includes("students.manage");
  const isParent = permissions.includes("parent.children.view");
  const isQuranTeacher = roles.includes("quran_teacher");

  if (!canManage && !isParent && !isQuranTeacher) {
    redirect("/");
  }

  const subtitle = canManage
    ? "أضف الطلاب وحدّث بياناتهم وتابع حالاتهم."
    : isParent
      ? "تابع بيانات ونتائج أبنائك."
      : "تابع طلاب حلقتك وتقدمهم في الحفظ.";

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الطلاب
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </section>
      {canManage ? (
        <StudentsManagement />
      ) : isParent ? (
        <MyChildren />
      ) : (
        <MyCircleStudents />
      )}
    </main>
  );
}
