"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Users,
  UsersRound,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import {
  assignStudentsToGroup,
  deleteGroup,
  getGroupStudents,
  listGroups,
  removeStudentFromGroup,
  type GroupResource,
} from "@/lib/api/resources/groups";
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
import { GroupFormDialog } from "./group-form-dialog";
import { groupGuideNames } from "@/lib/groups";

const PER_PAGE = 10;

const genderLabels: Record<string, string> = {
  male: "بنين",
  female: "بنات",
  mixed: "مختلطة",
};

type DialogState = { mode: "create" | "edit"; group?: GroupResource } | null;

export function GroupsTab() {
  const router = useRouter();
  const { user } = useUser();
  // GET /terms needs terms.view, which group_guide (this tab's main
  // audience) doesn't hold - skip the fetch and hide the filter instead of
  // 403ing on page load.
  const permissions = user?.permissions ?? [];
  const canFilterByTerm = permissions.includes("terms.view");
  // "إضافة مجموعة" and the row actions menu used to render unconditionally
  // - group_guide (groups.view only) could see and open all of them, then
  // get a 403 on submit. Gate each on its own BE permission instead.
  const canCreateGroup = permissions.includes("groups.create");
  const canEditGroup = permissions.includes("groups.edit");
  const canDeleteGroup = permissions.includes("groups.delete");
  const canAssignStudents = permissions.includes("groups.assign_students");
  const hasRowActions = canEditGroup || canAssignStudents || canDeleteGroup;

  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [termFilter, setTermFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<GroupResource | null>(null);
  const [rosterTarget, setRosterTarget] = useState<GroupResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (canFilterByTerm) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
  }, [canFilterByTerm]);

  const fetchGroups = useCallback(() => {
    setLoading(true);
    setError(null);
    listGroups({
      academic_term_id: termFilter !== "all" ? Number(termFilter) : undefined,
      gender:
        genderFilter !== "all"
          ? (genderFilter as GroupResource["gender"])
          : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setGroups(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل المجموعات.");
      })
      .finally(() => setLoading(false));
  }, [termFilter, genderFilter, page]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteGroup(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف المجموعة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف المجموعة", type: "success" });
    setDeleteTarget(null);
    fetchGroups();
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
            items={{ all: "كل الأنواع", ...genderLabels }}
            value={genderFilter}
            onValueChange={(value) => {
              setGenderFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="كل الأنواع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              {Object.entries(genderLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {canCreateGroup ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة مجموعة
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الموجّهون</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>عدد الطلاب</TableHead>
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
                  {Array.from({ length: hasRowActions ? 6 : 5 }).map(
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
                  colSpan={hasRowActions ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchGroups}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : groups.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 6 : 5}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <UsersRound className="size-6" />
                    لا يوجد مجموعات مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              groups.map((group) => (
                <TableRow
                  key={group.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`/groups/${group.id}`)}
                >
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {group.name}
                  </TableCell>
                  <TableCell>{groupGuideNames(group) ?? "-"}</TableCell>
                  <TableCell>
                    {genderLabels[group.gender] ?? group.gender}
                  </TableCell>
                  <TableCell>{group.students_count ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={group.is_active ? "default" : "outline"}>
                      {group.is_active ? "مفعّلة" : "معطّلة"}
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
                          {canEditGroup ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", group })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canAssignStudents ? (
                            <DropdownMenuItem
                              onClick={() => setRosterTarget(group)}
                            >
                              <Users className="size-4" />
                              الطلاب
                            </DropdownMenuItem>
                          ) : null}
                          {canDeleteGroup ? (
                            <>
                              {canEditGroup || canAssignStudents ? (
                                <DropdownMenuSeparator />
                              ) : null}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(group)}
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
            {meta.total} مجموعة - صفحة {meta.currentPage} من {meta.lastPage}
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

      <GroupFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.group?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        group={dialogState?.group}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchGroups}
      />

      {rosterTarget ? (
        <StudentRosterDialog
          title={rosterTarget.name}
          open={rosterTarget !== null}
          onOpenChange={(open) => !open && setRosterTarget(null)}
          loadRoster={() => getGroupStudents(rosterTarget.id)}
          onAdd={(studentId) =>
            assignStudentsToGroup(rosterTarget.id, [studentId])
          }
          onRemove={(studentId) =>
            removeStudentFromGroup(rosterTarget.id, studentId)
          }
        />
      ) : null}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف المجموعة</AlertDialogTitle>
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
