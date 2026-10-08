"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowRight, ChevronLeft, Users } from "lucide-react";
import {
  getBehaviorGroupsSummary,
  type GroupBehaviorStudentSummary,
  type GroupBehaviorSummary,
} from "@/lib/api/resources/behavior-incidents";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const typeLabels: Record<string, string> = {
  positive: "إيجابي",
  negative: "سلبي",
};
const severityLabels: Record<string, string> = {
  minor: "بسيط",
  moderate: "متوسط",
  severe: "شديد",
};
const statusLabels: Record<string, string> = {
  pending: "قيد الانتظار",
  in_progress: "قيد المعالجة",
  resolved: "تم الحل",
};

function formatDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

function StudentIncidentsView({
  group,
  student,
  onBack,
}: {
  group: GroupBehaviorSummary;
  student: GroupBehaviorStudentSummary;
  onBack: () => void;
}) {
  return (
    <div className="space-y-4">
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
          <h4 className="text-base font-bold text-foreground">
            {student.student_name}
          </h4>
          <p className="text-sm text-muted-foreground">{group.group_name}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge variant="outline">إجمالي: {student.total_incidents}</Badge>
        <Badge variant="outline">إيجابي: {student.positive_count}</Badge>
        <Badge variant="outline">سلبي: {student.negative_count}</Badge>
      </div>
      {student.incidents.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          لا يوجد سجلات سلوكية لهذا الطالب.
        </p>
      ) : (
        <ul className="space-y-3">
          {student.incidents.map((incident) => (
            <li
              key={incident.id}
              className="rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  {incident.title}
                </p>
                <Badge
                  variant={incident.type === "positive" ? "default" : "outline"}
                >
                  {typeLabels[incident.type] ?? incident.type}
                </Badge>
              </div>
              {incident.description ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {incident.description}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{formatDate(incident.incident_date)}</span>
                <span>
                  {severityLabels[incident.severity] ?? incident.severity}
                </span>
                <span>{statusLabels[incident.status] ?? incident.status}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupStudentsView({
  group,
  onBack,
  onSelectStudent,
}: {
  group: GroupBehaviorSummary;
  onBack: () => void;
  onSelectStudent: (student: GroupBehaviorStudentSummary) => void;
}) {
  return (
    <div className="space-y-4">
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
          <h4 className="text-base font-bold text-foreground">
            {group.group_name}
          </h4>
          <p className="text-sm text-muted-foreground">
            الموجّه: {group.guide?.name ?? "غير محدد"}
          </p>
        </div>
      </div>
      {group.students.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          لا يوجد طلاب بهذه المجموعة.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <ul className="divide-y divide-border">
            {group.students.map((student) => (
              <li key={student.student_id}>
                <button
                  type="button"
                  onClick={() => onSelectStudent(student)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right transition-colors hover:bg-muted/50"
                >
                  <span className="font-medium text-foreground">
                    {student.student_name}
                  </span>
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="outline">
                      إجمالي: {student.total_incidents}
                    </Badge>
                    <Badge variant="default">
                      إيجابي: {student.positive_count}
                    </Badge>
                    <Badge variant="outline">
                      سلبي: {student.negative_count}
                    </Badge>
                    <ChevronLeft className="size-4" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function BehaviorGroupsView() {
  const [groups, setGroups] = useState<GroupBehaviorSummary[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [termFilter, setTermFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] =
    useState<GroupBehaviorSummary | null>(null);
  const [selectedStudent, setSelectedStudent] =
    useState<GroupBehaviorStudentSummary | null>(null);

  useEffect(() => {
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
  }, []);

  const fetchGroups = useCallback(() => {
    setLoading(true);
    setError(null);
    getBehaviorGroupsSummary({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
    })
      .then(setGroups)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل ملخص المجموعات.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  if (selectedGroup && selectedStudent) {
    return (
      <StudentIncidentsView
        group={selectedGroup}
        student={selectedStudent}
        onBack={() => setSelectedStudent(null)}
      />
    );
  }

  if (selectedGroup) {
    return (
      <GroupStudentsView
        group={selectedGroup}
        onBack={() => setSelectedGroup(null)}
        onSelectStudent={setSelectedStudent}
      />
    );
  }

  return (
    <div className="space-y-5">
      <Select
        items={{
          all: "كل الفصول",
          ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
        }}
        value={termFilter}
        onValueChange={(v) => setTermFilter(v as string)}
      >
        <SelectTrigger className="w-40">
          <SelectValue placeholder="كل الفصول" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">كل الفصول</SelectItem>
          {terms.map((t) => (
            <SelectItem key={t.id} value={String(t.id)}>
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
          <AlertCircle className="size-6 text-destructive" />
          {error}
        </div>
      ) : groups.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          لا يوجد مجموعات بعد.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <button
              key={group.group_id}
              type="button"
              onClick={() => setSelectedGroup(group)}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-right shadow-sm transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-base font-bold text-foreground">
                  {group.group_name}
                </h4>
                <Badge variant="outline">{group.total_incidents} ملاحظة</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                الموجّه: {group.guide?.name ?? "غير محدد"}
              </p>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="size-4" />
                  {group.students.length} طالب
                </span>
                <span className="flex items-center gap-1 text-primary">
                  عرض التفاصيل
                  <ChevronLeft className="size-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
