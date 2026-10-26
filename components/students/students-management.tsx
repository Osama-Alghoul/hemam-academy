"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  GraduationCap,
  KeyRound,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { listParents, type ParentResource } from "@/lib/api/resources/parents";
import {
  bulkDeleteStudents,
  deleteStudent,
  listStudents,
  updateStudent,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listEducationalStages,
  type EducationalStageResource,
} from "@/lib/api/resources/educational-stages";
import { listQuranPaths } from "@/lib/api/resources/quran-paths";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { StudentFormDialog } from "./student-form-dialog";
import { BulkImportStudentsDialog } from "./bulk-import-students-dialog";
import { ExportStudentsDialog } from "./export-students-dialog";
import { CreateAccountDialog } from "@/components/shared/create-account-dialog";
import { BulkCreateAccountsDialog } from "@/components/shared/bulk-create-accounts-dialog";
import { hasOversightRole } from "@/lib/roles";

const PER_PAGE = 10;

type DialogState = {
  mode: "create" | "edit";
  student?: StudentResource;
} | null;

export interface StudentsManagementProps {
  /** students.create */
  canCreate?: boolean;
  /** students.edit (also gates the status toggle, which goes through the same PUT endpoint) */
  canEdit?: boolean;
  /** students.delete */
  canDelete?: boolean;
  /** users.view - required in addition to students.view to open the full detail page (it includes the linked login account) */
  canViewDetails?: boolean;
}

export function StudentsManagement({
  canCreate = false,
  canEdit = false,
  canDelete = false,
  canViewDetails = false,
}: StudentsManagementProps = {}) {
  const router = useRouter();
  const { user } = useUser();
  // quran_paths.view is narrower than students.view (group_guide/
  // sports_officer/quran_teacher can see this list but don't hold it) -
  // skip the fetch entirely for them instead of a doomed 403.
  const canViewQuranPaths =
    user?.permissions.includes("quran_paths.view") ?? false;
  // parents.view is narrower than students.edit too - quran_supervisor
  // holds the latter (can open the edit dialog) but not the former.
  const canViewParents = user?.permissions.includes("parents.view") ?? false;
  const canCreateAccounts = user?.permissions.includes("users.create") ?? false;
  const hasRowActions = canEdit || canDelete || canCreateAccounts;
  // The BE-built Excel export (GET /exports/students); super_admin only.
  const canExport = user?.permissions.includes("students.export") ?? false;
  const canBulkSelect = canDelete || canCreateAccounts || canExport;
  // The BE omits is_paid for teachers / guides / sports officers
  // (AccessScope::canSeePrivateStudentData), so the column would be empty.
  const showPaymentStatus = hasOversightRole(user?.roles);
  const columnCount =
    9 +
    (showPaymentStatus ? 1 : 0) +
    (canBulkSelect ? 1 : 0) +
    (hasRowActions ? 1 : 0);
  const [students, setStudents] = useState<StudentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [parents, setParents] = useState<ParentResource[]>([]);
  const [stages, setStages] = useState<EducationalStageResource[]>([]);
  const [quranPathLabels, setQuranPathLabels] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportSelected, setExportSelected] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudentResource | null>(
    null,
  );
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [createAccountTarget, setCreateAccountTarget] =
    useState<StudentResource | null>(null);
  const [bulkCreateAccountsOpen, setBulkCreateAccountsOpen] = useState(false);
  const [bulkCreateAccountsScope, setBulkCreateAccountsScope] = useState<
    "selected" | "all"
  >("all");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (canViewParents) {
      // 500, not the previous 100 - the picker needs every parent, not a
      // paginated subset, and 100 was silently cutting off the list once
      // the academy had more than 100 parent profiles.
      listParents({ per_page: 500 })
        .then((result) => setParents(result.items))
        .catch(() => {
          // parent picker degrades gracefully if this fails
        });
    }
    listEducationalStages({ is_active: true })
      .then(setStages)
      .catch(() => setStages([]));
    if (canViewQuranPaths) {
      listQuranPaths()
        .then((paths) =>
          setQuranPathLabels(
            Object.fromEntries(paths.map((p) => [p.key, p.name])),
          ),
        )
        .catch(() => setQuranPathLabels({}));
    }
  }, [canViewQuranPaths, canViewParents]);

  const fetchStudents = useCallback(() => {
    setLoading(true);
    setError(null);
    listStudents({
      search: search || undefined,
      educational_stage: stageFilter !== "all" ? stageFilter : undefined,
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
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الطلاب.",
        );
      })
      .finally(() => setLoading(false));
  }, [search, stageFilter, page]);

  useEffect(() => {
    fetchStudents();
    // Selection is page/filter-scoped - a ticked id from a previous page's
    // result set shouldn't silently ride along into a bulk-delete later.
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

  async function handleConfirmBulkDelete() {
    if (selectedIds.size === 0) {
      return;
    }
    setIsBulkDeleting(true);
    const result = await bulkDeleteStudents([...selectedIds]);
    setIsBulkDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الطلاب المحددين",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({
      title: `تم حذف ${result.data?.deleted_count ?? selectedIds.size} طالب`,
      type: "success",
    });
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());
    fetchStudents();
  }

  async function handleToggleStatus(student: StudentResource) {
    setPendingActionId(student.id);
    const result = await updateStudent(student.id, {
      is_active: !student.is_active,
    });
    setPendingActionId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر تغيير حالة الطالب",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({
      title: student.is_active ? "تم تعطيل الطالب" : "تم تفعيل الطالب",
      type: "success",
    });
    fetchStudents();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteStudent(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الطالب",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الطالب", type: "success" });
    setDeleteTarget(null);
    fetchStudents();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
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
            <SelectTrigger className="w-40">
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
          {canExport ? (
            <Button
              variant="outline"
              onClick={() => {
                setExportSelected(false);
                setExportOpen(true);
              }}
            >
              <FileDown className="size-4" />
              تصدير إلى Excel
            </Button>
          ) : null}
          {canCreateAccounts ? (
            <Button
              variant="outline"
              onClick={() => {
                setBulkCreateAccountsScope("all");
                setBulkCreateAccountsOpen(true);
              }}
            >
              <KeyRound className="size-4" />
              إنشاء حسابات للجميع
            </Button>
          ) : null}
          {canCreate ? (
            <>
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <UploadCloud className="size-4" />
                استيراد من Excel
              </Button>
              <Button onClick={() => setDialogState({ mode: "create" })}>
                <Plus className="size-4" />
                إضافة طالب
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {canBulkSelect && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-sm text-foreground">
            تم تحديد <span className="font-semibold">{selectedIds.size}</span>{" "}
            طالب
          </p>
          <div className="flex items-center gap-2">
            {canExport ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setExportSelected(true);
                  setExportOpen(true);
                }}
              >
                <FileDown className="size-4" />
                تصدير المحددين
              </Button>
            ) : null}
            {canCreateAccounts ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBulkCreateAccountsScope("selected");
                  setBulkCreateAccountsOpen(true);
                }}
              >
                <KeyRound className="size-4" />
                إنشاء حسابات للمحددين
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setBulkDeleteOpen(true)}
              >
                <Trash2 className="size-4" />
                حذف المحدد
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {canBulkSelect ? (
                <TableHead className="w-10">
                  <Checkbox
                    checked={
                      students.length > 0 &&
                      students.every((s) => selectedIds.has(s.id))
                    }
                    onCheckedChange={(checked) =>
                      setSelectedIds(
                        checked
                          ? new Set(students.map((s) => s.id))
                          : new Set(),
                      )
                    }
                    aria-label="تحديد الكل"
                  />
                </TableHead>
              ) : null}
              <TableHead className="min-w-48">الاسم</TableHead>
              <TableHead>ولي الأمر</TableHead>
              <TableHead>الفئة</TableHead>
              <TableHead>المسار القرآني</TableHead>
              <TableHead>الحلقة القرآنية</TableHead>
              <TableHead>المجموعة التربوية</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>الحساب</TableHead>
              {showPaymentStatus ? <TableHead>الحالة المالية</TableHead> : null}
              <TableHead>تاريخ الإضافة</TableHead>
              {hasRowActions ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: columnCount }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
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
                <TableCell colSpan={columnCount} className="py-10 text-center">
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
                  className={
                    canViewDetails
                      ? "cursor-pointer hover:bg-muted/50"
                      : undefined
                  }
                  onClick={
                    canViewDetails
                      ? () => router.push(`/students/${student.id}`)
                      : undefined
                  }
                >
                  {canBulkSelect ? (
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(student.id)}
                        onCheckedChange={(checked) =>
                          toggleSelected(student.id, checked === true)
                        }
                        aria-label={`تحديد ${student.full_name}`}
                      />
                    </TableCell>
                  ) : null}
                  <TableCell className="min-w-48 whitespace-normal">
                    <p className="font-semibold text-foreground">
                      {student.full_name}
                    </p>
                    {student.national_id ? (
                      <p className="text-xs text-muted-foreground">
                        {student.national_id}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>{student.parent?.name ?? "-"}</TableCell>
                  <TableCell>
                    {student.educational_stage_label ??
                      student.educational_stage}
                  </TableCell>
                  <TableCell>
                    {quranPathLabels[student.quran_path] ?? student.quran_path}
                  </TableCell>
                  <TableCell>{student.quran_circle_name ?? "-"}</TableCell>
                  <TableCell>{student.group_name ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={student.is_active ? "default" : "outline"}>
                      {student.is_active ? "نشط" : "موقوف"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={student.user ? "default" : "outline"}>
                      {student.user ? "له حساب" : "بلا حساب"}
                    </Badge>
                  </TableCell>
                  {showPaymentStatus ? (
                    <TableCell>
                      <Badge
                        variant={student.is_paid ? "default" : "destructive"}
                      >
                        {student.is_paid ? "مدفوع" : "غير مدفوع"}
                      </Badge>
                    </TableCell>
                  ) : null}
                  <TableCell>
                    {student.created_at
                      ? new Date(student.created_at).toLocaleDateString("ar")
                      : "-"}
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
                          {canEdit ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", student })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canEdit ? (
                            <DropdownMenuItem
                              disabled={pendingActionId === student.id}
                              onClick={() => handleToggleStatus(student)}
                            >
                              {pendingActionId === student.id ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : student.is_active ? (
                                <Ban className="size-4" />
                              ) : (
                                <Check className="size-4" />
                              )}
                              {student.is_active ? "تعطيل" : "تفعيل"}
                            </DropdownMenuItem>
                          ) : null}
                          {canCreateAccounts && !student.user ? (
                            <DropdownMenuItem
                              onClick={() => setCreateAccountTarget(student)}
                            >
                              <KeyRound className="size-4" />
                              إنشاء حساب دخول
                            </DropdownMenuItem>
                          ) : null}
                          {canDelete ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(student)}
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

      <StudentFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.student?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        student={dialogState?.student}
        parents={parents}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchStudents}
      />

      {canExport ? (
        <ExportStudentsDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          currentFilters={{
            search: search || undefined,
            educational_stage: stageFilter !== "all" ? stageFilter : undefined,
          }}
          selectedIds={[...selectedIds]}
          startWithSelected={exportSelected}
          stages={stages}
          quranPathLabels={quranPathLabels}
        />
      ) : null}

      <BulkImportStudentsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onSuccess={fetchStudents}
      />

      {createAccountTarget ? (
        <CreateAccountDialog
          kind="student"
          id={createAccountTarget.id}
          name={createAccountTarget.full_name}
          open={createAccountTarget !== null}
          onOpenChange={(open) => !open && setCreateAccountTarget(null)}
          onSuccess={fetchStudents}
        />
      ) : null}

      <BulkCreateAccountsDialog
        kind="student"
        ids={
          bulkCreateAccountsScope === "selected" ? [...selectedIds] : undefined
        }
        open={bulkCreateAccountsOpen}
        onOpenChange={setBulkCreateAccountsOpen}
        onSuccess={() => {
          setSelectedIds(new Set());
          fetchStudents();
        }}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الطالب</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {deleteTarget?.full_name}؟ لا يمكن التراجع عن
              هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : null}
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => !open && setBulkDeleteOpen(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الطلاب المحددين</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {selectedIds.size} طالب؟ لا يمكن التراجع عن
              هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isBulkDeleting}
              onClick={handleConfirmBulkDelete}
            >
              {isBulkDeleting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
