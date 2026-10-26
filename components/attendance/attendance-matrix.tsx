"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2, StickyNote } from "lucide-react";
import {
  getAttendanceMatrix,
  type AttendanceMatrix,
} from "@/lib/api/resources/attendance";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMeetingDay } from "@/lib/schedule";

const dayStatusLabels: Record<string, string> = {
  present: "حاضر",
  absent: "غائب",
  late: "متأخر",
  excused: "بعذر",
  unrecorded: "غير مسجل",
};

const legend = [
  { status: "present", label: "حاضر", color: "#22c55e" },
  { status: "absent", label: "غائب", color: "#ef4444" },
  { status: "late", label: "متأخر", color: "#f59e0b" },
  { status: "excused", label: "بعذر", color: "#3b82f6" },
  { status: "unrecorded", label: "غير مسجل", color: "#e5e7eb" },
];

function formatDayLabel(date: string): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

export function AttendanceMatrixView({
  title,
  subtitle,
  groupId,
  quranCircleId,
  academicTermId,
  onBack,
}: {
  title: string;
  subtitle?: string;
  groupId?: number;
  quranCircleId?: number;
  academicTermId?: number;
  onBack: () => void;
}) {
  const router = useRouter();
  const { user } = useUser();
  // /students/[id] is guarded on students.view + users.view together (see
  // lib/route-permissions.ts).
  const canOpenStudentProfile =
    (user?.permissions ?? []).includes("students.view") &&
    (user?.permissions ?? []).includes("users.view");

  const [matrix, setMatrix] = useState<AttendanceMatrix | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteDialog, setNoteDialog] = useState<{
    studentName: string;
    date: string;
    status: string;
    notes: string;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getAttendanceMatrix({
      group_id: groupId,
      quran_circle_id: quranCircleId,
      academic_term_id: academicTermId,
    })
      .then(setMatrix)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل مصفوفة الحضور.",
        );
      })
      .finally(() => setLoading(false));
  }, [groupId, quranCircleId, academicTermId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={onBack}
            aria-label="عودة"
          >
            <ArrowRight className="size-4" />
          </Button>
          <div>
            <h3 className="text-lg font-bold text-foreground">{title}</h3>
            {subtitle ? (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {matrix ? (
          <Badge variant="outline">{matrix.total_days} يوم دراسي</Badge>
        ) : null}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          جاري تحميل مصفوفة الحضور...
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
          <AlertCircle className="size-6 text-destructive" />
          {error}
        </div>
      ) : !matrix ||
        matrix.students.length === 0 ||
        matrix.dates.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          لا يوجد أيام حضور مسجلة بعد لهذا الفصل.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="sticky right-0 z-10 min-w-40 bg-card px-3 py-2 text-right font-semibold text-foreground">
                    الطالب
                  </th>
                  {matrix.dates.map((date) => (
                    <th
                      key={date}
                      title={formatMeetingDay(date)}
                      className="min-w-6 px-0.5 py-2 text-center text-[10px] font-normal text-muted-foreground"
                    >
                      {formatDayLabel(date)}
                    </th>
                  ))}
                  <th className="min-w-24 px-3 py-2 text-center font-semibold text-foreground">
                    نسبة الحضور
                  </th>
                </tr>
              </thead>
              <tbody>
                {matrix.students.map((student) => (
                  <tr
                    key={student.student_id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="sticky right-0 z-10 bg-card px-3 py-2 font-medium text-foreground">
                      {canOpenStudentProfile ? (
                        <button
                          type="button"
                          className="hover:text-primary hover:underline"
                          onClick={() =>
                            router.push(`/students/${student.student_id}`)
                          }
                        >
                          {student.student_name}
                        </button>
                      ) : (
                        student.student_name
                      )}
                    </td>
                    {student.days.map((day) => (
                      <td key={day.date} className="p-0.5 text-center">
                        {day.notes ? (
                          <button
                            type="button"
                            title={`${day.date} - ${dayStatusLabels[day.status] ?? day.status} (اضغط لعرض الملاحظة)`}
                            onClick={() =>
                              setNoteDialog({
                                studentName: student.student_name,
                                date: day.date,
                                status: day.status,
                                notes: day.notes!,
                              })
                            }
                            className="relative mx-auto block size-4 rounded-sm"
                            style={{ backgroundColor: day.color_code }}
                          >
                            <span className="absolute -left-1 -top-1 flex size-2.5 items-center justify-center rounded-full border border-card bg-foreground text-card">
                              <StickyNote
                                className="size-1.5"
                                strokeWidth={3}
                              />
                            </span>
                          </button>
                        ) : (
                          <span
                            title={`${day.date} - ${dayStatusLabels[day.status] ?? day.status}`}
                            className="mx-auto block size-4 rounded-sm"
                            style={{ backgroundColor: day.color_code }}
                          />
                        )}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-center">
                      <Badge
                        variant={
                          student.attendance_rate >= 75 ? "default" : "outline"
                        }
                      >
                        {student.attendance_rate}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {legend.map((item) => (
              <div key={item.status} className="flex items-center gap-1.5">
                <span
                  className="size-3 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </div>
            ))}
            <div className="flex items-center gap-1.5">
              <span className="relative size-3 rounded-sm bg-muted">
                <span className="absolute -left-1 -top-1 flex size-2.5 items-center justify-center rounded-full border border-card bg-foreground text-card">
                  <StickyNote className="size-1.5" strokeWidth={3} />
                </span>
              </span>
              يوجد ملاحظة (اضغط للعرض)
            </div>
          </div>
        </>
      )}

      <Dialog
        open={noteDialog !== null}
        onOpenChange={(open) => !open && setNoteDialog(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>ملاحظة الحضور</DialogTitle>
            <DialogDescription>
              {noteDialog?.studentName} - {noteDialog?.date}{" "}
              {noteDialog
                ? `- ${dayStatusLabels[noteDialog.status] ?? noteDialog.status}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-foreground">{noteDialog?.notes}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
