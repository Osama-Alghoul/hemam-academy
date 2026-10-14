"use client";

import { useEffect, useState } from "react";
import { AlertCircle, BookOpen, CalendarX2, Star } from "lucide-react";
import {
  getMyQuranCircleSafe,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { Badge } from "@/components/ui/badge";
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
import { useUser } from "@/components/user-context";
import { QuickAddPointsDialog } from "./quick-add-points-dialog";

export function MyCircleStudents() {
  const { user } = useUser();
  const canAddPoints =
    (user?.permissions.includes("student_points.add") ?? false) ||
    (user?.permissions.includes("student_points.adjust") ?? false);
  const [pointsTarget, setPointsTarget] = useState<{
    id: number;
    full_name: string;
  } | null>(null);
  const [circle, setCircle] = useState<QuranCircleResource | null>(null);
  const [notAssigned, setNotAssigned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
        <Skeleton className="h-64 rounded-2xl" />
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

  if (notAssigned) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
        <CalendarX2 className="size-6" />
        لا توجد حلقة قرآنية مسندة إليك بعد.
      </div>
    );
  }

  if (!circle) {
    return null;
  }

  const profiles = circle.student_profiles ?? [];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-primary">{circle.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {circle.description}
            </p>
          </div>
          <Badge variant="outline">
            {circle.students_count ?? profiles.length} / {circle.max_capacity}{" "}
            طالب
          </Badge>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الطالب</TableHead>
              <TableHead>الجزء الحالي</TableHead>
              <TableHead>إجمالي الحفظ</TableHead>
              <TableHead>الورد اليومي</TableHead>
              <TableHead>ملاحظات</TableHead>
              {canAddPoints ? <TableHead>النقاط</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canAddPoints ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <BookOpen className="size-6" />
                    لا يوجد طلاب في الحلقة بعد.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              profiles.map((profile) => (
                <TableRow key={profile.id}>
                  <TableCell className="font-semibold text-foreground">
                    {profile.student?.full_name ??
                      `طالب #${profile.student_id}`}
                  </TableCell>
                  <TableCell>{profile.current_juz} / 30</TableCell>
                  <TableCell>{profile.total_memorized_juz} جزء</TableCell>
                  <TableCell>{profile.target_daily_pages} صفحة</TableCell>
                  <TableCell className="whitespace-normal text-xs text-muted-foreground">
                    {profile.notes ?? "-"}
                  </TableCell>
                  {canAddPoints ? (
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPointsTarget({
                            id: profile.student_id,
                            full_name:
                              profile.student?.full_name ??
                              `طالب #${profile.student_id}`,
                          })
                        }
                      >
                        <Star className="size-4" />
                        نقاط
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <QuickAddPointsDialog
        student={pointsTarget}
        onOpenChange={(open) => !open && setPointsTarget(null)}
      />
    </div>
  );
}
