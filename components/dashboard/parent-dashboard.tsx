"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, BookOpen, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  loadChildrenWithProfiles,
  type ChildWithProfile,
} from "@/components/students/children-with-profiles";

export function ParentDashboard() {
  const [children, setChildren] = useState<ChildWithProfile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setError(null);
    setChildren(null);
    loadChildrenWithProfiles()
      .then(setChildren)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل بيانات الأبناء.");
      });
  }

  useEffect(load, []);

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

  if (!children) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }

  const withProfile = children.filter((c) => c.profile);
  const averageMemorized =
    withProfile.length > 0
      ? withProfile.reduce((sum, c) => sum + (c.profile?.total_memorized_juz ?? 0), 0) /
        withProfile.length
      : 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">عدد الأبناء</p>
          <p className="mt-2 text-3xl font-bold text-primary">{children.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">متوسط الحفظ</p>
          <p className="mt-2 text-3xl font-bold text-primary">
            {averageMemorized.toFixed(1)} <span className="text-base font-normal">جزء</span>
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-bold text-primary">أبناؤك</h3>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/students" />}
          >
            عرض التفاصيل
            <ArrowLeft className="size-4" />
          </Button>
        </div>
        {children.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <Users className="mx-auto mb-2 size-6" />
            لا يوجد أبناء مسجلون بحسابك.
          </div>
        ) : (
          <div className="space-y-3">
            {children.map(({ student, profile }) => (
              <div
                key={student.id}
                className="flex items-center justify-between rounded-xl border border-border p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">{student.full_name}</p>
                  {profile ? (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <BookOpen className="size-3.5" />
                      الجزء {profile.current_juz} من 30 · إجمالي {profile.total_memorized_juz} جزء
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">لا يوجد ملف حفظ بعد.</p>
                  )}
                </div>
                <Badge variant={student.is_active ? "default" : "outline"}>
                  {student.is_active ? "نشط" : "موقوف"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
