import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { overseesArea } from "@/lib/roles";
import { listEducationalStages } from "@/lib/api/resources/educational-stages";
import { listQuranCircles } from "@/lib/api/resources/quran-circles";
import { listGroups } from "@/lib/api/resources/groups";
import { meetingsOf } from "@/lib/schedule";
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
  // The teacher picker lists a whole area only to whoever oversees it:
  // circles for the Quran supervisor, groups for the educational one.
  const canViewCircles =
    overseesArea(user.roles, "quran") &&
    user.permissions.includes("quran_circles.view");
  const canViewGroups =
    overseesArea(user.roles, "educational") &&
    user.permissions.includes("groups.view");

  const [stages, circles, groups] = await Promise.all([
    listEducationalStages({ is_active: true }).catch(() => []),
    canViewCircles
      ? listQuranCircles({ per_page: 200 })
          .then((r) =>
            r.items.map((c) => ({
              value: `circle:${c.id}`,
              label: `${c.teacher?.name ?? "بدون معلم"} - حلقة ${c.name}`,
              days: meetingsOf(c).map((m) => m.day),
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
              days: meetingsOf(g).map((m) => m.day),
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
