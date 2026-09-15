"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CalendarX2,
  ClipboardCheck,
  NotebookPen,
} from "lucide-react";
import {
  getMyQuranCircleSafe,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RecordAttendanceDialog } from "@/components/attendance/record-attendance-dialog";
import { MemorizationRecordFormDialog } from "@/components/quran/memorization-record-form-dialog";
import { MemorizationRecordsList } from "@/components/quran/memorization-records-list";
import { NextAssignmentsList } from "@/components/quran/next-assignments-list";

export function TeacherDashboard() {
  const [circle, setCircle] = useState<QuranCircleResource | null>(null);
  const [notAssigned, setNotAssigned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [recitationOpen, setRecitationOpen] = useState(false);
  const [recitationPresetStudentId, setRecitationPresetStudentId] =
    useState<number | undefined>(undefined);
  // Bumped after a successful recitation save to remount (and refetch)
  // MemorizationRecordsList below.
  const [recordsRefreshKey, setRecordsRefreshKey] = useState(0);

  function openRecitationDialog(studentId?: number) {
    setRecitationPresetStudentId(studentId);
    setRecitationOpen(true);
  }

  function load() {
    setLoading(true);
    setError(null);
    setNotAssigned(false);
    getMyQuranCircleSafe()
      .then((result) => {
        if (result.found) {
          setCircle(result.circle);
        } else {
          setNotAssigned(true);
        }
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل بيانات الحلقة.",
        );
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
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

  if (notAssigned || !circle) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
        <CalendarX2 className="size-6" />
        لا يوجد اي نشاط اليوم
      </div>
    );
  }

  const profiles = circle.student_profiles ?? [];
  const withProgress = profiles.filter((p) => p.total_memorized_juz > 0);
  const averageMemorized =
    withProgress.length > 0
      ? withProgress.reduce((sum, p) => sum + p.total_memorized_juz, 0) /
        withProgress.length
      : 0;
  const studentOptions = profiles.map((p) => ({
    id: p.student_id,
    full_name: p.student?.full_name ?? `طالب #${p.student_id}`,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-primary p-6 text-primary-foreground">
        <div>
          <p className="text-sm text-primary-foreground/70">حلقتك</p>
          <h3 className="mt-1 text-xl font-bold">{circle.name}</h3>
          {circle.description ? (
            <p className="mt-2 text-sm text-primary-foreground/75">
              {circle.description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            onClick={() => setAttendanceOpen(true)}
          >
            <ClipboardCheck className="size-4" />
            تسجيل حضور اليوم
          </Button>
          <Button
            variant="outline"
            className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            onClick={() => openRecitationDialog()}
          >
            <NotebookPen className="size-4" />
            تسجيل تسميع
          </Button>
        </div>
      </div>

      <RecordAttendanceDialog
        open={attendanceOpen}
        onOpenChange={setAttendanceOpen}
        onSuccess={() => setAttendanceOpen(false)}
        presetType="quranic"
        presetCircleId={circle.id}
        presetLabel={circle.name}
      />

      <MemorizationRecordFormDialog
        open={recitationOpen}
        onOpenChange={setRecitationOpen}
        onSuccess={() => {
          // Don't close here — the dialog stays open for its own "الورد
          // القادم" step after a successful save, and closes itself
          // (onOpenChange) once that step is skipped or saved.
          setRecordsRefreshKey((k) => k + 1);
        }}
        students={studentOptions}
        quranCircleId={circle.id}
        presetStudentId={recitationPresetStudentId}
        circleDefaultDayOfWeek={circle.default_day_of_week}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">عدد الطلاب</p>
          <p className="mt-2 text-3xl font-bold text-primary">
            {circle.students_count ?? profiles.length}{" "}
            <span className="text-base font-normal">
              / {circle.max_capacity}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">متوسط الحفظ في الحلقة</p>
          <p className="mt-2 text-3xl font-bold text-primary">
            {averageMemorized.toFixed(1)}{" "}
            <span className="text-base font-normal">جزء</span>
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between p-5 pb-0">
          <h3 className="font-bold text-primary">أحدث تقدم الطلاب</h3>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/students" />}
          >
            عرض جميع الطلاب
            <ArrowLeft className="size-4" />
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الطالب</TableHead>
              <TableHead>الجزء الحالي</TableHead>
              <TableHead>إجمالي الحفظ</TableHead>
              <TableHead className="text-left">تسميع</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <BookOpen className="size-6" />
                    لا يوجد طلاب في الحلقة بعد.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              profiles.slice(0, 5).map((profile) => (
                <TableRow key={profile.id}>
                  <TableCell className="font-semibold text-foreground">
                    {profile.student?.full_name ??
                      `طالب #${profile.student_id}`}
                  </TableCell>
                  <TableCell>{profile.current_juz} / 30</TableCell>
                  <TableCell>{profile.total_memorized_juz} جزء</TableCell>
                  <TableCell className="text-left">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="تسجيل تسميع"
                      onClick={() => openRecitationDialog(profile.student_id)}
                    >
                      <NotebookPen className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div>
        <h3 className="mb-3 font-bold text-primary">سجلات التسميع</h3>
        <MemorizationRecordsList
          key={recordsRefreshKey}
          filters={{ quran_circle_id: circle.id }}
          students={studentOptions}
        />
      </div>

      <div>
        <h3 className="mb-3 font-bold text-primary">الورد القادم</h3>
        <NextAssignmentsList
          refreshKey={recordsRefreshKey}
          filters={{ quran_circle_id: circle.id }}
        />
      </div>
    </div>
  );
}
