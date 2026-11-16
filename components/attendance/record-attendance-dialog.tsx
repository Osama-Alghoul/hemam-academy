"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Loader2, Users } from "lucide-react";
import { useUser } from "@/components/user-context";
import {
  getAttendanceSessions,
  listAttendance,
  recordAttendance,
  type AttendanceSession,
  type AttendanceSessions,
  type AttendanceStatus,
  type AttendanceType,
} from "@/lib/api/resources/attendance";
import { dayOfWeekLabels, type DayOfWeek } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import {
  getQuranCircleStudents,
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { getGroupStudents } from "@/lib/api/resources/groups";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { fieldRoleDomains, hasOversightRole, overseesArea } from "@/lib/roles";
import { canRecordGroupAttendance } from "@/lib/groups";
import { MeetingRosterDialog } from "./meeting-roster-dialog";

const typeLabels: Record<AttendanceType, string> = {
  educational: "تعليمي (مجموعة)",
  quranic: "قرآني (حلقة)",
  sports: "رياضي",
  general: "عام",
};

const statusLabels: Record<AttendanceStatus, string> = {
  present: "حاضر",
  absent: "غائب",
  late: "متأخر",
  excused: "معذور",
};

interface RosterRow {
  student_id: number;
  full_name: string;
  status: AttendanceStatus;
  notes: string;
}

export interface RecordAttendanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  /**
   * Quick-actions dashboard usage: locks type/group/circle (or sports
   * activity) to the caller's own target instead of showing the generic
   * pickers. The meeting is still picked below, since attendance may be
   * recorded late for an earlier meeting of the week.
   */
  presetType?: AttendanceType;
  presetGroupId?: number;
  presetCircleId?: number;
  /** Selects this activity among the week's sports meetings. */
  presetSportsActivityId?: number;
  /** Static label shown instead of the group/circle Select when presetType is set, e.g. the group/circle name. */
  presetLabel?: string;
}

interface SavedEntry {
  status: AttendanceStatus;
  notes: string;
}

// Attendance is recorded per meeting (BE: AttendanceSessions): a sports
// activity is identified by its id, any other meeting by its day.
function sessionKey(s: AttendanceSession): string {
  return s.sports_activity_id ? `activity-${s.sports_activity_id}` : s.date;
}

function sessionSelectable(s: AttendanceSession): boolean {
  return s.started && !s.recorded;
}

// A recorded meeting isn't recorded again; clicking it opens its roster to
// change single students instead (e.g. one who came late).
function sessionEditable(s: AttendanceSession, type: AttendanceType): boolean {
  return s.started && s.recorded && type !== "general";
}

// "الأحد 25/10 · 16:00"
function sessionLabel(s: AttendanceSession): string {
  const [, month, day] = s.date.split("-");
  const dayName = dayOfWeekLabels[s.day as DayOfWeek] ?? s.day;
  return `${dayName} ${Number(day)}/${Number(month)}${s.time ? ` · ${s.time}` : ""}`;
}

// General attendance has no meeting to lock: re-recording a day updates it,
// so the roster starts from what was saved for that day (a roster is capped
// at 100 students, so 200 covers it in a single page).
async function fetchGeneralRecords(
  date: string,
): Promise<Map<number, SavedEntry>> {
  const result = await listAttendance({ type: "general", date, per_page: 200 });
  return new Map(
    result.items.map((r) => [
      r.student_id,
      { status: r.status, notes: r.notes ?? "" },
    ]),
  );
}

export function RecordAttendanceDialog({
  open,
  onOpenChange,
  onSuccess,
  presetType,
  presetGroupId,
  presetCircleId,
  presetSportsActivityId,
  presetLabel,
}: RecordAttendanceDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // Loading the full list is only needed to populate the "المجموعة"/"الحلقة"
  // pickers below - group_guide holds groups.view but not
  // quran_circles.view, quran_teacher the reverse, and sports_officer
  // neither. Fetching the one this viewer can't see 403s (unhandled, since
  // this dialog previously only ever opened for roles that held terms.view
  // - a narrower set that always also held the matching list permission).
  const canListGroups = permissions.includes("groups.view");
  const canListCircles = permissions.includes("quran_circles.view");
  // Outside an area the account oversees, a user may only record for their
  // own group / circle / activities (enforced BE-side by AccessScope): offer
  // the overseen types plus the ones their field roles cover, "general" only
  // to a supervisor/manager, and only their own groups/circles.
  const ownDomains = fieldRoleDomains(user?.roles);
  const overseesCircles = overseesArea(user?.roles, "quran");
  const allowedTypes = (Object.keys(typeLabels) as AttendanceType[]).filter(
    (t) => {
      if (t === "general") {
        return hasOversightRole(user?.roles);
      }
      const area = t === "quranic" ? "quran" : t;
      return overseesArea(user?.roles, area) || ownDomains.includes(area);
    },
  );
  const allowedTypeLabels = Object.fromEntries(
    allowedTypes.map((t) => [t, typeLabels[t]]),
  ) as Record<AttendanceType, string>;

  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [circles, setCircles] = useState<QuranCircleResource[]>([]);
  const [allStudents, setAllStudents] = useState<StudentResource[]>([]);

  const [termId, setTermId] = useState("");
  const [type, setType] = useState<AttendanceType>(
    presetType ?? allowedTypes[0] ?? "educational",
  );
  const [groupId, setGroupId] = useState(
    presetGroupId ? String(presetGroupId) : "",
  );
  const [circleId, setCircleId] = useState(
    presetCircleId ? String(presetCircleId) : "",
  );
  const [manualStudentIds, setManualStudentIds] = useState<number[]>([]);
  const isPreset = presetType !== undefined;
  // The reset-on-type-change effect below must not clear the preset
  // group/circle id it was just initialized with on first mount. Tracks the
  // last *type* the reset actually ran for (not a one-shot "have I run
  // before" flag) - a one-shot flag breaks under React Strict Mode, which
  // invokes every effect twice on mount in dev: the first invocation would
  // consume the flag, and the second (still the same mount, `type` hasn't
  // really changed) would then wipe the just-seeded preset id anyway.
  // Comparing against the previous value is idempotent no matter how many
  // times the effect re-fires for the same `type`.
  const lastResetType = useRef(type);

  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  // General attendance only: what was already saved for the chosen day
  // (student_id -> status/notes), so re-opening it shows that instead of
  // resetting everyone to "حاضر". Meetings are never re-recorded.
  const [savedRecords, setSavedRecords] = useState<Map<number, SavedEntry>>(
    new Map(),
  );

  // This week's meetings of the chosen group/circle (or sports activities,
  // or days for general), and the one being recorded.
  const [sessionsData, setSessionsData] = useState<AttendanceSessions | null>(
    null,
  );
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [selectedSessionKey, setSelectedSessionKey] = useState("");
  const sessions = useMemo(() => sessionsData?.sessions ?? [], [sessionsData]);
  const selectedSession =
    sessions.find((s) => sessionKey(s) === selectedSessionKey) ?? null;
  const [editSession, setEditSession] = useState<AttendanceSession | null>(
    null,
  );

  // student_id -> group name, used to bucket the sports/general picker below
  // so it reads as "students by group" instead of one long alphabetic list.
  const [studentGroupNames, setStudentGroupNames] = useState<
    Map<number, string>
  >(new Map());

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => {
      setTerms(r.items);
      const current = r.items.find((t) => t.is_current);
      if (current) {
        setTermId(String(current.id));
      }
    });
    if (canListGroups) {
      listGroups({ per_page: 100 }).then((r) =>
        setGroups(
          // Only groups whose attendance this user records (one recorder per
          // group; every group for the educational area's supervisor).
          r.items.filter((g) => canRecordGroupAttendance(g, user)),
        ),
      );
    }
    if (canListCircles) {
      listQuranCircles({ per_page: 100 }).then((r) =>
        setCircles(
          overseesCircles
            ? r.items
            : r.items.filter((c) => c.teacher_id === user?.id),
        ),
      );
    }
    listStudents({ per_page: 100 }).then((r) => setAllStudents(r.items));
  }, [open, canListGroups, canListCircles, overseesCircles, user]);

  useEffect(() => {
    if (!open || groups.length === 0) {
      return;
    }
    Promise.all(
      groups.map((g) =>
        getGroupStudents(g.id)
          .then((students) => students.map((s) => [s.id, g.name] as const))
          .catch(() => []),
      ),
    ).then((perGroup) => setStudentGroupNames(new Map(perGroup.flat())));
  }, [open, groups]);

  const groupedStudents = useMemo(() => {
    const buckets = new Map<string, StudentResource[]>();
    for (const student of allStudents) {
      const groupName = studentGroupNames.get(student.id) ?? "بدون مجموعة";
      const bucket = buckets.get(groupName);
      if (bucket) {
        bucket.push(student);
      } else {
        buckets.set(groupName, [student]);
      }
    }
    return [...buckets.entries()].sort(([a], [b]) =>
      a === "بدون مجموعة"
        ? 1
        : b === "بدون مجموعة"
          ? -1
          : a.localeCompare(b, "ar"),
    );
  }, [allStudents, studentGroupNames]);

  // Reset target selection + roster when switching type - only when `type`
  // actually differs from the last value this effect saw, so a preset
  // group/circle id survives mount (see lastResetType above).
  useEffect(() => {
    if (lastResetType.current === type) {
      return;
    }
    lastResetType.current = type;
    setGroupId("");
    setCircleId("");
    setManualStudentIds([]);
    setRoster([]);
    setSavedRecords(new Map());
  }, [type]);

  // The week's meetings for the current target, refetched on each open (the
  // dialog stays mounted on the dashboards) so a meeting recorded meanwhile
  // shows as done.
  useEffect(() => {
    if (!open) {
      return;
    }
    const filters =
      type === "educational"
        ? groupId
          ? { type, group_id: Number(groupId) }
          : null
        : type === "quranic"
          ? circleId
            ? { type, quran_circle_id: Number(circleId) }
            : null
          : { type };
    setSessionsData(null);
    setSelectedSessionKey("");
    if (!filters) {
      return;
    }
    let cancelled = false;
    setLoadingSessions(true);
    getAttendanceSessions(filters)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setSessionsData(data);
        const preset =
          presetSportsActivityId !== undefined
            ? data.sessions.find(
                (s) => s.sports_activity_id === presetSportsActivityId,
              )
            : undefined;
        // Default: the preset activity, else the latest meeting still to be
        // recorded (usually today's, or the one a teacher is catching up on).
        const fallback = [...data.sessions].reverse().find(sessionSelectable);
        const initial = preset && sessionSelectable(preset) ? preset : fallback;
        setSelectedSessionKey(initial ? sessionKey(initial) : "");
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.add({
            title: "تعذر تحميل اللقاءات",
            description: err instanceof Error ? err.message : undefined,
            type: "error",
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSessions(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, type, groupId, circleId, presetSportsActivityId]);

  // Group/circle roster, only while the dialog is open.
  useEffect(() => {
    if (!open) {
      return;
    }
    const isGroup = type === "educational" && groupId;
    const isCircle = type === "quranic" && circleId;
    if (!isGroup && !isCircle) {
      return;
    }
    let cancelled = false;
    setLoadingRoster(true);
    const studentsPromise = isGroup
      ? getGroupStudents(Number(groupId))
      : getQuranCircleStudents(Number(circleId), 100).then((r) => r.items);
    studentsPromise
      .then((students) => {
        if (!cancelled) {
          setRoster(
            students.map((s) => ({
              student_id: s.id,
              full_name: s.full_name,
              status: "present",
              notes: "",
            })),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRoster([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingRoster(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, type, groupId, circleId]);

  // Sports: start from the chosen activity's group roster (more students can
  // still be ticked below).
  useEffect(() => {
    if (type === "sports") {
      setManualStudentIds(selectedSession?.students?.map((s) => s.id) ?? []);
    }
  }, [type, selectedSession]);

  // General: what was already saved for the chosen day.
  const generalDate =
    type === "general" && selectedSession ? selectedSession.date : null;
  useEffect(() => {
    if (!open || !generalDate) {
      setSavedRecords(new Map());
      return;
    }
    let cancelled = false;
    fetchGeneralRecords(generalDate)
      .then((saved) => {
        if (!cancelled) {
          setSavedRecords(saved);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSavedRecords(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, generalDate]);

  // Names for the sports/general roster: the picker's list, plus the chosen
  // activity's group roster (which may include students outside that list).
  const studentNames = useMemo(() => {
    const names = new Map(allStudents.map((s) => [s.id, s.full_name]));
    for (const s of selectedSession?.students ?? []) {
      names.set(s.id, s.full_name);
    }
    return names;
  }, [allStudents, selectedSession]);

  useEffect(() => {
    if (type === "sports" || type === "general") {
      setRoster((prev) => {
        const byId = new Map(prev.map((r) => [r.student_id, r]));
        return manualStudentIds.map((id) => {
          const saved = savedRecords.get(id);
          const existing = byId.get(id);
          return {
            student_id: id,
            full_name: studentNames.get(id) ?? `#${id}`,
            status: existing?.status ?? saved?.status ?? "present",
            notes: existing?.notes ?? saved?.notes ?? "",
          };
        });
      });
    }
  }, [type, manualStudentIds, studentNames, savedRecords]);

  // Students the picker lists, plus any from the activity's roster missing
  // from it, so each can be unticked.
  const pickerGroups = useMemo(() => {
    const listed = new Set(allStudents.map((s) => s.id));
    const extra = (selectedSession?.students ?? []).filter(
      (s) => !listed.has(s.id),
    );
    if (extra.length === 0) {
      return groupedStudents;
    }
    return [
      [
        selectedSession?.group_name ?? "مجموعة النشاط",
        extra.map((s) => ({ id: s.id, full_name: s.full_name })),
      ] as const,
      ...groupedStudents,
    ];
  }, [allStudents, selectedSession, groupedStudents]);

  const hasEarlierRecords = roster.some((r) => savedRecords.has(r.student_id));

  function updateRosterRow(studentId: number, patch: Partial<RosterRow>) {
    setRoster((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, ...patch } : r)),
    );
  }

  function handleSubmit() {
    if (!termId) {
      toast.add({ title: "اختر الفصل الدراسي", type: "error" });
      return;
    }
    if (type === "educational" && !groupId) {
      toast.add({ title: "اختر المجموعة", type: "error" });
      return;
    }
    if (type === "quranic" && !circleId) {
      toast.add({ title: "اختر الحلقة", type: "error" });
      return;
    }
    if (!selectedSession || !sessionSelectable(selectedSession)) {
      toast.add({ title: "اختر اللقاء", type: "error" });
      return;
    }
    if (roster.length === 0) {
      toast.add({ title: "لا يوجد طلاب لتسجيل حضورهم", type: "error" });
      return;
    }

    startTransition(async () => {
      const result = await recordAttendance({
        academic_term_id: Number(termId),
        date: selectedSession.date,
        type,
        group_id: type === "educational" ? Number(groupId) : null,
        quran_circle_id: type === "quranic" ? Number(circleId) : null,
        sports_activity_id:
          type === "sports"
            ? (selectedSession.sports_activity_id ?? null)
            : null,
        attendances: roster.map((r) => ({
          student_id: r.student_id,
          status: r.status,
          notes: r.notes || undefined,
        })),
      });

      if (!result.success) {
        toast.add({
          title: "تعذر تسجيل الحضور",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: "تم تسجيل الحضور",
        description: result.message,
        type: "success",
      });
      onOpenChange(false);
      onSuccess();
    });
  }

  const editTargetName =
    editSession?.title ??
    (type === "educational"
      ? groups.find((g) => String(g.id) === groupId)?.name
      : type === "quranic"
        ? circles.find((c) => String(c.id) === circleId)?.name
        : undefined) ??
    presetLabel ??
    typeLabels[type];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>تسجيل حضور</DialogTitle>
            <DialogDescription>
              {isPreset
                ? "اختر اللقاء، ثم سجّل حالة كل طالب في القائمة."
                : "اختر النوع واللقاء، ثم سجّل حالة كل طالب في القائمة."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Field>
              <FieldLabel>الفصل الدراسي</FieldLabel>
              <Select
                items={Object.fromEntries(
                  terms.map((t) => [
                    String(t.id),
                    t.name + (t.is_current ? " (الحالي)" : ""),
                  ]),
                )}
                value={termId}
                onValueChange={(v) => setTermId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="اختر الفصل" />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                      {t.is_current ? " (الحالي)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {isPreset ? (
              <Field>
                <FieldLabel>
                  {type === "educational"
                    ? "المجموعة"
                    : type === "quranic"
                      ? "الحلقة القرآنية"
                      : "النوع"}
                </FieldLabel>
                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm font-semibold text-foreground">
                  {presetLabel ?? typeLabels[type]}
                </p>
              </Field>
            ) : (
              <Field>
                <FieldLabel>النوع</FieldLabel>
                <Select
                  items={allowedTypeLabels}
                  value={type}
                  onValueChange={(v) => setType(v as AttendanceType)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(allowedTypeLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {isPreset &&
            (type === "educational" || type === "quranic") ? null : type ===
              "educational" ? (
              <Field>
                <FieldLabel>المجموعة</FieldLabel>
                <Select
                  items={Object.fromEntries(
                    groups.map((g) => [String(g.id), g.name]),
                  )}
                  value={groupId}
                  onValueChange={(v) => setGroupId(v ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="اختر المجموعة" />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : type === "quranic" ? (
              <Field>
                <FieldLabel>الحلقة القرآنية</FieldLabel>
                <Select
                  items={Object.fromEntries(
                    circles.map((c) => [String(c.id), c.name]),
                  )}
                  value={circleId}
                  onValueChange={(v) => setCircleId(v ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="اختر الحلقة" />
                  </SelectTrigger>
                  <SelectContent>
                    {circles.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

            <Field>
              <FieldLabel>
                {type === "sports"
                  ? "النشاط الرياضي"
                  : type === "general"
                    ? "اليوم"
                    : "اللقاء"}
              </FieldLabel>
              {(type === "educational" && !groupId) ||
              (type === "quranic" && !circleId) ? (
                <p className="text-sm text-muted-foreground">
                  اختر {type === "educational" ? "المجموعة" : "الحلقة"} أولاً.
                </p>
              ) : loadingSessions ? (
                <p className="text-sm text-muted-foreground">
                  جاري تحميل لقاءات هذا الأسبوع...
                </p>
              ) : sessions.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                  {type === "sports"
                    ? "لا توجد أنشطة رياضية هذا الأسبوع."
                    : "لا توجد لقاءات هذا الأسبوع."}
                </p>
              ) : (
                <div className="space-y-2">
                  {sessionsData && !sessionsData.schedule_known ? (
                    <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                      لم يُحدد جدول اللقاءات الأسبوعي بعد، لذا يُسجّل حضور اليوم
                      فقط. اطلب من المشرف تحديد أيام اللقاء.
                    </p>
                  ) : null}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {sessions.map((s) => {
                      const key = sessionKey(s);
                      const selectable = sessionSelectable(s);
                      const editable = sessionEditable(s, type);
                      const selected = key === selectedSessionKey;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={!selectable && !editable}
                          onClick={() =>
                            editable
                              ? setEditSession(s)
                              : setSelectedSessionKey(key)
                          }
                          className={cn(
                            "flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-start text-sm transition-colors",
                            selected
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border hover:bg-muted/50",
                            !selectable &&
                              !editable &&
                              "cursor-not-allowed opacity-60 hover:bg-transparent",
                          )}
                        >
                          {s.title ? (
                            <span className="font-semibold">{s.title}</span>
                          ) : null}
                          <span
                            className={s.title ? "text-xs" : "font-semibold"}
                          >
                            {sessionLabel(s)}
                            {s.group_name ? ` · ${s.group_name}` : ""}
                          </span>
                          {s.recorded ? (
                            <span className="text-xs text-emerald-600 dark:text-emerald-400">
                              {editable
                                ? "تم التسجيل · اضغط للتعديل"
                                : "تم التسجيل"}
                            </span>
                          ) : !s.started ? (
                            <span className="text-xs text-muted-foreground">
                              لم يحن موعده بعد
                            </span>
                          ) : type !== "general" &&
                            s.date !== sessionsData?.today ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400">
                              لم يُسجّل بعد
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  {sessions.some((s) => s.recorded) ? (
                    <p className="text-xs text-muted-foreground">
                      لتعديل حالة طالب في لقاء مسجّل (كتأخر بعد التسجيل)، اضغط
                      على اللقاء وغيّر حالته فقط، دون إعادة تسجيل الجميع.
                    </p>
                  ) : null}
                </div>
              )}
            </Field>

            {type === "sports" || type === "general" ? (
              <Field>
                <FieldLabel>الطلاب (مرتّبون حسب المجموعة)</FieldLabel>
                <div className="max-h-56 space-y-3 overflow-y-auto rounded-lg border border-border p-3">
                  {pickerGroups.map(([groupName, students]) => (
                    <div key={groupName}>
                      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                        {groupName}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {students.map((s) => (
                          <label
                            key={s.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={manualStudentIds.includes(s.id)}
                              onCheckedChange={(checked) => {
                                setManualStudentIds((prev) =>
                                  checked
                                    ? [...prev, s.id]
                                    : prev.filter((id) => id !== s.id),
                                );
                              }}
                            />
                            {s.full_name}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Field>
            ) : null}

            <div>
              <p className="mb-2 text-sm font-semibold text-foreground">
                قائمة الحضور
              </p>
              {loadingRoster ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  جاري تحميل الطلاب...
                </p>
              ) : roster.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-8 text-sm text-muted-foreground">
                  <Users className="size-6" />
                  لا يوجد طلاب بعد - اختر المجموعة/الحلقة أو الطلاب أعلاه.
                </div>
              ) : (
                <div className="space-y-2 rounded-lg border border-border p-3">
                  {hasEarlierRecords ? (
                    <p className="rounded-md bg-primary/10 px-3 py-2 text-xs text-primary">
                      تم تسجيل حضور هذا اليوم مسبقاً، والحالات أدناه هي ما سُجّل.
                      عدّل ما تغيّر فقط ثم اضغط تحديث الحضور.
                    </p>
                  ) : null}
                  {roster.map((row) => (
                    <div
                      key={row.student_id}
                      className="flex items-center gap-2"
                    >
                      <p className="flex-1 truncate text-sm">{row.full_name}</p>
                      <Select
                        items={statusLabels}
                        value={row.status}
                        onValueChange={(v) =>
                          updateRosterRow(row.student_id, {
                            status: v as AttendanceStatus,
                          })
                        }
                      >
                        <SelectTrigger className="w-28" size="sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(statusLabels).map(
                            ([value, label]) => (
                              <SelectItem key={value} value={value}>
                                {label}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      <Input
                        placeholder="ملاحظات"
                        value={row.notes}
                        onChange={(e) =>
                          updateRosterRow(row.student_id, {
                            notes: e.target.value,
                          })
                        }
                        className="w-32"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              disabled={
                isPending ||
                !selectedSession ||
                !sessionSelectable(selectedSession)
              }
              onClick={handleSubmit}
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جاري الحفظ...
                </>
              ) : hasEarlierRecords ? (
                "تحديث الحضور"
              ) : (
                "تسجيل الحضور"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <MeetingRosterDialog
        meeting={
          editSession
            ? {
                date: editSession.date,
                type,
                group_id: type === "educational" ? Number(groupId) : null,
                quran_circle_id: type === "quranic" ? Number(circleId) : null,
                sports_activity_id: editSession.sports_activity_id ?? null,
              }
            : null
        }
        title={`${editTargetName} - ${editSession ? sessionLabel(editSession) : ""}`}
        description={typeLabels[type]}
        onOpenChange={(o) => !o && setEditSession(null)}
      />
    </>
  );
}
