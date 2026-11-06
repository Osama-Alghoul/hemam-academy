"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Star,
  Users,
} from "lucide-react";
import {
  getQuranWeeklyPaceOverview,
  type QuranWeeklyPaceOverview,
} from "@/lib/api/resources/supervisor";
import { listQuranPreparations } from "@/lib/api/resources/quran-preparations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StaffEvaluationFormDialog } from "@/components/staff-evaluations/staff-evaluation-form-dialog";
import { StaffEvaluationsList } from "@/components/staff-evaluations/staff-evaluations-list";
import { NextAssignmentsList } from "@/components/quran/next-assignments-list";
import { SupervisorNotesList } from "@/components/quran/supervisor-notes-list";
import { AnnouncementsCarousel } from "@/components/shared/announcements-carousel";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult } from "@/lib/api/types";
import type { AnnouncementResource } from "@/lib/api/resources/announcements";
import type { StaffEvaluationResource } from "@/lib/api/resources/staff-evaluations";
import type { NextAssignmentResource } from "@/lib/api/resources/next-assignments";
import type { MemorizationRecordResource } from "@/lib/api/resources/memorization-records";

/** Everything this dashboard loads, already fetched by the page (GET /dashboard/me). */
export interface QuranSupervisorDashboardInitial {
  overview: Prefetched<QuranWeeklyPaceOverview>;
  pendingPreparations: number | null;
  announcements?: AnnouncementResource[];
  nextAssignments?: Prefetched<PaginatedResult<NextAssignmentResource>>;
  supervisorNotes?: Prefetched<PaginatedResult<MemorizationRecordResource>>;
  staffEvaluations?: Prefetched<PaginatedResult<StaffEvaluationResource>>;
}

const trackLabels: Record<string, string> = {
  general: "المسار العام",
  special: "المسار الخاص",
};

/**
 * Quran Supervisor home dashboard - 4 sections per spec:
 * 1+3. متابعة سير المسارين + لوحة التسميع والمراجعة العامة - merged into
 *    one weekly-pace-per-circle view (general track: fixed 0.5 page/week
 *    target; special track: each student's own MemorizationPlan target),
 *    with lagging circles flagged - this single aggregation covers both
 *    bullets, which overlap heavily in the spec.
 * 2. اعتماد التحضير القرآني (pending count + link - full review queue
 *    lives at /quran's "التحضير القرآني" tab, not duplicated here).
 * 4. تقييم المربين القرآنيين (StaffEvaluation feature, quran_teacher role).
 */
export function QuranSupervisorDashboard({
  initial,
}: {
  /** When given, nothing is fetched on mount. */
  initial?: QuranSupervisorDashboardInitial;
} = {}) {
  const [overview, setOverview] = useState<QuranWeeklyPaceOverview | null>(
    initial?.overview.ok ? initial.overview.data : null,
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.overview.ok ? initial.overview.error : null,
  );

  const [pendingPreparations, setPendingPreparations] = useState<number | null>(
    initial?.pendingPreparations ?? null,
  );

  const [evalOpen, setEvalOpen] = useState(false);
  const [evalRefreshKey, setEvalRefreshKey] = useState(0);

  function load() {
    setLoading(true);
    setError(null);
    getQuranWeeklyPaceOverview()
      .then(setOverview)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "تعذر تحميل متابعة سير المسارين.",
        );
      })
      .finally(() => setLoading(false));

    listQuranPreparations({ status: "submitted", per_page: 1 })
      .then((r) => setPendingPreparations(r.meta.total))
      .catch(() => setPendingPreparations(null));
  }

  useEffect(() => {
    if (!initial) {
      load();
    }
  }, [initial]);

  return (
    <div className="space-y-6">
      <AnnouncementsCarousel initial={initial?.announcements} />

      <section className="space-y-3">
        <h3 className="text-lg font-bold text-foreground">
          متابعة سير المسارين ولوحة التسميع والمراجعة العامة
        </h3>
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive">
            <AlertCircle className="mx-auto mb-2 size-5" />
            {error}
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              إعادة المحاولة
            </Button>
          </div>
        ) : overview && overview.circles.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">عدد الحلقات</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.circles_count}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">حلقات متأخرة</p>
                <p className="mt-1 text-xl font-bold text-destructive">
                  {overview.summary.lagging_count}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">المسار العام</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.general_track_circles}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">المسار الخاص</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.special_track_circles}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              الأسبوع الحالي: {overview.week.start_date} إلى{" "}
              {overview.week.end_date}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {overview.circles.map((circle) => (
                <Link
                  key={circle.circle_id}
                  href={`/quran/circles/${circle.circle_id}`}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">
                      {circle.circle_name}
                    </p>
                    {/* No meeting time: nothing to judge the week
                        against, so no status badge at all. Meeting later
                        this week: 0 pages so far is expected, not late. */}
                    {circle.schedule_known ===
                    false ? null : circle.session_held === false ? (
                      <Badge variant="outline">لم يُعقد اللقاء بعد</Badge>
                    ) : circle.is_lagging ? (
                      <Badge variant="destructive">
                        <AlertTriangle className="size-3.5" />
                        متأخرة
                      </Badge>
                    ) : circle.pace_rate !== null ? (
                      <Badge variant="default">{circle.pace_rate}%</Badge>
                    ) : (
                      <Badge variant="outline">لا يوجد أهداف</Badge>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3.5" />
                    {circle.students_count} طالب
                    {circle.teacher_name ? ` - ${circle.teacher_name}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {trackLabels[circle.quran_path] ?? circle.quran_path} -{" "}
                    {circle.students_on_pace} من {circle.students_with_target}{" "}
                    ضمن الوتيرة الأسبوعية
                  </p>
                  {circle.schedule_known === false ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      لم يُحدد وقت اللقاء
                    </p>
                  ) : null}
                </Link>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            <ClipboardList className="size-6" />
            لا يوجد حلقات لعرضها.
          </div>
        )}
      </section>

      <section>
        <Link
          href="/quran"
          className="block rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-muted/50"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">
              اعتماد التحضير القرآني
            </p>
            <CheckCircle2 className="size-5 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {pendingPreparations ?? "-"}
          </p>
          <p className="text-xs text-muted-foreground">
            تحضير قرآني بانتظار المراجعة - عرض القائمة الكاملة في تبويب
            &quot;التحضير القرآني&quot;
          </p>
        </Link>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-foreground">الورد القادم</h3>
          <NextAssignmentsList initial={initial?.nextAssignments} />
        </section>
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-foreground">ملاحظات المربين</h3>
          <SupervisorNotesList initial={initial?.supervisorNotes} />
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">
            تقييم المربين القرآنيين
          </h3>
          <Button size="sm" onClick={() => setEvalOpen(true)}>
            <Star className="size-4" />
            تقييم جديد
          </Button>
        </div>
        <StaffEvaluationsList
          refreshKey={evalRefreshKey}
          initial={initial?.staffEvaluations}
        />
      </section>

      <StaffEvaluationFormDialog
        open={evalOpen}
        onOpenChange={setEvalOpen}
        roles={["quran_teacher"]}
        title="تقييم مربٍ قرآني"
        onSuccess={() => setEvalRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
