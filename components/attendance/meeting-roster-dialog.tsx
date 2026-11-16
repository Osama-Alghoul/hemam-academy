"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  listAttendance,
  updateAttendance,
  type AttendanceResource,
  type AttendanceStatus,
  type AttendanceType,
} from "@/lib/api/resources/attendance";
import { overseesArea } from "@/lib/roles";
import { useUser } from "@/components/user-context";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { statusLabels } from "./attendance-tab";

/** A recorded meeting: (date, type, group/circle/activity). General
 * attendance has none of the three, so date + type alone pick it out. */
export interface RosterMeeting {
  date: string;
  type: AttendanceType;
  group_id?: number | null;
  quran_circle_id?: number | null;
  sports_activity_id?: number | null;
}

const statuses: AttendanceStatus[] = ["present", "absent", "late", "excused"];

/**
 * One meeting's roster (GET /attendance, same scope as the archive). A
 * viewer who may edit the meeting changes a student's status in place
 * (PUT /attendance/{id}), e.g. a student who arrived late after the
 * meeting was recorded, without re-recording everyone. The BE still checks
 * ownership (AccessScope::ownsAttendance) and answers 403 otherwise.
 */
export function MeetingRosterDialog({
  meeting,
  title,
  description,
  onOpenChange,
  onChanged,
}: {
  meeting: RosterMeeting | null;
  title: string;
  description?: string;
  onOpenChange: (open: boolean) => void;
  /** Called once on close when at least one status was changed. */
  onChanged?: () => void;
}) {
  const { user } = useUser();
  const canRecord = user?.permissions.includes("attendance.record") ?? false;
  const overseesGroups = overseesArea(user?.roles, "educational");
  // A group with several guides has one attendance recorder; the others
  // only view its records (same rule as the records table).
  function canEdit(record: AttendanceResource): boolean {
    if (!canRecord) {
      return false;
    }
    const recorderId = record.group?.attendance_recorder_id ?? null;
    return (
      overseesGroups ||
      record.type !== "educational" ||
      recorderId === null ||
      recorderId === user?.id
    );
  }

  const [records, setRecords] = useState<AttendanceResource[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const changedRef = useRef(false);

  useEffect(() => {
    if (!meeting) {
      return;
    }
    changedRef.current = false;
    setRecords(null);
    setError(null);
    listAttendance({
      date: meeting.date,
      type: meeting.type,
      group_id: meeting.group_id ?? undefined,
      quran_circle_id: meeting.quran_circle_id ?? undefined,
      sports_activity_id: meeting.sports_activity_id ?? undefined,
      per_page: 200,
    })
      .then((r) => setRecords(r.items))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "تعذر تحميل كشف اللقاء."),
      );
  }, [meeting]);

  function handleOpenChange(open: boolean) {
    if (!open && changedRef.current) {
      changedRef.current = false;
      onChanged?.();
    }
    onOpenChange(open);
  }

  async function changeStatus(
    record: AttendanceResource,
    status: AttendanceStatus,
  ) {
    if (status === record.status) {
      return;
    }
    setSavingId(record.id);
    const result = await updateAttendance(record.id, { status });
    setSavingId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر تعديل الحالة",
        description: result.message,
        type: "error",
      });
      return;
    }
    changedRef.current = true;
    setRecords(
      (prev) =>
        prev?.map((r) => (r.id === record.id ? { ...r, status } : r)) ?? prev,
    );
    toast.add({
      title: `${record.student?.full_name ?? "الطالب"}: ${statusLabels[status]}`,
      type: "success",
    });
  }

  const editable = records?.some(canEdit) ?? false;

  return (
    <Dialog open={meeting !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {meeting ? (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>
                {description}
                {editable
                  ? `${description ? " · " : ""}غيّر حالة أي طالب مباشرة، دون إعادة تسجيل اللقاء.`
                  : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-96 overflow-y-auto">
              {error ? (
                <p className="flex items-center gap-2 py-6 text-sm text-destructive">
                  <AlertCircle className="size-4" />
                  {error}
                </p>
              ) : records === null ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-9 w-full rounded-lg" />
                  ))}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>الطالب</TableHead>
                      <TableHead>الحالة</TableHead>
                      <TableHead>ملاحظات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-semibold text-foreground">
                          {record.student?.full_name ?? `#${record.student_id}`}
                        </TableCell>
                        <TableCell>
                          {canEdit(record) ? (
                            <div className="flex items-center gap-1.5">
                              <Select
                                items={statusLabels}
                                value={record.status}
                                disabled={savingId !== null}
                                onValueChange={(value) =>
                                  changeStatus(
                                    record,
                                    value as AttendanceStatus,
                                  )
                                }
                              >
                                <SelectTrigger
                                  size="sm"
                                  className="w-24"
                                  aria-label={`حالة ${record.student?.full_name ?? ""}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {statuses.map((s) => (
                                    <SelectItem key={s} value={s}>
                                      {statusLabels[s]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {savingId === record.id ? (
                                <Loader2 className="size-4 animate-spin text-muted-foreground" />
                              ) : null}
                            </div>
                          ) : (
                            <Badge
                              variant={
                                record.status === "present"
                                  ? "default"
                                  : "outline"
                              }
                            >
                              {statusLabels[record.status] ?? record.status}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal text-muted-foreground">
                          {record.notes ?? "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
