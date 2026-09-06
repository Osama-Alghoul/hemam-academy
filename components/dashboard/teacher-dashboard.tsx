"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, BookOpen } from "lucide-react";
import {
  getMyQuranCircle,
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

export function TeacherDashboard() {
  const [circle, setCircle] = useState<QuranCircleResource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    setError(null);
    getMyQuranCircle()
      .then(setCircle)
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

  if (!circle) {
    return null;
  }

  const profiles = circle.student_profiles ?? [];
  const withProgress = profiles.filter((p) => p.total_memorized_juz > 0);
  const averageMemorized =
    withProgress.length > 0
      ? withProgress.reduce((sum, p) => sum + p.total_memorized_juz, 0) /
        withProgress.length
      : 0;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-primary p-6 text-primary-foreground">
        <p className="text-sm text-primary-foreground/70">حلقتك</p>
        <h3 className="mt-1 text-xl font-bold">{circle.name}</h3>
        {circle.description ? (
          <p className="mt-2 text-sm text-primary-foreground/75">
            {circle.description}
          </p>
        ) : null}
      </div>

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
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center">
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
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
