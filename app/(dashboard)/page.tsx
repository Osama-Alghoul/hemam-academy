import AcademyDashboard from "@/components/academy-dashboard";
import { ParentDashboard } from "@/components/dashboard/parent-dashboard";
import { TeacherDashboard } from "@/components/dashboard/teacher-dashboard";
import { GroupGuideDashboard } from "@/components/dashboard/group-guide-dashboard";
import { SportsOfficerDashboard } from "@/components/dashboard/sports-officer-dashboard";
import { EducationalSupervisorDashboard } from "@/components/dashboard/educational-supervisor-dashboard";
import { QuranSupervisorDashboard } from "@/components/dashboard/quran-supervisor-dashboard";
import { GenericDashboard } from "@/components/dashboard/generic-dashboard";
import { MyWorkshopsCard } from "@/components/dashboard/my-workshops-card";
import { getCurrentUser } from "@/app/actions/auth";
import { getAdminDashboard } from "@/lib/api/resources/dashboard";
import { getAttendanceSummary } from "@/lib/api/resources/attendance";
import { listMyWorkshops } from "@/lib/api/resources/workshops";
import { hasStaffRole } from "@/lib/roles";

const arabicWeekday = new Intl.DateTimeFormat("ar", { weekday: "long" });

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function Page() {
  const user = await getCurrentUser();
  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];

  // dashboard.admin matches GET /dashboard/admin's own documented permission
  // exactly (super_admin, general_manager) - students.manage now only holds
  // for super_admin, which silently dropped general_manager to the generic
  // dashboard.
  if (permissions.includes("dashboard.admin")) {
    const dashboard = await getAdminDashboard();

    const today = new Date();
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (6 - i));
      return date;
    });

    const summaries = await Promise.all(
      last7Days.map((date) =>
        getAttendanceSummary({ date: isoDate(date) }).catch(() => null),
      ),
    );

    const weeklyAttendance = last7Days.map((date, i) => ({
      day: arabicWeekday.format(date),
      pct: summaries[i]?.attendanceRatePct ?? 0,
    }));

    const todaySummary = summaries[summaries.length - 1];

    return (
      <AcademyDashboard
        dashboard={dashboard}
        attendanceRatePct={todaySummary?.attendanceRatePct ?? null}
        weeklyAttendance={weeklyAttendance}
      />
    );
  }

  // Role-based, not permission-based: super_admin also holds
  // parent.children.view (it holds every permission in the live matrix),
  // which would otherwise misroute it here - but this branch only runs for
  // roles without dashboard.admin anyway, so super_admin never reaches it.
  const isParent = roles.includes("parent");
  const isQuranTeacher = roles.includes("quran_teacher");
  const isGroupGuide = roles.includes("group_guide");
  const isSportsOfficer = roles.includes("sports_officer");
  const isEducationalSupervisor = roles.includes("educational_supervisor");
  const isQuranSupervisor = roles.includes("quran_supervisor");

  // Roles are additive (e.g. a quran_supervisor can also be granted
  // quran_teacher), so every matching role's dashboard is stacked rather
  // than picking just one. Oversight dashboards come first since they're
  // the account's main job. Field dashboards (teacher/guide/sports) render
  // only when they have something to show if anything else is on the page,
  // so a role that was granted without a real circle/group/activity behind
  // it doesn't add an empty "لا يوجد اي نشاط اليوم" block.
  const hasAlwaysOnDashboard =
    isEducationalSupervisor || isQuranSupervisor || isParent;

  const subtitle = isEducationalSupervisor
    ? "تابع سير اليوم التربوي واعتمد التحضير وقيّم الكادر."
    : isQuranSupervisor
      ? "تابع سير المسارين القرآنية واعتمد التحضير وقيّم المربين."
      : isParent
        ? "تابع بيانات ونتائج أبنائك."
        : isQuranTeacher
          ? "تابع طلاب حلقتك وتقدمهم في الحفظ."
          : isGroupGuide
            ? "تابع مجموعتك وسجّل حضورها وحالتها السلوكية."
            : isSportsOfficer
              ? "تابع أنشطتك الرياضية اليوم وسجّل حضورها وتقييماتها."
              : "مرحبًا بك في أكاديمية الصفوة.";

  const hasRoleDashboard =
    hasAlwaysOnDashboard || isQuranTeacher || isGroupGuide || isSportsOfficer;

  // Workshops this account presents - any staff role can be a presenter.
  const myWorkshops = hasStaffRole(roles)
    ? await listMyWorkshops().catch(() => [])
    : [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">نظرة عامة</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          لوحة التحكم
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </section>
      {isEducationalSupervisor ? <EducationalSupervisorDashboard /> : null}
      {isQuranSupervisor ? <QuranSupervisorDashboard /> : null}
      {isQuranTeacher ? (
        <TeacherDashboard hideWhenEmpty={hasAlwaysOnDashboard} />
      ) : null}
      {isGroupGuide ? (
        <GroupGuideDashboard hideWhenEmpty={hasAlwaysOnDashboard} />
      ) : null}
      {isSportsOfficer ? (
        <SportsOfficerDashboard hideWhenEmpty={hasAlwaysOnDashboard} />
      ) : null}
      <MyWorkshopsCard
        workshops={myWorkshops}
        canOpen={permissions.includes("workshops.view")}
        userId={user?.id ?? 0}
      />
      {isParent ? <ParentDashboard /> : null}
      {!hasRoleDashboard && user ? <GenericDashboard user={user} /> : null}
    </main>
  );
}
