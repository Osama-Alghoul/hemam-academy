import AcademyDashboard from "@/components/academy-dashboard";
import {
  ParentDashboard,
  type ParentDashboardInitial,
} from "@/components/dashboard/parent-dashboard";
import {
  TeacherDashboard,
  type PreparationStatus,
} from "@/components/dashboard/teacher-dashboard";
import { GroupGuideDashboard } from "@/components/dashboard/group-guide-dashboard";
import { SportsOfficerDashboard } from "@/components/dashboard/sports-officer-dashboard";
import { EducationalSupervisorDashboard } from "@/components/dashboard/educational-supervisor-dashboard";
import { QuranSupervisorDashboard } from "@/components/dashboard/quran-supervisor-dashboard";
import { GenericDashboard } from "@/components/dashboard/generic-dashboard";
import { MyWorkshopsCard } from "@/components/dashboard/my-workshops-card";
import { getCurrentUser } from "@/app/actions/auth";
import { loadMyDashboard } from "@/lib/dashboard-sections";
import {
  type AdminDashboardResource,
  type MyDashboardResource,
  type PreparationStatusResource,
} from "@/lib/api/resources/dashboard";
import type { AnnouncementResource } from "@/lib/api/resources/announcements";
import type { GroupResource } from "@/lib/api/resources/groups";
import type {
  ChildBehaviorIncident,
  ChildSessionNote,
} from "@/lib/api/resources/parents";
import type { QuranCircleResource } from "@/lib/api/resources/quran-circles";
import type { SportsActivityResource } from "@/lib/api/resources/sports-activities";
import type {
  QuranStudentProfileResource,
  StudentResource,
} from "@/lib/api/resources/students";
import type {
  EducationalOverview,
  QuranWeeklyPaceOverview,
} from "@/lib/api/resources/supervisor";
import type { StaffEvaluationResource } from "@/lib/api/resources/staff-evaluations";
import type { AcademicTermResource } from "@/lib/api/resources/terms";
import type { WorkshopResource } from "@/lib/api/resources/workshops";
import {
  dataOf,
  prefetched,
  prefetchedItems,
  prefetchedPage,
  type SubResponse,
} from "@/lib/api/envelope";

const arabicWeekday = new Intl.DateTimeFormat("ar", { weekday: "long" });

function toPrepStatus(
  raw: PreparationStatusResource | null | undefined,
): PreparationStatus | null {
  return raw
    ? {
        needed: raw.needed,
        date: raw.date,
        nextSessionNumber: raw.next_session_number,
        termId: raw.term_id,
      }
    : null;
}

/** The total of a per_page=1 count call, or null when it failed. */
function totalOf(sub: SubResponse | null | undefined): number | null {
  return dataOf(prefetchedPage(sub))?.meta.total ?? null;
}

function parentInitial(
  section: NonNullable<MyDashboardResource["parent"]>,
  announcements: AnnouncementResource[] | undefined,
): ParentDashboardInitial {
  const children = prefetched<StudentResource[]>(section.children)!;
  const perChild: ParentDashboardInitial["perChild"] = {};
  for (const student of dataOf(children) ?? []) {
    perChild[student.id] = {
      behavior:
        dataOf(
          prefetched<ChildBehaviorIncident[]>(section.behavior[student.id]),
        ) ?? null,
      sessionNotes:
        dataOf(
          prefetched<ChildSessionNote[]>(section.session_notes[student.id]),
        ) ?? null,
    };
  }

  return {
    children: children.ok
      ? {
          ok: true,
          // A child with no Quran profile (or one the parent can't read)
          // shows "لا يوجد ملف حفظ بعد", as before.
          data: children.data.map((student) => ({
            student,
            profile:
              dataOf(
                prefetched<QuranStudentProfileResource>(
                  section.quran_profiles[student.id],
                ),
              ) ?? null,
          })),
        }
      : children,
    perChild,
    announcements,
  };
}

export default async function Page() {
  const user = await getCurrentUser();
  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];

  // One GET /dashboard/me?sections=<name> per section the account gets, in
  // parallel, each scoped and permission-checked by the BE exactly like the
  // endpoint it comes from. A section that errors or takes longer than
  // SECTION_TIMEOUT_MS comes back failed and shows its own error state; the
  // rest of the page renders normally.
  const me = await loadMyDashboard(user);

  // dashboard.admin matches GET /dashboard/admin's own permission
  // (super_admin, general_manager); the BE sends the admin section to the
  // same accounts.
  if (permissions.includes("dashboard.admin") && me.admin) {
    const dashboard = prefetched<AdminDashboardResource>(me.admin.dashboard)!;
    if (!dashboard.ok) {
      throw new Error(dashboard.error);
    }

    const rates = me.admin.weekly_attendance.map(({ date, summary }) => ({
      date,
      pct:
        dataOf(prefetched<{ attendance_rate_pct: number }>(summary))
          ?.attendance_rate_pct ?? null,
    }));

    const weeklyAttendance = rates.map(({ date, pct }) => ({
      // Noon UTC, so the weekday is the BE's date whatever the server's timezone.
      day: arabicWeekday.format(new Date(`${date}T12:00:00Z`)),
      pct: pct ?? 0,
    }));

    return (
      <AcademyDashboard
        dashboard={dashboard.data}
        attendanceRatePct={rates[rates.length - 1]?.pct ?? null}
        weeklyAttendance={weeklyAttendance}
        pendingBugReports={
          dataOf(
            prefetched<{ pending_count: number }>(me.admin.pending_bug_reports),
          )?.pending_count ?? null
        }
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

  // Workshops this account presents - the BE only sends it for staff roles.
  const myWorkshops =
    dataOf(prefetched<WorkshopResource[]>(me.my_workshops)) ?? [];
  const announcements = dataOf(
    prefetchedItems<AnnouncementResource>(me.announcements),
  );
  const staffEvaluations = prefetchedPage<StaffEvaluationResource>(
    me.staff_evaluations,
  );

  const educational = me.educational_supervisor;
  const quranSupervisor = me.quran_supervisor;
  const teacher = me.quran_teacher;
  const guide = me.group_guide;

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">نظرة عامة</p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          لوحة التحكم
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
      </section>
      {isEducationalSupervisor ? (
        <EducationalSupervisorDashboard
          initial={
            educational
              ? {
                  overview: prefetched<EducationalOverview>(
                    educational.overview,
                  )!,
                  pendingWorkshops: totalOf(educational.pending_preparations),
                  recentIncidents: totalOf(educational.incidents),
                  announcements,
                  staffEvaluations,
                }
              : undefined
          }
        />
      ) : null}
      {isQuranSupervisor ? (
        <QuranSupervisorDashboard
          initial={
            quranSupervisor
              ? {
                  overview: prefetched<QuranWeeklyPaceOverview>(
                    quranSupervisor.overview,
                  )!,
                  pendingPreparations: totalOf(
                    quranSupervisor.pending_preparations,
                  ),
                  announcements,
                  nextAssignments: prefetchedPage(
                    quranSupervisor.next_assignments,
                  ),
                  supervisorNotes: prefetchedPage(
                    quranSupervisor.supervisor_notes,
                  ),
                  staffEvaluations,
                }
              : undefined
          }
        />
      ) : null}
      {isQuranTeacher ? (
        <TeacherDashboard
          hideWhenEmpty={hasAlwaysOnDashboard}
          initial={
            teacher
              ? {
                  circle: prefetched<QuranCircleResource>(teacher.circle)!,
                  prepStatus: toPrepStatus(teacher.preparation_status),
                  records: prefetchedPage(teacher.records),
                  nextAssignments: prefetchedPage(teacher.next_assignments),
                  preparations: prefetchedPage(teacher.preparations),
                  terms: dataOf(
                    prefetchedItems<AcademicTermResource>(teacher.terms),
                  ),
                }
              : undefined
          }
        />
      ) : null}
      {isGroupGuide ? (
        <GroupGuideDashboard
          hideWhenEmpty={hasAlwaysOnDashboard}
          initial={
            guide
              ? {
                  group: prefetched<GroupResource>(guide.group)!,
                  students: dataOf(
                    prefetched<StudentResource[]>(guide.students),
                  ),
                  prepStatus: toPrepStatus(guide.preparation_status),
                }
              : undefined
          }
        />
      ) : null}
      {isSportsOfficer ? (
        <SportsOfficerDashboard
          hideWhenEmpty={hasAlwaysOnDashboard}
          initial={prefetchedItems<SportsActivityResource>(
            me.sports_officer?.activities,
          )}
        />
      ) : null}
      <MyWorkshopsCard
        workshops={myWorkshops}
        canOpen={permissions.includes("workshops.view")}
        userId={user?.id ?? 0}
      />
      {isParent ? (
        <ParentDashboard
          initial={
            me.parent ? parentInitial(me.parent, announcements) : undefined
          }
        />
      ) : null}
      {!hasRoleDashboard && user ? <GenericDashboard user={user} /> : null}
    </main>
  );
}
