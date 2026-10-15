import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { hasOversightRole, supervisorPointsDomains } from "@/lib/roles";
import { listEducationalStages } from "@/lib/api/resources/educational-stages";
import { listQuranCircles } from "@/lib/api/resources/quran-circles";
import { listGroups } from "@/lib/api/resources/groups";
import {
  PointsManagement,
  type TeacherOption,
} from "@/components/points/points-management";

export default async function PointsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/points")!(user)) {
    redirect("/");
  }

  // Filter lists load here, in parallel. From the client they'd be queued
  // Server Actions, run one after another before the table could load.
  const isOversight = hasOversightRole(user.roles);
  // A supervisor only gets their own domain (circles and/or groups).
  const domains = supervisorPointsDomains(user.roles);
  const canViewCircles =
    isOversight &&
    user.permissions.includes("quran_circles.view") &&
    (domains?.circles ?? true);
  const canViewGroups =
    isOversight &&
    user.permissions.includes("groups.view") &&
    (domains?.groups ?? true);

  const [stages, circles, groups] = await Promise.all([
    listEducationalStages({ is_active: true }).catch(() => []),
    canViewCircles
      ? listQuranCircles({ per_page: 200 })
          .then((r) =>
            r.items.map((c) => ({
              value: `circle:${c.id}`,
              label: `${c.teacher?.name ?? "بدون معلم"} - حلقة ${c.name}`,
            })),
          )
          .catch(() => [])
      : Promise.resolve([]),
    canViewGroups
      ? listGroups({ per_page: 200 })
          .then((r) =>
            r.items.map((g) => ({
              value: `group:${g.id}`,
              label: `${g.supervisor?.name ?? "بدون موجه"} - مجموعة ${g.name}`,
            })),
          )
          .catch(() => [])
      : Promise.resolve([]),
  ]);
  const teacherOptions: TeacherOption[] = [...circles, ...groups].sort((a, b) =>
    a.label.localeCompare(b.label, "ar"),
  );

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">إدارة الأكاديمية</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          النقاط
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          يظهر لكل معلم طلابه فقط، ويمكن إضافة النقاط لطالب واحد أو لعدة طلاب معًا.
        </p>
      </section>
      <PointsManagement stages={stages} teacherOptions={teacherOptions} />
    </main>
  );
}
