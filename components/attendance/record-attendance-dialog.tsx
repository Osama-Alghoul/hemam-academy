"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { academyTodayIso } from "@/lib/academy-date";
import { Loader2, Users } from "lucide-react";
import { useUser } from "@/components/user-context";
import {
  listAttendance,
  recordAttendance,
  type AttendanceFilters,
  type AttendanceStatus,
  type AttendanceType,
} from "@/lib/api/resources/attendance";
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
   * Quick-actions dashboard usage: locks type/group/circle to a specific
   * today's target (the caller's own group/circle) instead of showing the
   * generic pickers, and skips straight to the roster. Only meaningful
   * together with presetGroupId (educational) or presetCircleId (quranic) -
   * sports/general still need manual student selection either way, since
   * there is no BE-side roster tied to a SportsActivity.
   */
  presetType?: AttendanceType;
  presetGroupId?: number;
  presetCircleId?: number;
  /** Static label shown instead of the group/circle Select when presetType is set, e.g. the group/circle name. */
  presetLabel?: string;
}

// Attendance can only be recorded for today (the BE checks the same day).
const todayIso = academyTodayIso;

interface SavedEntry {
  status: AttendanceStatus;
  notes: string;
}

// One request for every record of today matching the target (a roster is
// capped at 100 students, so 200 covers it in a single page).
async function fetchTodayRecords(
  filters: Pick<AttendanceFilters, "type" | "group_id" | "quran_circle_id">,
): Promise<Map<number, SavedEntry>> {
  const result = await listAttendance({
    ...filters,
    date: todayIso(),
    per_page: 200,
  });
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
  // What was already recorded today for the current target (student_id ->
  // status/notes), so re-opening the dialog after a late arrival shows the
  // earlier submission instead of resetting everyone to "حاضر". The BE
  // upserts by student + date + type, so re-submitting just updates it.
  const [todayRecords, setTodayRecords] = useState<Map<number, SavedEntry>>(
    new Map(),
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
    setTodayRecords(new Map());
  }, [type]);

  // Group/circle roster: one roster fetch + one today's-records fetch, in
  // parallel, only while the dialog is open (it stays mounted on the
  // dashboards), re-run on each open so a previous submit is reflected.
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
    Promise.all([
      studentsPromise,
      fetchTodayRecords(
        isGroup
          ? { type, group_id: Number(groupId) }
          : { type, quran_circle_id: Number(circleId) },
        // Without earlier records the roster still works (all "حاضر").
      ).catch(() => new Map<number, SavedEntry>()),
    ])
      .then(([students, saved]) => {
        if (cancelled) {
          return;
        }
        setTodayRecords(saved);
        setRoster(
          students.map((s) => ({
            student_id: s.id,
            full_name: s.full_name,
            status: saved.get(s.id)?.status ?? "present",
            notes: saved.get(s.id)?.notes ?? "",
          })),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setTodayRecords(new Map());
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

  // Sports/general: no roster to load, so fetch today's records once per
  // open/type (not per checkbox) and prefill each student as they're ticked.
  useEffect(() => {
    if (!open || (type !== "sports" && type !== "general")) {
      return;
    }
    let cancelled = false;
    fetchTodayRecords({ type })
      .then((saved) => {
        if (!cancelled) {
          setTodayRecords(saved);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTodayRecords(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, type]);

  useEffect(() => {
    if (type === "sports" || type === "general") {
      setRoster((prev) => {
        const byId = new Map(prev.map((r) => [r.student_id, r]));
        return manualStudentIds.map(
          (id) =>
            byId.get(id) ?? {
              student_id: id,
              full_name:
                allStudents.find((s) => s.id === id)?.full_name ?? `#${id}`,
              status: todayRecords.get(id)?.status ?? "present",
              notes: todayRecords.get(id)?.notes ?? "",
            },
        );
      });
    }
  }, [type, manualStudentIds, allStudents, todayRecords]);

  const hasEarlierRecords = roster.some((r) => todayRecords.has(r.student_id));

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
    if (roster.length === 0) {
      toast.add({ title: "لا يوجد طلاب لتسجيل حضورهم", type: "error" });
      return;
    }

    startTransition(async () => {
      const result = await recordAttendance({
        academic_term_id: Number(termId),
        date: todayIso(),
        type,
        group_id: type === "educational" ? Number(groupId) : null,
        quran_circle_id: type === "quranic" ? Number(circleId) : null,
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>تسجيل حضور</DialogTitle>
          <DialogDescription>
            {isPreset
              ? "سجّل حالة كل طالب في القائمة أدناه."
              : "اختر الفصل والنوع والتاريخ، ثم سجّل حالة كل طالب في القائمة."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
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
            <Field>
              <FieldLabel>التاريخ (اليوم فقط)</FieldLabel>
              <Input
                type="date"
                value={todayIso()}
                disabled
                readOnly
              />
            </Field>
          </div>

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
          ) : (
            <Field>
              <FieldLabel>الطلاب (مرتّبون حسب المجموعة)</FieldLabel>
              <div className="max-h-56 space-y-3 overflow-y-auto rounded-lg border border-border p-3">
                {groupedStudents.map(([groupName, students]) => (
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
          )}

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
                    تم تسجيل حضور اليوم مسبقاً، والحالات أدناه هي ما سُجّل.
                    عدّل ما تغيّر فقط ثم اضغط تحديث الحضور.
                  </p>
                ) : null}
                {roster.map((row) => (
                  <div key={row.student_id} className="flex items-center gap-2">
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
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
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
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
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
  );
}
