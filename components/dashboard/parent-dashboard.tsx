"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ClipboardList,
  MessageSquareText,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getChildBehavior,
  getChildSessionNotes,
  type ChildBehaviorIncident,
  type ChildSessionNote,
} from "@/lib/api/resources/parents";
import {
  loadChildrenWithProfiles,
  type ChildWithProfile,
} from "@/components/students/children-with-profiles";
import { AnnouncementsCarousel } from "@/components/shared/announcements-carousel";
import type { Prefetched } from "@/lib/api/envelope";
import type { AnnouncementResource } from "@/lib/api/resources/announcements";

/** One child's lists, already fetched; null means the fetch failed (hidden). */
export interface ParentChildInitial {
  behavior: ChildBehaviorIncident[] | null;
  sessionNotes: ChildSessionNote[] | null;
}

/** Everything this dashboard loads, already fetched by the page (GET /dashboard/me). */
export interface ParentDashboardInitial {
  children: Prefetched<ChildWithProfile[]>;
  perChild: Record<number, ParentChildInitial>;
  announcements?: AnnouncementResource[];
}

const behaviorTypeLabels: Record<string, string> = {
  positive: "إيجابي",
  negative: "سلبي",
};

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

function ChildBehaviorList({
  studentId,
  initial,
}: {
  studentId: number;
  /** undefined: fetch it; null: the prefetch failed. */
  initial?: ChildBehaviorIncident[] | null;
}) {
  const [incidents, setIncidents] = useState<ChildBehaviorIncident[] | null>(
    initial ?? null,
  );
  const [error, setError] = useState(initial === null);

  useEffect(() => {
    if (initial !== undefined) {
      return;
    }
    getChildBehavior(studentId)
      .then(setIncidents)
      .catch(() => setError(true));
  }, [studentId, initial]);

  if (error) {
    return null;
  }

  if (!incidents) {
    return <Skeleton className="h-4 w-full max-w-40" />;
  }

  if (incidents.length === 0) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <ClipboardList className="size-3.5" />
        لا يوجد ملاحظات سلوكية.
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-1.5">
      {incidents.slice(0, 3).map((incident) => (
        <div key={incident.id} className="flex items-center gap-1.5 text-xs">
          <Badge variant={incident.type === "positive" ? "default" : "outline"}>
            {behaviorTypeLabels[incident.type] ?? incident.type}
          </Badge>
          <span className="text-foreground">{incident.title}</span>
          <span className="text-muted-foreground">
            - {formatDate(incident.incident_date)}
          </span>
        </div>
      ))}
      {incidents.length > 3 ? (
        <p className="text-xs text-muted-foreground">
          و{incidents.length - 3} ملاحظة أخرى...
        </p>
      ) : null}
    </div>
  );
}

function ChildSessionNotesList({
  studentId,
  initial,
}: {
  studentId: number;
  /** undefined: fetch it; null: the prefetch failed. */
  initial?: ChildSessionNote[] | null;
}) {
  const [notes, setNotes] = useState<ChildSessionNote[] | null>(
    initial ?? null,
  );
  const [error, setError] = useState(initial === null);

  useEffect(() => {
    if (initial !== undefined) {
      return;
    }
    getChildSessionNotes(studentId)
      .then(setNotes)
      .catch(() => setError(true));
  }, [studentId, initial]);

  if (error) {
    return null;
  }

  if (!notes) {
    return <Skeleton className="h-4 w-full max-w-40" />;
  }

  if (notes.length === 0) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <MessageSquareText className="size-3.5" />
        لم يكتب المعلم ملخصاً بعد.
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      {notes.slice(0, 3).map((note) => (
        <div
          key={`${note.type}-${note.id}`}
          className="rounded-lg bg-muted/50 p-2 text-xs"
        >
          <div className="flex items-center gap-1.5">
            <Badge variant="outline">
              {note.type === "quran" ? "قرآني" : "تربوي"}
            </Badge>
            <span className="text-muted-foreground">
              {formatDate(note.date)}
            </span>
            {note.teacher_name ? (
              <span className="text-muted-foreground">
                - {note.teacher_name}
              </span>
            ) : null}
          </div>
          <p className="mt-1 whitespace-pre-wrap text-foreground">
            {note.parent_summary}
          </p>
        </div>
      ))}
      {notes.length > 3 ? (
        <p className="text-xs text-muted-foreground">
          و{notes.length - 3} ملخص آخر...
        </p>
      ) : null}
    </div>
  );
}

export function ParentDashboard({
  initial,
}: {
  /** When given, nothing is fetched on mount. */
  initial?: ParentDashboardInitial;
} = {}) {
  const [children, setChildren] = useState<ChildWithProfile[] | null>(
    initial?.children.ok ? initial.children.data : null,
  );
  const [error, setError] = useState<string | null>(
    initial && !initial.children.ok ? initial.children.error : null,
  );
  // Dropped after a retry, so the reloaded children fetch their own lists.
  const [perChild, setPerChild] = useState(initial?.perChild);

  function load() {
    setError(null);
    setChildren(null);
    setPerChild(undefined);
    loadChildrenWithProfiles()
      .then(setChildren)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل بيانات الأبناء.",
        );
      });
  }

  useEffect(() => {
    if (!initial) {
      load();
    }
  }, [initial]);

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
      ? withProfile.reduce(
          (sum, c) => sum + (c.profile?.total_memorized_juz ?? 0),
          0,
        ) / withProfile.length
      : 0;

  return (
    <div className="space-y-5">
      <AnnouncementsCarousel initial={initial?.announcements} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">عدد الأبناء</p>
          <p className="mt-2 text-3xl font-bold text-primary">
            {children.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">متوسط الحفظ</p>
          <p className="mt-2 text-3xl font-bold text-primary">
            {averageMemorized.toFixed(1)}{" "}
            <span className="text-base font-normal">جزء</span>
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
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {student.full_name}
                    </p>
                    <Badge variant={student.is_active ? "default" : "outline"}>
                      {student.is_active ? "نشط" : "موقوف"}
                    </Badge>
                  </div>
                  {profile ? (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <BookOpen className="size-3.5" />
                      الجزء {profile.current_juz} من 30 · إجمالي{" "}
                      {profile.total_memorized_juz} جزء
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      لا يوجد ملف حفظ بعد.
                    </p>
                  )}
                  <div className="mt-2 border-t border-border pt-2">
                    <p className="text-xs font-semibold text-muted-foreground">
                      ملخصات الجلسات
                    </p>
                    <ChildSessionNotesList
                      studentId={student.id}
                      initial={perChild ? (perChild[student.id]?.sessionNotes ?? null) : undefined}
                    />
                  </div>
                  <div className="mt-2 border-t border-border pt-2">
                    <p className="text-xs font-semibold text-muted-foreground">
                      السجل السلوكي
                    </p>
                    <ChildBehaviorList
                      studentId={student.id}
                      initial={perChild ? (perChild[student.id]?.behavior ?? null) : undefined}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
