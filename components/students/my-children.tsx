"use client";

import { useEffect, useState } from "react";
import { AlertCircle, BookOpen, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { loadChildrenWithProfiles, type ChildWithProfile } from "./children-with-profiles";

const genderLabels: Record<string, string> = { male: "ذكر", female: "أنثى" };
const stageLabels: Record<string, string> = {
  primary: "ابتدائي",
  middle: "متوسط",
  secondary: "ثانوي",
  intermediate: "متوسط",
};

export function MyChildren() {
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <Users className="mx-auto mb-3 size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">لا يوجد أبناء مسجلون بحسابك.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {children.map(({ student, profile }) => (
        <div
          key={student.id}
          className="rounded-2xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="font-bold text-primary">{student.full_name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {genderLabels[student.gender] ?? student.gender} ·{" "}
                {stageLabels[student.educational_stage] ?? student.educational_stage}
              </p>
            </div>
            <Badge variant={student.is_active ? "default" : "outline"}>
              {student.is_active ? "نشط" : "موقوف"}
            </Badge>
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-accent">
              <BookOpen className="size-3.5" />
              متابعة الحفظ
            </div>
            {profile ? (
              <ul className="space-y-1 text-xs text-muted-foreground">
                <li>الجزء الحالي: {profile.current_juz} / 30</li>
                <li>إجمالي الحفظ: {profile.total_memorized_juz} جزء</li>
                <li>الورد اليومي المستهدف: {profile.target_daily_pages} صفحة</li>
                {profile.notes ? <li>ملاحظات: {profile.notes}</li> : null}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">لا يوجد ملف حفظ قرآني بعد.</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
