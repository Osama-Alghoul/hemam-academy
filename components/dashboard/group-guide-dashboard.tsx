"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CalendarX2, ClipboardCheck, MessageSquareWarning, Users } from "lucide-react";
import { getMyGroupSafe, getGroupStudents, type GroupResource } from "@/lib/api/resources/groups";
import type { StudentResource } from "@/lib/api/resources/students";
import { listTerms, type AcademicTermResource } from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordAttendanceDialog } from "@/components/attendance/record-attendance-dialog";
import { BehaviorIncidentFormDialog } from "@/components/attendance/behavior-incident-form-dialog";

/**
 * Quick-actions widget for group_guide: "today's" target is simply their
 * own assigned group (educational groups aren't scheduled per day like
 * sports activities are), with one-tap entry points into recording
 * attendance and behavior for it. Shows the "لا يوجد اي نشاط اليوم" empty
 * state when GET /groups/my 404s (no group assigned at all).
 */
export function GroupGuideDashboard() {
  const [group, setGroup] = useState<GroupResource | null>(null);
  const [notAssigned, setNotAssigned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [students, setStudents] = useState<StudentResource[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);

  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [behaviorOpen, setBehaviorOpen] = useState(false);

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
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل بيانات المجموعة.");
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openBehaviorDialog() {
    if (terms.length === 0) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
    setBehaviorOpen(true);
  }

  if (loading) {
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
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
        <CalendarX2 className="size-6" />
        لا يوجد اي نشاط اليوم
      </div>
    );
  }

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

      <div className="grid gap-3 sm:grid-cols-2">
        <Button className="h-auto py-3" onClick={() => setAttendanceOpen(true)}>
          <ClipboardCheck className="size-4" />
          تسجيل حضور اليوم
        </Button>
        <Button variant="outline" className="h-auto py-3" onClick={openBehaviorDialog}>
          <MessageSquareWarning className="size-4" />
          تسجيل حالة سلوك
        </Button>
      </div>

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
    </div>
  );
}
