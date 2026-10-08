"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownAZ,
  ArrowUpAZ,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import type { ActionResponse } from "@/lib/api/types";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import {
  listQuranPaths,
  type QuranPathResource,
} from "@/lib/api/resources/quran-paths";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

export interface StudentRosterDialogProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loadRoster: () => Promise<StudentResource[]>;
  onAdd: (studentId: number) => Promise<ActionResponse>;
  onRemove: (studentId: number) => Promise<ActionResponse>;
}

type SortBy = "name_asc" | "name_desc";

export function StudentRosterDialog({
  title,
  open,
  onOpenChange,
  loadRoster,
  onAdd,
  onRemove,
}: StudentRosterDialogProps) {
  const [roster, setRoster] = useState<StudentResource[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);

  // Candidate ("addable students") search/filter/sort - this replaces what
  // used to be a single flat <Select> over up to 200 students with no way
  // to search, which is what made adding a student to a large circle/group
  // "too hard" in practice.
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [quranPathFilter, setQuranPathFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortBy>("name_asc");
  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const [quranPaths, setQuranPaths] = useState<QuranPathResource[]>([]);
  const [candidates, setCandidates] = useState<StudentResource[] | null>(null);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);

  function load() {
    if (!open) {
      return;
    }
    setError(null);
    setRoster(null);
    loadRoster()
      .then(setRoster)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الطلاب.",
        );
      });
  }

  useEffect(load, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
    listQuranPaths()
      .then(setQuranPaths)
      .catch(() => setQuranPaths([]));
  }, [open]);

  // Reset the picker's own search/filters each time the dialog reopens, so
  // it doesn't carry over a stale search from a previous circle/group.
  useEffect(() => {
    if (open) {
      setSearchInput("");
      setSearch("");
      setStageFilter("all");
      setQuranPathFilter("all");
      setSortBy("name_asc");
    }
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCandidatesError(null);
    listStudents({
      search: search || undefined,
      educational_stage: stageFilter !== "all" ? stageFilter : undefined,
      quran_path: quranPathFilter !== "all" ? quranPathFilter : undefined,
      per_page: 50,
    })
      .then((r) => setCandidates(r.items))
      .catch((err: unknown) => {
        setCandidatesError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الطلاب.",
        );
      });
  }, [open, search, stageFilter, quranPathFilter]);

  const rosterIds = new Set((roster ?? []).map((s) => s.id));

  const stageItems: Record<string, string> = {
    all: "كل الفئات",
    ...Object.fromEntries(stages.map((s) => [s.code ?? String(s.id), s.name])),
  };
  const quranPathItems: Record<string, string> = {
    all: "كل المسارات",
    ...Object.fromEntries(quranPaths.map((p) => [p.key, p.name])),
  };

  const addableStudents = useMemo(() => {
    const list = (candidates ?? []).filter((s) => !rosterIds.has(s.id));
    return [...list].sort((a, b) =>
      sortBy === "name_asc"
        ? a.full_name.localeCompare(b.full_name, "ar")
        : b.full_name.localeCompare(a.full_name, "ar"),
    );
  }, [candidates, roster, sortBy]);

  async function handleAdd(studentId: number) {
    setAddingId(studentId);
    const result = await onAdd(studentId);
    setAddingId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر إضافة الطالب",
        description: result.message,
        type: "error",
      });
      return;
    }
    load();
  }

  async function handleRemove(studentId: number) {
    setPendingId(studentId);
    const result = await onRemove(studentId);
    setPendingId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر إزالة الطالب",
        description: result.message,
        type: "error",
      });
      return;
    }
    load();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>طلاب {title}</DialogTitle>
          <DialogDescription>إضافة أو إزالة طلاب من القائمة.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">
              القائمة الحالية {roster ? `(${roster.length})` : ""}
            </p>
            <div className="max-h-96 space-y-2 overflow-y-auto rounded-lg border border-border p-2">
              {error ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
                  {error}
                </div>
              ) : !roster ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 rounded-lg" />
                  <Skeleton className="h-10 rounded-lg" />
                </div>
              ) : roster.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Users className="size-6" />
                  لا يوجد طلاب مسجّلون بعد.
                </div>
              ) : (
                roster.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3"
                  >
                    <p className="text-sm text-foreground">
                      {student.full_name}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={pendingId === student.id}
                      onClick={() => handleRemove(student.id)}
                      aria-label="إزالة"
                    >
                      {pendingId === student.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Trash2 className="size-4 text-destructive" />
                      )}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">
              إضافة طلاب
            </p>
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="ابحث باسم الطالب..."
                  className="pr-9"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  items={stageItems}
                  value={stageFilter}
                  onValueChange={(v) => setStageFilter(v as string)}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(stageItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  items={quranPathItems}
                  value={quranPathFilter}
                  onValueChange={(v) => setQuranPathFilter(v as string)}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(quranPathItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  title={sortBy === "name_asc" ? "أ ← ي" : "ي ← أ"}
                  aria-label="ترتيب حسب الاسم"
                  onClick={() =>
                    setSortBy((prev) =>
                      prev === "name_asc" ? "name_desc" : "name_asc",
                    )
                  }
                >
                  {sortBy === "name_asc" ? (
                    <ArrowDownAZ className="size-4" />
                  ) : (
                    <ArrowUpAZ className="size-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-lg border border-border p-2">
              {candidatesError ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
                  {candidatesError}
                </div>
              ) : !candidates ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 rounded-lg" />
                  <Skeleton className="h-10 rounded-lg" />
                  <Skeleton className="h-10 rounded-lg" />
                </div>
              ) : addableStudents.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Search className="size-6" />
                  لا يوجد طلاب مطابقون.
                </div>
              ) : (
                addableStudents.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-foreground">
                        {student.full_name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap gap-1">
                        <Badge variant="outline" className="text-xs">
                          {student.educational_stage_label ??
                            student.educational_stage}
                        </Badge>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={addingId === student.id}
                      onClick={() => handleAdd(student.id)}
                      aria-label="إضافة"
                    >
                      {addingId === student.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Plus className="size-4 text-primary" />
                      )}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
