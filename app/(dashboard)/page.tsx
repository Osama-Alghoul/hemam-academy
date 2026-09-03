import AcademyDashboard from "@/components/academy-dashboard";
import { getAdminDashboard } from "@/lib/api/resources/dashboard";
import { getAttendanceSummary } from "@/lib/api/resources/attendance";

const arabicWeekday = new Intl.DateTimeFormat("ar", { weekday: "long" });

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function Page() {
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
