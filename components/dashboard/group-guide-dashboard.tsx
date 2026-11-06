"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarX2,
  ClipboardCheck,
  FileEdit,
  Megaphone,
  MessageSquareWarning,
  Users,
} from "lucide-react";
import { getMyGroupSafe, getGroupStudents, type GroupResource } from "@/lib/api/resources/groups";
import type { StudentResource } from "@/lib/api/resources/students";
import { listTerms, getCurrentTerm, type AcademicTermResource } from "@/lib/api/resources/terms";
import { listWorkshopPreparations } from "@/lib/api/resources/workshop-preparations";
import { meetingsOf, nextMeetingDate } from "@/lib/schedule";
import type { Prefetched } from "@/lib/api/envelope";
import type { PreparationStatus } from "@/components/dashboard/teacher-dashboard";
import { canRecordGroupAttendance } from "@/lib/groups";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordAttendanceDialog } from "@/components/attendance/record-attendance-dialog";
import { BehaviorIncidentFormDialog } from "@/components/attendance/behavior-incident-form-dialog";
import { WorkshopPreparationFormDialog } from "@/components/workshops/workshop-preparation-form-dialog";
import { AnnouncementFormDialog } from "@/components/shared/announcement-form-dialog";

/** Everything this dashboard loads, already fetched by the page (GET /dashboard/me). */
export interface GroupGuideDashboardInitial {
  group: Prefetched<GroupResource>;
  students?: StudentResource[];
  prepStatus: PreparationStatus | null;
}

/**
 * Quick-actions widget for group_guide: "today's" target is simply their
 * own assigned group (educational groups aren't scheduled per day like
 * sports activities are), with one-tap entry points into recording
 * attendance and behavior for it. Shows the "لا يوجد اي نشاط اليوم" empty
 * state when GET /groups/my 404s (no group assigned at all).
 */
export function GroupGuideDashboard({
  hideWhenEmpty = false,
  initial,
}: {
  hideWhenEmpty?: boolean;
  /** When given, nothing is fetched on mount. */
  initial?: GroupGuideDashboardInitial;
} = {}) {
  const { user } = useUser();
  const initialGroup = initial?.group;
  const [group, setGroup] = useState<GroupResource | null>(
    initialGroup?.ok ? initialGroup.data : null,
  );
  const [notAssigned, setNotAssigned] = useState(
    initialGroup !== undefined && !initialGroup.ok && initialGroup.status === 404,
  );
  const [error, setError] = useState<string | null>(
    initialGroup && !initialGroup.ok && initialGroup.status !== 404
      ? initialGroup.error
      : null,
  );
  const [loading, setLoading] = useState(!initial);

  const [students, setStudents] = useState<StudentResource[]>(
    initial?.students ?? [],
  );
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);

  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [behaviorOpen, setBehaviorOpen] = useState(false);
  const [announcementOpen, setAnnouncementOpen] = useState(false);

  const [prepStatus, setPrepStatus] = useState<PreparationStatus | null>(
    initial?.prepStatus ?? null,
  );
  const [prepDialogOpen, setPrepDialogOpen] = useState(false);

  // The next meeting of the group (it may meet on several days a week).
  function loadPrepStatus(g: GroupResource) {
    const date = nextMeetingDate(meetingsOf(g));
    if (!date) {
      setPrepStatus(null);
      return;
    }
    const groupId = g.id;
    getCurrentTerm()
      .then((term) =>
        Promise.all([
          Promise.resolve(term),
          listWorkshopPreparations({ group_id: groupId, date }),
          listWorkshopPreparations({
            group_id: groupId,
            academic_term_id: term.id,
            per_page: 1,
          }),
        ]),
      )
      .then(([term, forDate, latest]) => {
        setPrepStatus({
          needed: forDate.items.length === 0,
          date,
          nextSessionNumber: (latest.items[0]?.session_number ?? 0) + 1,
          termId: term.id,
        });
      })
      .catch(() => setPrepStatus(null));
  }

  function load() {
    setLoading(true);
    setError(null);
    setNotAssigned(false);
    getMyGroupSafe()
      .then((result) => {
        if (!result.found) {
          setNotAssigned(true);
          return;
        }
        setGroup(result.group);
        getGroupStudents(result.group.id).then(setStudents);
        loadPrepStatus(result.group);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل بيانات المجموعة.");
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!initial) {
      load();
    }
  }, [initial]);

  function openBehaviorDialog() {
    if (terms.length === 0) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
    setBehaviorOpen(true);
  }

  if (loading) {
    if (hideWhenEmpty) {return null;}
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

  if (notAssigned || !group) {
    if (hideWhenEmpty) {return null;}
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
        <CalendarX2 className="size-6" />
        لا يوجد اي نشاط اليوم
      </div>
    );
  }

  const canRecordAttendance = canRecordGroupAttendance(group, user);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-primary p-6 text-primary-foreground">
        <p className="text-sm text-primary-foreground/70">مجموعتك اليوم</p>
        <h3 className="mt-1 text-xl font-bold">{group.name}</h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-primary-foreground/75">
          <Users className="size-4" />
          {group.students_count ?? students.length} طالب
        </p>
      </div>

      {!canRecordAttendance ? (
        <p className="flex items-center gap-2 rounded-2xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          <ClipboardCheck className="size-4 shrink-0" />
          تسجيل حضور المجموعة من مهام{" "}
          {group.attendance_recorder?.name ?? "الموجّه المسؤول عن الحضور"}، ويمكنك
          الاطلاع عليه من صفحة الحضور.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {canRecordAttendance ? (
          <Button className="h-auto py-3" onClick={() => setAttendanceOpen(true)}>
            <ClipboardCheck className="size-4" />
            تسجيل الحضور
          </Button>
        ) : null}
        <Button variant="outline" className="h-auto py-3" onClick={openBehaviorDialog}>
          <MessageSquareWarning className="size-4" />
          تسجيل حالة سلوك
        </Button>
        {prepStatus ? (
          <Button
            variant="outline"
            className="h-auto py-3"
            onClick={() => setPrepDialogOpen(true)}
          >
            <FileEdit className="size-4" />
            التحضير التربوي
          </Button>
        ) : null}
        <Button
          variant="outline"
          className="h-auto py-3"
          onClick={() => setAnnouncementOpen(true)}
        >
          <Megaphone className="size-4" />
          نشر إعلان
        </Button>
      </div>

      {prepStatus?.needed ? (
        <div className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <p className="text-sm text-foreground">
            لم يتم رفع التحضير للقاء القادم ({prepStatus.date}) بعد.{" "}
            <button
              type="button"
              className="font-semibold text-destructive underline underline-offset-2"
              onClick={() => setPrepDialogOpen(true)}
            >
              رفع التحضير الآن
            </button>
          </p>
        </div>
      ) : null}

      <WorkshopPreparationFormDialog
        mode="create"
        open={prepDialogOpen}
        onOpenChange={setPrepDialogOpen}
        onSuccess={() => loadPrepStatus(group)}
        defaultTermId={prepStatus?.termId}
        defaultGroupId={group.id}
        defaultSessionNumber={prepStatus?.nextSessionNumber}
        defaultDate={prepStatus?.date}
      />

      <RecordAttendanceDialog
        open={attendanceOpen}
        onOpenChange={setAttendanceOpen}
        onSuccess={() => setAttendanceOpen(false)}
        presetType="educational"
        presetGroupId={group.id}
        presetLabel={group.name}
      />

      <BehaviorIncidentFormDialog
        mode="create"
        students={students}
        terms={terms}
        open={behaviorOpen}
        onOpenChange={setBehaviorOpen}
        onSuccess={() => setBehaviorOpen(false)}
      />

      <AnnouncementFormDialog
        open={announcementOpen}
        onOpenChange={setAnnouncementOpen}
        onSuccess={() => setAnnouncementOpen(false)}
      />
    </div>
  );
}
