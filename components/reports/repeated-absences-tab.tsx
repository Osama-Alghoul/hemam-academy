"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle, Phone, UserX } from "lucide-react";
import {
  getRepeatedAbsencesReport,
  type AbsenceAttendanceType,
  type RepeatedAbsenceStudent,
  type RepeatedAbsencesReport,
} from "@/lib/api/resources/reports";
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
import type { XlsSheet } from "@/lib/export-xls";
import { whatsappLink } from "@/lib/phone";
import { ExportReportButton } from "./export-report-button";

const typeLabels: Record<"all" | AbsenceAttendanceType, string> = {
  all: "كل أنواع الحضور",
  educational: "تربوي",
  quran: "قرآني",
  sports: "رياضي",
};

const minAbsenceLabels: Record<string, string> = {
  "2": "مرتان فأكثر",
  "3": "3 مرات فأكثر",
  "4": "4 مرات فأكثر",
  "5": "5 مرات فأكثر",
};

/** The best number to reach the family on: the guardian's, else a parent's. */
function contactPhone(s: RepeatedAbsenceStudent): string | null {
  return s.parent_phone || s.father_phone || s.mother_phone || null;
}

function whatsappUrl(s: RepeatedAbsenceStudent, phone: string): string | null {
  const dates = s.absences
    .map((a) => a.date)
    .filter(Boolean)
    .join("، ");
  const text =
    `السلام عليكم ورحمة الله،\n` +
    `نود إعلامكم بأن الطالب/ة ${s.student_name ?? ""} تغيّب ${s.absences_count} مرات` +
    (dates ? ` (${dates})` : "") +
    `.\nنرجو التواصل معنا للاطمئنان ومتابعة الأمر. أكاديمية الصفوة.`;
  return whatsappLink(phone, text);
}

function buildSheets(report: RepeatedAbsencesReport): XlsSheet[] {
  return [
    {
      name: "الغياب المتكرر",
      rows: [
        [
          "الطالب",
          "المجموعة",
          "الحلقة",
          "عدد مرات الغياب",
          "تواريخ الغياب",
          "ولي الأمر",
          "رقم التواصل",
        ],
        ...report.students.map((s) => [
          s.student_name ?? `#${s.student_id}`,
          s.group_name ?? "-",
          s.circle_name ?? "-",
          s.absences_count,
          s.absences.map((a) => a.date).join("، "),
          s.parent_name ?? "-",
          contactPhone(s) ?? "-",
        ]),
      ],
    },
  ];
}

export interface RepeatedAbsencesTabProps {
  canExport: boolean;
  /** students.view + users.view - same as /students/[id]'s own guard. */
  canOpenStudentProfile: boolean;
}

export function RepeatedAbsencesTab({
  canExport,
  canOpenStudentProfile,
}: RepeatedAbsencesTabProps) {
  const [report, setReport] = useState<RepeatedAbsencesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<"all" | AbsenceAttendanceType>("all");
  const [minAbsences, setMinAbsences] = useState("2");
  // Empty = the BE default (current term start .. today).
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchReport = useCallback(() => {
    setLoading(true);
    setError(null);
    getRepeatedAbsencesReport({
      min_absences: Number(minAbsences),
      type: type === "all" ? undefined : type,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    })
      .then(setReport)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل تقرير الغياب.",
        );
      })
      .finally(() => setLoading(false));
  }, [type, minAbsences, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            عدد مرات الغياب
          </p>
          <Select
            items={minAbsenceLabels}
            value={minAbsences}
            onValueChange={(v) => setMinAbsences(v ?? "2")}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(minAbsenceLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">النوع</p>
          <Select
            items={typeLabels}
            value={type}
            onValueChange={(v) =>
              setType((v ?? "all") as "all" | AbsenceAttendanceType)
            }
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(typeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">من تاريخ</p>
          <Input
            type="date"
            className="w-40"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            إلى تاريخ
          </p>
          <Input
            type="date"
            className="w-40"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        {canExport ? (
          <ExportReportButton
            fileName={`الغياب-المتكرر-${report?.start_date ?? ""}-${report?.end_date ?? ""}`}
            disabled={loading || !!error || !report}
            sheets={report ? buildSheets(report) : []}
          />
        ) : null}
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : error ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive">
          {error}
        </p>
      ) : report ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">
              طلاب تكرر غيابهم - للتواصل مع الأهل
            </p>
            <Badge variant="outline">
              {report.start_date} ← {report.end_date}
            </Badge>
            <Badge variant="destructive" className="mr-auto">
              {report.students_count} طالب
            </Badge>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الطالب</TableHead>
                <TableHead>المجموعة / الحلقة</TableHead>
                <TableHead>مرات الغياب</TableHead>
                <TableHead>تواريخ الغياب</TableHead>
                <TableHead>ولي الأمر</TableHead>
                <TableHead>التواصل</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.students.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center">
                    <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                      <UserX className="size-6" />
                      لا يوجد طلاب تكرر غيابهم في هذه الفترة.
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                report.students.map((s) => {
                  const phone = contactPhone(s);
                  return (
                    <TableRow key={s.student_id}>
                      <TableCell className="font-semibold text-foreground">
                        {canOpenStudentProfile ? (
                          <Link
                            href={`/students/${s.student_id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {s.student_name ?? `#${s.student_id}`}
                          </Link>
                        ) : (
                          (s.student_name ?? `#${s.student_id}`)
                        )}
                      </TableCell>
                      <TableCell>
                        {[s.group_name, s.circle_name]
                          .filter(Boolean)
                          .join(" / ") || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="destructive">{s.absences_count}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {s.absences.map((a, i) => (
                            <span
                              key={`${a.date}-${i}`}
                              title={
                                [typeLabels[a.type], a.notes]
                                  .filter(Boolean)
                                  .join(" - ") || undefined
                              }
                              className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                            >
                              {a.date}
                            </span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>{s.parent_name ?? "-"}</TableCell>
                      <TableCell>
                        {phone ? (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              nativeButton={false}
                              render={
                                <a
                                  href={whatsappUrl(s, phone) ?? undefined}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              }
                            >
                              <MessageCircle className="size-4" />
                              واتساب
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`اتصال ${phone}`}
                              title={phone}
                              nativeButton={false}
                              render={<a href={`tel:${phone}`} />}
                            >
                              <Phone className="size-4" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            لا يوجد رقم
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
