"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { formatMeetingDay } from "@/lib/schedule";
import {
  listAttendance,
  listAttendanceMeetings,
  type AttendanceMeeting,
  type AttendanceResource,
  type AttendanceType,
} from "@/lib/api/resources/attendance";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import {
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { useUser } from "@/components/user-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { statusLabels, typeLabels } from "./attendance-tab";

const PER_PAGE = 15;
const COLUMN_COUNT = 8;

function meetingTarget(meeting: AttendanceMeeting): string {
  return (
    meeting.group_name ??
    meeting.quran_circle_name ??
    meeting.sports_activity_name ??
    "-"
  );
}

/**
 * أرشيف الحضور: one row per recorded meeting (GET /attendance/meetings),
 * newest first. Who sees which meetings is decided by the BE, the same way
 * as the per-student records list: a teacher/guide/coach their own
 * circles/groups/activities, a supervisor their area, managers everything.
 * Clicking a meeting opens its roster.
 */
export function AttendanceArchiveTab() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // Both lists are BE-scoped too, so a teacher only gets their own circles.
  const canPickGroups = permissions.includes("groups.view");
  const canPickCircles = permissions.includes("quran_circles.view");

  const [meetings, setMeetings] = useState<AttendanceMeeting[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [circles, setCircles] = useState<QuranCircleResource[]>([]);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  // "all", "g:<id>" or "c:<id>".
  const [targetFilter, setTargetFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [openMeeting, setOpenMeeting] = useState<AttendanceMeeting | null>(
    null,
  );

  useEffect(() => {
    if (canPickGroups) {
      listGroups({ per_page: 100 })
        .then((r) => setGroups(r.items))
        .catch(() => setGroups([]));
    }
    if (canPickCircles) {
      listQuranCircles({ per_page: 100 })
        .then((r) => setCircles(r.items))
        .catch(() => setCircles([]));
    }
  }, [canPickGroups, canPickCircles]);

  const rangeInvalid = startDate !== "" && endDate !== "" && endDate < startDate;

  function fetchMeetings() {
    if (rangeInvalid) {
      return;
    }
    setLoading(true);
    setError(null);
    const [targetKind, targetId] = targetFilter.split(":");
    listAttendanceMeetings({
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      type: typeFilter !== "all" ? (typeFilter as AttendanceType) : undefined,
      group_id: targetKind === "g" ? Number(targetId) : undefined,
      quran_circle_id: targetKind === "c" ? Number(targetId) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setMeetings(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل أرشيف الحضور.",
        );
      })
      .finally(() => setLoading(false));
  }

  useEffect(fetchMeetings, [startDate, endDate, typeFilter, targetFilter, page]);

  const targetItems: Record<string, string> = {
    all: "كل المجموعات والحلقات",
    ...Object.fromEntries(groups.map((g) => [`g:${g.id}`, g.name])),
    ...Object.fromEntries(circles.map((c) => [`c:${c.id}`, c.name])),
  };
  const hasFilters =
    startDate !== "" || endDate !== "" || typeFilter !== "all" || targetFilter !== "all";

  function resetFilters() {
    setStartDate("");
    setEndDate("");
    setTypeFilter("all");
    setTargetFilter("all");
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-xs text-muted-foreground">
          من تاريخ
          <Input
            type="date"
            className="w-40"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          إلى تاريخ
          <Input
            type="date"
            className="w-40"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <Select
          items={{ all: "كل الأنواع", ...typeLabels }}
          value={typeFilter}
          onValueChange={(v) => {
            setTypeFilter(v as string);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="كل الأنواع" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الأنواع</SelectItem>
            {Object.entries(typeLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {groups.length + circles.length > 0 ? (
          <Select
            items={targetItems}
            value={targetFilter}
            onValueChange={(v) => {
              setTargetFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="كل المجموعات والحلقات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المجموعات والحلقات</SelectItem>
              {groups.map((g) => (
                <SelectItem key={`g:${g.id}`} value={`g:${g.id}`}>
                  {g.name}
                </SelectItem>
              ))}
              {circles.map((c) => (
                <SelectItem key={`c:${c.id}`} value={`c:${c.id}`}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <X className="size-4" />
            مسح الفلاتر
          </Button>
        ) : null}
      </div>
      {rangeInvalid ? (
        <p className="text-sm text-destructive">
          تاريخ النهاية يجب أن يكون بعد تاريخ البداية.
        </p>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>يوم اللقاء</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>المجموعة/الحلقة/النشاط</TableHead>
              <TableHead>حاضر</TableHead>
              <TableHead>غائب</TableHead>
              <TableHead>متأخر</TableHead>
              <TableHead>معذور</TableHead>
              <TableHead>نسبة الحضور</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchMeetings}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : meetings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Archive className="size-6" />
                    لا يوجد لقاءات مسجّلة مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              meetings.map((meeting) => (
                <TableRow
                  key={`${meeting.date}-${meeting.type}-${meeting.group_id}-${meeting.quran_circle_id}-${meeting.sports_activity_id}`}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setOpenMeeting(meeting)}
                >
                  <TableCell className="font-semibold text-foreground">
                    {formatMeetingDay(meeting.date)}
                  </TableCell>
                  <TableCell>{typeLabels[meeting.type] ?? meeting.type}</TableCell>
                  <TableCell>{meetingTarget(meeting)}</TableCell>
                  <TableCell>{meeting.present_count}</TableCell>
                  <TableCell>{meeting.absent_count}</TableCell>
                  <TableCell>{meeting.late_count}</TableCell>
                  <TableCell>{meeting.excused_count}</TableCell>
                  <TableCell>
                    <Badge
                      variant={meeting.attendance_rate >= 80 ? "default" : "outline"}
                    >
                      {Math.round(meeting.attendance_rate)}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} لقاء - صفحة {meta.currentPage} من {meta.lastPage}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage >= meta.lastPage}
              onClick={() => setPage((p) => p + 1)}
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <MeetingRosterDialog
        meeting={openMeeting}
        onOpenChange={(open) => !open && setOpenMeeting(null)}
      />
    </div>
  );
}

/** One meeting's roster: its rows of GET /attendance, same scope as the archive. */
function MeetingRosterDialog({
  meeting,
  onOpenChange,
}: {
  meeting: AttendanceMeeting | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [records, setRecords] = useState<AttendanceResource[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!meeting) {
      return;
    }
    setRecords(null);
    setError(null);
    // A meeting is (date, type, group/circle/activity). General attendance
    // has none of the three, so date + type alone pick it out.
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

  return (
    <Dialog open={meeting !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {meeting ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {meetingTarget(meeting)} - {formatMeetingDay(meeting.date)}
              </DialogTitle>
              <DialogDescription>
                {typeLabels[meeting.type] ?? meeting.type}
                {meeting.recorded_by_name
                  ? ` · سجّله ${meeting.recorded_by_name}`
                  : ""}
                {` · ${meeting.total_count} طالب`}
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
                          <Badge
                            variant={
                              record.status === "present" ? "default" : "outline"
                            }
                          >
                            {statusLabels[record.status] ?? record.status}
                          </Badge>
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
