import type { ReportAttendanceSummary } from "@/lib/api/resources/reports";
import type { XlsSheet } from "@/lib/export-xls";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ReportStatCard } from "./report-stat-card";

export function attendanceSummarySheet(
  summary: ReportAttendanceSummary,
  name = "ملخص الحضور",
): XlsSheet {
  return {
    name,
    rows: [
      ["المؤشر", "القيمة"],
      ["إجمالي السجلات", summary.total_records],
      ["حاضر", summary.present_count],
      ["غائب", summary.absent_count],
      ["متأخر", summary.late_count],
      ["معذور", summary.excused_count],
      ["نسبة الحضور (%)", summary.attendance_rate],
    ],
  };
}

export function absentStudentsSheet(
  summary: ReportAttendanceSummary,
  name = "الطلاب الغائبون",
): XlsSheet | null {
  if (summary.absent_students.length === 0) {
    return null;
  }
  return {
    name,
    rows: [
      ["الطالب", "المجموعة / الحلقة", "ملاحظات"],
      ...summary.absent_students.map((s) => [
        s.student_name ?? `#${s.student_id}`,
        s.group_name ?? s.circle_name ?? "—",
        s.notes ?? "—",
      ]),
    ],
  };
}

export function excusedStudentsSheet(
  summary: ReportAttendanceSummary,
  name = "الطلاب المعذورون",
): XlsSheet | null {
  if (!summary.excused_students || summary.excused_students.length === 0) {
    return null;
  }
  return {
    name,
    rows: [
      ["الطالب", "المجموعة", "ملاحظات"],
      ...summary.excused_students.map((s) => [
        s.student_name ?? `#${s.student_id}`,
        s.group_name ?? "—",
        s.notes ?? "—",
      ]),
    ],
  };
}

export function AttendanceSummaryPanel({
  summary,
}: {
  summary: ReportAttendanceSummary;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <ReportStatCard label="إجمالي السجلات" value={String(summary.total_records)} />
        <ReportStatCard label="حاضر" value={String(summary.present_count)} />
        <ReportStatCard label="غائب" value={String(summary.absent_count)} />
        <ReportStatCard label="متأخر" value={String(summary.late_count)} />
        <ReportStatCard label="معذور" value={String(summary.excused_count)} />
        <ReportStatCard label="نسبة الحضور" value={`${summary.attendance_rate}%`} />
      </div>

      {summary.absent_students.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
            الطلاب الغائبون
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الطالب</TableHead>
                <TableHead>المجموعة / الحلقة</TableHead>
                <TableHead>ملاحظات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.absent_students.map((s, i) => (
                <TableRow key={`${s.student_id}-${i}`}>
                  <TableCell className="font-medium text-foreground">
                    {s.student_name ?? `#${s.student_id}`}
                  </TableCell>
                  <TableCell>{s.group_name ?? s.circle_name ?? "—"}</TableCell>
                  <TableCell>{s.notes ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {summary.excused_students && summary.excused_students.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <p className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">
            الطلاب المعذورون
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الطالب</TableHead>
                <TableHead>المجموعة</TableHead>
                <TableHead>ملاحظات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.excused_students.map((s, i) => (
                <TableRow key={`${s.student_id}-${i}`}>
                  <TableCell className="font-medium text-foreground">
                    {s.student_name ?? `#${s.student_id}`}
                  </TableCell>
                  <TableCell>{s.group_name ?? "—"}</TableCell>
                  <TableCell>{s.notes ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
