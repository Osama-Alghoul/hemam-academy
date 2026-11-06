"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  MessageSquareWarning,
  Star,
  Users,
} from "lucide-react";
import {
  getEducationalOverview,
  type EducationalOverview,
} from "@/lib/api/resources/supervisor";
import { listWorkshopPreparations } from "@/lib/api/resources/workshop-preparations";
import { listBehaviorIncidents } from "@/lib/api/resources/behavior-incidents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StaffEvaluationFormDialog } from "@/components/staff-evaluations/staff-evaluation-form-dialog";
import { StaffEvaluationsList } from "@/components/staff-evaluations/staff-evaluations-list";
import { AnnouncementsCarousel } from "@/components/shared/announcements-carousel";
import type { Prefetched } from "@/lib/api/envelope";
import type { PaginatedResult } from "@/lib/api/types";
import type { AnnouncementResource } from "@/lib/api/resources/announcements";
import type { StaffEvaluationResource } from "@/lib/api/resources/staff-evaluations";

/** Everything this dashboard loads, already fetched by the page (GET /dashboard/me). */
export interface EducationalSupervisorDashboardInitial {
  overview: Prefetched<EducationalOverview>;
  pendingWorkshops: number | null;
  recentIncidents: number | null;
  announcements?: AnnouncementResource[];
  staffEvaluations?: Prefetched<PaginatedResult<StaffEvaluationResource>>;
}

const workshopStatusLabels: Record<string, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

const sportsStatusLabels: Record<string, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

/**
 * Educational Supervisor home dashboard - 4 sections per spec:
 * 1. متابعة سير اليوم التربوي (per-group today's completion).
 * 2. مراجعة واعتماد التحضير التربوي (pending count + link - full review
 *    queue already lives at /workshops, not duplicated here).
 * 3. سجل السلوك والانضباط (recent incidents count + link to /attendance).
 * 4. تقييم موجهي المجموعات ومسؤولي الأنشطة (new StaffEvaluation feature).
 */
export function EducationalSupervisorDashboard({
  initial,
}: {
  /** When given, nothing is fetched on mount. */
  initial?: EducationalSupervisorDashboardInitial;
} = {}) {
  const [overview, setOverview] = useState<EducationalOverview | null>(
    initial?.overview.ok ? initial.overview.data : null,
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.overview.ok ? initial.overview.error : null,
  );

  const [pendingWorkshops, setPendingWorkshops] = useState<number | null>(
    initial?.pendingWorkshops ?? null,
  );
  const [recentIncidents, setRecentIncidents] = useState<number | null>(
    initial?.recentIncidents ?? null,
  );

  const [evalOpen, setEvalOpen] = useState(false);
  const [evalRefreshKey, setEvalRefreshKey] = useState(0);

  function load() {
    setLoading(true);
    setError(null);
    getEducationalOverview()
      .then(setOverview)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "تعذر تحميل متابعة اليوم التربوي.",
        );
      })
      .finally(() => setLoading(false));

    listWorkshopPreparations({ status: "submitted", per_page: 1 })
      .then((r) => setPendingWorkshops(r.meta.total))
      .catch(() => setPendingWorkshops(null));

    listBehaviorIncidents({ per_page: 1 })
      .then((r) => setRecentIncidents(r.meta.total))
      .catch(() => setRecentIncidents(null));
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
          متابعة سير اليوم التربوي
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
        ) : overview && overview.groups.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">عدد المجموعات</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.groups_count}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">متوسط الاكتمال</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.average_completion}%
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">مكتملة بالكامل</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {overview.summary.fully_completed_count}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <p className="text-xs text-muted-foreground">التاريخ</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {overview.date}
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {overview.groups.map((group) => (
                <div
                  key={group.group_id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">
                      {group.group_name}
                    </p>
                    <Badge
                      variant={
                        group.completion_percentage === 100
                          ? "default"
                          : "outline"
                      }
                    >
                      {group.completion_percentage}%
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="size-3.5" />
                    {group.students_count} طالب
                    {group.guide_name ? ` - ${group.guide_name}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded-lg bg-muted px-2 py-1 text-muted-foreground">
                      الورشة:{" "}
                      {group.workshop_status
                        ? (workshopStatusLabels[group.workshop_status] ??
                          group.workshop_status)
                        : "لم تُحضَّر"}
                    </span>
                    <span className="rounded-lg bg-muted px-2 py-1 text-muted-foreground">
                      النشاط الرياضي:{" "}
                      {group.sports_activity_status
                        ? (sportsStatusLabels[group.sports_activity_status] ??
                          group.sports_activity_status)
                        : "لا يوجد"}
                    </span>
                    <span className="rounded-lg bg-muted px-2 py-1 text-muted-foreground">
                      الحضور: {group.attendance_rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            <ClipboardList className="size-6" />
            لا يوجد مجموعات لعرضها.
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/workshops"
          className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-muted/50"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">
              مراجعة واعتماد التحضير التربوي
            </p>
            <CheckCircle2 className="size-5 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {pendingWorkshops ?? "-"}
          </p>
          <p className="text-xs text-muted-foreground">
            تحضير بانتظار المراجعة - عرض القائمة الكاملة في صفحة الورش
          </p>
        </Link>

        <Link
          href="/attendance"
          className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-muted/50"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">
              سجل السلوك والانضباط
            </p>
            <MessageSquareWarning className="size-5 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {recentIncidents ?? "-"}
          </p>
          <p className="text-xs text-muted-foreground">
            إجمالي الحالات السلوكية المرصودة - عرض السجل الكامل في صفحة الحضور
          </p>
        </Link>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">
            تقييم موجهي المجموعات ومسؤولي الأنشطة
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
        roles={["group_guide", "sports_officer"]}
        title="تقييم موجه مجموعة / مسؤول نشاط"
        onSuccess={() => setEvalRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
