"use client";

import { useEffect, useState } from "react";
import { academyTodayIso } from "@/lib/academy-date";
import {
  AlertCircle,
  AlertTriangle,
  CalendarX2,
  ClipboardCheck,
  ClipboardList,
  MapPin,
  Megaphone,
} from "lucide-react";
import {
  listMySportsActivities,
  type SportsActivityResource,
} from "@/lib/api/resources/sports-activities";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordAttendanceDialog } from "@/components/attendance/record-attendance-dialog";
import { SportsActivityDetailDialog } from "@/components/workshops/sports-activity-detail-dialog";
import { AnnouncementFormDialog } from "@/components/shared/announcement-form-dialog";
import type { Prefetched } from "@/lib/api/envelope";

const statusLabels: Record<string, string> = {
  scheduled: "مجدول",
  completed: "منتهي",
  cancelled: "ملغى",
};

// "Today" in the academy's timezone, not UTC (a day behind after midnight).
const todayIso = academyTodayIso;

/**
 * Quick-actions widget for sports_officer: unlike groups/circles, sports
 * activities are genuinely scheduled per day (activity_date + coach_id), so
 * "today's activity" is a real filter (GET /sports-activities/my?date=)
 * rather than a static assignment. Shows "لا يوجد اي نشاط اليوم" when none
 * are scheduled for today.
 */
export function SportsOfficerDashboard({
  hideWhenEmpty = false,
  initial,
}: {
  hideWhenEmpty?: boolean;
  /** Today's activities, already fetched by the page (GET /dashboard/me). */
  initial?: Prefetched<SportsActivityResource[]>;
} = {}) {
  const [activities, setActivities] = useState<SportsActivityResource[]>(
    initial?.ok ? initial.data : [],
  );
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(
    initial && !initial.ok ? initial.error : null,
  );

  const [attendanceTarget, setAttendanceTarget] =
    useState<SportsActivityResource | null>(null);
  const [detailTargetId, setDetailTargetId] = useState<number | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(false);

  const announcementButton = (
    <Button variant="outline" onClick={() => setAnnouncementOpen(true)}>
      <Megaphone className="size-4" />
      نشر إعلان
    </Button>
  );

  const announcementDialog = (
    <AnnouncementFormDialog
      open={announcementOpen}
      onOpenChange={setAnnouncementOpen}
      onSuccess={() => setAnnouncementOpen(false)}
    />
  );

  function load() {
    setLoading(true);
    setError(null);
    listMySportsActivities({ date: todayIso(), per_page: 50 })
      .then((r) => setActivities(r.items))
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل أنشطة اليوم.",
        );
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!initial) {
      load();
    }
  }, [initial]);

  if (loading) {
    if (hideWhenEmpty) {
      return null;
    }
    return <Skeleton className="h-40 rounded-2xl" />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <AlertCircle className="mx-auto mb-3 size-6 text-destructive" />
        <p className="text-sm text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={load}>
          إعادة المحاولة
        </Button>
      </div>
    );
  }

  if (activities.length === 0) {
    if (hideWhenEmpty) {
      return null;
    }
    return (
      <div className="space-y-3">
        <div className="flex justify-end">{announcementButton}</div>
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <CalendarX2 className="size-6" />
          لا يوجد اي نشاط اليوم
        </div>
        {announcementDialog}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">{announcementButton}</div>
      {activities.map((activity) => (
        <div
          key={activity.id}
          className="rounded-2xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-base font-bold text-foreground">
                {activity.title}
              </h4>
              {activity.location ? (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4" />
                  {activity.location}
                </p>
              ) : null}
            </div>
            <Badge
              variant={activity.status === "completed" ? "default" : "outline"}
            >
              {statusLabels[activity.status] ?? activity.status}
            </Badge>
          </div>
          {!activity.preparation ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              لم يتم رفع التحضير لهذا النشاط بعد.
            </div>
          ) : null}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button
              className="h-auto py-2.5"
              onClick={() => setAttendanceTarget(activity)}
            >
              <ClipboardCheck className="size-4" />
              تسجيل حضور
            </Button>
            <Button
              variant={activity.preparation ? "outline" : "default"}
              className="h-auto py-2.5"
              onClick={() => setDetailTargetId(activity.id)}
            >
              <ClipboardList className="size-4" />
              {activity.preparation ? "التحضير والتقييمات" : "رفع التحضير الآن"}
            </Button>
          </div>
        </div>
      ))}

      <RecordAttendanceDialog
        open={attendanceTarget !== null}
        onOpenChange={(open) => !open && setAttendanceTarget(null)}
        onSuccess={() => setAttendanceTarget(null)}
        presetType="sports"
        presetSportsActivityId={attendanceTarget?.id}
        presetLabel={attendanceTarget?.title}
      />

      <SportsActivityDetailDialog
        activityId={detailTargetId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailTargetId(null);
            // The dialog has no onSuccess callback of its own - refetch on
            // close so a just-uploaded preparation clears the warning below.
            load();
          }
        }}
      />

      {announcementDialog}
    </div>
  );
}
