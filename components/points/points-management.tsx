"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Search,
  Star,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import { listQuranCircles } from "@/lib/api/resources/quran-circles";
import { listGroups } from "@/lib/api/resources/groups";
import {
  getStudentProgressions,
  type StudentProgressionSummary,
} from "@/lib/api/resources/student-progression";
import { useUser } from "@/components/user-context";
import { hasOversightRole, supervisorPointsDomains } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import { AddPointsDialog, type PointsStudent } from "./add-points-dialog";

const PER_PAGE = 20;
const COLUMN_COUNT = 10;

/** "circle:<id>" / "group:<id>" -> picker label "<teacher> - <circle/group>". */
type TeacherOption = { value: string; label: string };

function teacherFilter(value: string) {
  const [kind, id] = value.split(":");
  if (kind === "circle") {
    return { quran_circle_id: Number(id) };
  }
  if (kind === "group") {
    return { group_id: Number(id) };
  }
  return {};
}

/**
 * Manual points page. GET /students is scoped BE-side (AccessScope), so a
 * teacher / guide / sports officer only ever lists, and can only award, their
 * own students. Oversight roles see everyone and get a teacher picker to
 * narrow to one teacher's circle or group.
 */
export function PointsManagement() {
  const router = useRouter();
  const { user } = useUser();
  // /students/[id] is guarded on students.view + users.view together.
  const canOpenProfile =
    (user?.permissions.includes("students.view") ?? false) &&
    (user?.permissions.includes("users.view") ?? false);
  const isOversight = hasOversightRole(user?.roles);
  // A supervisor only gets their own domain (circles and/or groups).
  const domains = supervisorPointsDomains(user?.roles);
  const canViewCircles =
    (user?.permissions.includes("quran_circles.view") ?? false) &&
    (domains?.circles ?? true);
  const canViewGroups =
    (user?.permissions.includes("groups.view") ?? false) &&
    (domains?.groups ?? true);
  const [teacherOptions, setTeacherOptions] = useState<TeacherOption[]>([]);
  const [teacherFilterValue, setTeacherFilterValue] = useState("all");
  const [students, setStudents] = useState<StudentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [targets, setTargets] = useState<PointsStudent[]>([]);
  // Per-student progression, keyed by id. undefined = still loading,
  // null = failed or not returned. One bulk request per page.
  const [progressions, setProgressions] = useState<
    Record<number, StudentProgressionSummary | null>
  >({});

  const loadProgressions = useCallback((ids: number[]) => {
    setProgressions((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });
    if (ids.length === 0) {
      return;
    }
    getStudentProgressions(ids)
      .then((summaries) => {
        const byId = new Map(summaries.map((s) => [s.student_id, s]));
        setProgressions((prev) => {
          const next = { ...prev };
          ids.forEach((id) => {
            next[id] = byId.get(id) ?? null;
          });
          return next;
        });
      })
      .catch(() =>
        setProgressions((prev) => {
          const next = { ...prev };
          ids.forEach((id) => {
            next[id] = null;
          });
          return next;
        }),
      );
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
  }, []);

  useEffect(() => {
    if (!isOversight) {
      return;
    }
    Promise.all([
      canViewCircles
        ? listQuranCircles({ per_page: 200 })
            .then((r) =>
              r.items.map((c) => ({
                value: `circle:${c.id}`,
                label: `${c.teacher?.name ?? "بدون معلم"} - حلقة ${c.name}`,
              })),
            )
            .catch(() => [])
        : Promise.resolve([]),
      canViewGroups
        ? listGroups({ per_page: 200 })
            .then((r) =>
              r.items.map((g) => ({
                value: `group:${g.id}`,
                label: `${g.supervisor?.name ?? "بدون موجه"} - مجموعة ${g.name}`,
              })),
            )
            .catch(() => [])
        : Promise.resolve([]),
    ]).then(([circles, groups]) =>
      setTeacherOptions(
        [...circles, ...groups].sort((a, b) =>
          a.label.localeCompare(b.label, "ar"),
        ),
      ),
    );
  }, [isOversight, canViewCircles, canViewGroups]);

  const fetchStudents = useCallback(() => {
    setLoading(true);
    setError(null);
    listStudents({
      search: search || undefined,
      educational_stage: stageFilter !== "all" ? stageFilter : undefined,
      ...teacherFilter(teacherFilterValue),
      for_points: true,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setStudents(result.items);
        setMeta(result.meta);
        loadProgressions(result.items.map((s) => s.id));
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الطلاب.",
        );
      })
      .finally(() => setLoading(false));
  }, [search, stageFilter, teacherFilterValue, page, loadProgressions]);

  useEffect(() => {
    fetchStudents();
    // Selection is page/filter-scoped, same as /students.
    setSelectedIds(new Set());
  }, [fetchStudents]);

  function toggleSelected(id: number, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  const allSelected =
    students.length > 0 && students.every((s) => selectedIds.has(s.id));
  const selectedStudents = students.filter((s) => selectedIds.has(s.id));

  function handleAdded(ids: number[]) {
    loadProgressions(ids);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث باسم الطالب..."
              className="pr-9"
            />
          </div>
          <Select
            items={{
              all: "كل الفئات",
              ...Object.fromEntries(
                stages.map((s) => [s.code ?? String(s.id), s.name]),
              ),
            }}
            value={stageFilter}
            onValueChange={(value) => {
              setStageFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="كل الفئات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الفئات</SelectItem>
              {stages.map((s) => (
                <SelectItem key={s.id} value={s.code ?? String(s.id)}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isOversight && teacherOptions.length > 0 ? (
            <Select
              items={{
                all: "كل المعلمين",
                ...Object.fromEntries(
                  teacherOptions.map((o) => [o.value, o.label]),
                ),
              }}
              value={teacherFilterValue}
              onValueChange={(value) => {
                setTeacherFilterValue(value as string);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-64">
                <SelectValue placeholder="كل المعلمين" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل المعلمين</SelectItem>
                {teacherOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
        <Button
          disabled={selectedStudents.length === 0}
          onClick={() =>
            setTargets(
              selectedStudents.map((s) => ({
                id: s.id,
                full_name: s.full_name,
              })),
            )
          }
        >
          <Star className="size-4" />
          إضافة نقاط للمحددين
          {selectedStudents.length > 0 ? ` (${selectedStudents.length})` : ""}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(checked) =>
                    setSelectedIds(
                      checked === true
                        ? new Set(students.map((s) => s.id))
                        : new Set(),
                    )
                  }
                  aria-label="تحديد الكل"
                />
              </TableHead>
              <TableHead>الطالب</TableHead>
              <TableHead>الفئة</TableHead>
              <TableHead>الحلقة القرآنية</TableHead>
              <TableHead>المجموعة التربوية</TableHead>
              <TableHead className="text-center">المتعلم</TableHead>
              <TableHead className="text-center">الماهر</TableHead>
              <TableHead className="text-center">المبادِر</TableHead>
              <TableHead className="text-center">المجموع</TableHead>
              <TableHead className="text-left">النقاط</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchStudents}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : students.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <GraduationCap className="size-6" />
                    لا يوجد طلاب مطابقون.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              students.map((student) => (
                <TableRow
                  key={student.id}
                  className={canOpenProfile ? "cursor-pointer" : undefined}
                  onClick={
                    canOpenProfile
                      ? () => router.push(`/students/${student.id}`)
                      : undefined
                  }
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selectedIds.has(student.id)}
                      onCheckedChange={(checked) =>
                        toggleSelected(student.id, checked === true)
                      }
                      aria-label={`تحديد ${student.full_name}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {student.full_name}
                  </TableCell>
                  <TableCell>
                    {student.educational_stage_label ??
                      student.educational_stage ??
                      "-"}
                  </TableCell>
                  <TableCell>{student.quran_circle_name ?? "-"}</TableCell>
                  <TableCell>{student.group_name ?? "-"}</TableCell>
                  <PointsCells progression={progressions[student.id]} />
                  <TableCell
                    className="text-left"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setTargets([
                          { id: student.id, full_name: student.full_name },
                        ])
                      }
                    >
                      <Star className="size-4" />
                      إضافة نقاط
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} طالب - صفحة {meta.currentPage} من {meta.lastPage}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage >= meta.lastPage}
              onClick={() => setPage((p) => p + 1)}
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <AddPointsDialog
        students={targets}
        onOpenChange={(open) => !open && setTargets([])}
        onAdded={handleAdded}
      />
    </div>
  );
}

function AxisCell({ points, level }: { points: number; level: string }) {
  return (
    <TableCell className="text-center">
      <div className="font-semibold tabular-nums text-foreground">{points}</div>
      <div className="text-xs text-muted-foreground">{level}</div>
    </TableCell>
  );
}

function PointsCells({
  progression,
}: {
  progression: StudentProgressionSummary | null | undefined;
}) {
  if (progression === undefined) {
    return Array.from({ length: 4 }).map((_, i) => (
      <TableCell key={i} className="text-center">
        <Skeleton className="mx-auto h-4 w-10" />
      </TableCell>
    ));
  }
  if (progression === null) {
    return Array.from({ length: 4 }).map((_, i) => (
      <TableCell key={i} className="text-center text-muted-foreground">
        -
      </TableCell>
    ));
  }
  const { learner_axis, maher_axis, initiator_axis } = progression;
  const total = learner_axis.points + maher_axis.points + initiator_axis.points;
  return (
    <>
      <AxisCell points={learner_axis.points} level={learner_axis.level_label} />
      <AxisCell points={maher_axis.points} level={maher_axis.level_label} />
      <AxisCell
        points={initiator_axis.points}
        level={initiator_axis.level_label}
      />
      <TableCell className="text-center font-bold tabular-nums text-primary">
        {total}
      </TableCell>
    </>
  );
}
