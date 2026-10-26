"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import {
  assignStudentsToQuranCircle,
  deleteQuranCircle,
  getQuranCircleStudents,
  listQuranCircles,
  removeStudentFromQuranCircle,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import { StudentRosterDialog } from "@/components/shared/student-roster-dialog";
import { QuranCircleFormDialog } from "./quran-circle-form-dialog";
import { overseesArea } from "@/lib/roles";

const PER_PAGE = 10;

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

type DialogState = {
  mode: "create" | "edit";
  circle?: QuranCircleResource;
} | null;

export function QuranCirclesTab() {
  const router = useRouter();
  const { user } = useUser();
  // GET /terms needs terms.view, which quran_teacher (this tab's main
  // audience) doesn't hold - skip the fetch and hide the filter instead of
  // 403ing on page load.
  const permissions = user?.permissions ?? [];
  const canFilterByTerm = permissions.includes("terms.view");
  // "إضافة حلقة" and the row actions menu used to render unconditionally -
  // quran_teacher (quran_circles.view only) could see and open all of them,
  // then get a 403 on submit. Gate each on its own BE permission instead.
  // Managing circles is also oversight-only BE-side (AccessScope), whatever
  // the permission matrix says: a quran_teacher only views their own.
  const isOversight = overseesArea(user?.roles, "quran");
  const canCreateCircle =
    isOversight && permissions.includes("quran_circles.create");
  const canEditCircle =
    isOversight && permissions.includes("quran_circles.edit");
  const canDeleteCircle =
    isOversight && permissions.includes("quran_circles.delete");
  const canAssignStudents =
    isOversight && permissions.includes("quran_circles.assign_students");
  const hasRowActions = canEditCircle || canAssignStudents || canDeleteCircle;

  const [circles, setCircles] = useState<QuranCircleResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [termFilter, setTermFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuranCircleResource | null>(
    null,
  );
  const [rosterTarget, setRosterTarget] = useState<QuranCircleResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (canFilterByTerm) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
  }, [canFilterByTerm]);

  const fetchCircles = useCallback(() => {
    setLoading(true);
    setError(null);
    listQuranCircles({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      is_active: activeFilter === "all" ? undefined : activeFilter === "active",
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setCircles(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الحلقات القرآنية.",
        );
      })
      .finally(() => setLoading(false));
  }, [termFilter, activeFilter, page]);

  useEffect(() => {
    fetchCircles();
  }, [fetchCircles]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteQuranCircle(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الحلقة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الحلقة", type: "success" });
    setDeleteTarget(null);
    fetchCircles();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {canFilterByTerm ? (
            <Select
              items={{
                all: "كل الفصول",
                ...Object.fromEntries(terms.map((t) => [String(t.id), t.name])),
              }}
              value={termFilter}
              onValueChange={(value) => {
                setTermFilter(value as string);
                setPage(1);
              }}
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
          ) : null}
          <Select
            items={{ all: "كل الحالات", active: "مفعّلة", inactive: "معطّلة" }}
            value={activeFilter}
            onValueChange={(value) => {
              setActiveFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="كل الحالات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              <SelectItem value="active">مفعّلة</SelectItem>
              <SelectItem value="inactive">معطّلة</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {canCreateCircle ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة حلقة
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>المعلم</TableHead>
              <TableHead>الجنس</TableHead>
              <TableHead>عدد الطلاب</TableHead>
              <TableHead>السعة</TableHead>
              <TableHead>الحالة</TableHead>
              {hasRowActions ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: hasRowActions ? 7 : 6 }).map(
                    (__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full max-w-28" />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 7 : 6}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchCircles}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : circles.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 7 : 6}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <BookOpen className="size-6" />
                    لا يوجد حلقات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              circles.map((circle) => (
                <TableRow
                  key={circle.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/quran/circles/${circle.id}`)}
                >
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {circle.name}
                  </TableCell>
                  <TableCell>{circle.teacher?.name ?? "-"}</TableCell>
                  <TableCell>
                    {genderLabels[circle.gender] ?? circle.gender}
                  </TableCell>
                  <TableCell>{circle.students_count ?? "-"}</TableCell>
                  <TableCell>{circle.max_capacity}</TableCell>
                  <TableCell>
                    <Badge variant={circle.is_active ? "default" : "outline"}>
                      {circle.is_active ? "مفعّلة" : "معطّلة"}
                    </Badge>
                  </TableCell>
                  {hasRowActions ? (
                    <TableCell
                      className="text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEditCircle ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", circle })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canAssignStudents ? (
                            <DropdownMenuItem
                              onClick={() => setRosterTarget(circle)}
                            >
                              <Users className="size-4" />
                              الطلاب
                            </DropdownMenuItem>
                          ) : null}
                          {canDeleteCircle ? (
                            <>
                              {canEditCircle || canAssignStudents ? (
                                <DropdownMenuSeparator />
                              ) : null}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(circle)}
                              >
                                <Trash2 className="size-4" />
                                حذف
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} حلقة - صفحة {meta.currentPage} من {meta.lastPage}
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

      <QuranCircleFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.circle?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        circle={dialogState?.circle}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchCircles}
      />

      {rosterTarget ? (
        <StudentRosterDialog
          title={rosterTarget.name}
          open={rosterTarget !== null}
          onOpenChange={(open) => !open && setRosterTarget(null)}
          loadRoster={() =>
            getQuranCircleStudents(rosterTarget.id, 200).then((r) => r.items)
          }
          onAdd={(studentId) =>
            assignStudentsToQuranCircle(rosterTarget.id, [studentId])
          }
          onRemove={(studentId) =>
            removeStudentFromQuranCircle(rosterTarget.id, studentId)
          }
        />
      ) : null}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الحلقة</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف &quot;{deleteTarget?.name}&quot;؟ لا يمكن
              التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
