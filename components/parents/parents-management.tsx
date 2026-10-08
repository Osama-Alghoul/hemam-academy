"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  HeartHandshake,
  KeyRound,
  Link2,
  Loader2,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteParent,
  listParents,
  type ParentRelationship,
  type ParentResource,
} from "@/lib/api/resources/parents";
import { relinkStudentParents } from "@/lib/api/resources/students";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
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
import { ParentFormDialog } from "./parent-form-dialog";
import { CreateAccountDialog } from "@/components/shared/create-account-dialog";
import { BulkCreateAccountsDialog } from "@/components/shared/bulk-create-accounts-dialog";

const PER_PAGE = 10;

const relationshipLabels: Record<ParentRelationship, string> = {
  father: "أب",
  mother: "أم",
  guardian: "ولي أمر",
};

export interface ParentsManagementProps {
  /** parents.edit */
  canEdit?: boolean;
  /** parents.delete */
  canDelete?: boolean;
  /** students.edit - shows the "ربط الأولياء بالطلاب" repair button. */
  canRelinkParents?: boolean;
}

export function ParentsManagement({
  canEdit = false,
  canDelete = false,
  canRelinkParents = false,
}: ParentsManagementProps = {}) {
  const { user } = useUser();
  const canCreateAccounts = user?.permissions.includes("users.create") ?? false;
  const hasRowActions = canEdit || canDelete || canCreateAccounts;
  const canBulkSelect = canDelete || canCreateAccounts;
  const columnCount = 5 + (canBulkSelect ? 1 : 0) + (hasRowActions ? 1 : 0);
  const [isRelinking, setIsRelinking] = useState(false);

  const [parents, setParents] = useState<ParentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [editTarget, setEditTarget] = useState<ParentResource | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParentResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [createAccountTarget, setCreateAccountTarget] =
    useState<ParentResource | null>(null);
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

  const fetchParents = useCallback(() => {
    setLoading(true);
    setError(null);
    listParents({ search: search || undefined, page, per_page: PER_PAGE })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setParents(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "تعذر تحميل قائمة أولياء الأمور.",
        );
      })
      .finally(() => setLoading(false));
  }, [search, page]);

  useEffect(() => {
    fetchParents();
    setSelectedIds(new Set());
  }, [fetchParents]);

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

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteParent(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف ولي الأمر",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف ولي الأمر", type: "success" });
    setDeleteTarget(null);
    fetchParents();
  }

  async function handleRelinkParents() {
    setIsRelinking(true);
    const result = await relinkStudentParents();
    setIsRelinking(false);
    if (!result.success) {
      toast.add({
        title: "تعذر ربط الطلاب بأولياء أمورهم",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({
      title: "تم التحقق من الروابط",
      description: result.message,
      type: "success",
    });
    fetchParents();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ابحث بالاسم أو البريد أو الهاتف..."
            className="pr-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canRelinkParents ? (
            <Button
              variant="outline"
              disabled={isRelinking}
              onClick={handleRelinkParents}
              title="يربط الطلاب الذين لديهم رقم هاتف أب بولي أمر تلقائياً - مفيد بعد استيراد أو تسجيل جماعي"
            >
              {isRelinking ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Link2 className="size-4" />
              )}
              ربط الأولياء بالطلاب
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
        </div>
      </div>

      {canBulkSelect && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-sm text-foreground">
            تم تحديد <span className="font-semibold">{selectedIds.size}</span>{" "}
            ولي أمر
          </p>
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
                      parents.length > 0 &&
                      parents.every((p) => selectedIds.has(p.id))
                    }
                    onCheckedChange={(checked) =>
                      setSelectedIds(
                        checked ? new Set(parents.map((p) => p.id)) : new Set(),
                      )
                    }
                    aria-label="تحديد الكل"
                  />
                </TableHead>
              ) : null}
              <TableHead>الاسم</TableHead>
              <TableHead>الهاتف</TableHead>
              <TableHead>صلة القرابة</TableHead>
              <TableHead>عدد الأبناء</TableHead>
              <TableHead>الحساب</TableHead>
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
                    <Button variant="outline" size="sm" onClick={fetchParents}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : parents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <HeartHandshake className="size-6" />
                    لا يوجد أولياء أمور مطابقون.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              parents.map((parent) => (
                <TableRow key={parent.id}>
                  {canBulkSelect ? (
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(parent.id)}
                        onCheckedChange={(checked) =>
                          toggleSelected(parent.id, checked === true)
                        }
                        aria-label={`تحديد ${parent.name ?? parent.id}`}
                      />
                    </TableCell>
                  ) : null}
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {parent.name ?? `ولي أمر #${parent.id}`}
                  </TableCell>
                  <TableCell>{parent.phone ?? "-"}</TableCell>
                  <TableCell>
                    {relationshipLabels[parent.relationship]}
                  </TableCell>
                  <TableCell>{parent.students?.length ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={parent.has_account ? "default" : "outline"}>
                      {parent.has_account ? "له حساب" : "بلا حساب"}
                    </Badge>
                  </TableCell>
                  {hasRowActions ? (
                    <TableCell className="text-left">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEdit ? (
                            <DropdownMenuItem
                              onClick={() => setEditTarget(parent)}
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canCreateAccounts && !parent.has_account ? (
                            <DropdownMenuItem
                              onClick={() => setCreateAccountTarget(parent)}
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
                                onClick={() => setDeleteTarget(parent)}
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
            {meta.total} ولي أمر - صفحة {meta.currentPage} من {meta.lastPage}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              السابق
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.currentPage >= meta.lastPage}
              onClick={() => setPage((p) => p + 1)}
            >
              التالي
            </Button>
          </div>
        </div>
      ) : null}

      {editTarget ? (
        <ParentFormDialog
          parent={editTarget}
          open={editTarget !== null}
          onOpenChange={(open) => !open && setEditTarget(null)}
          onSuccess={fetchParents}
        />
      ) : null}

      {createAccountTarget ? (
        <CreateAccountDialog
          kind="parent"
          id={createAccountTarget.id}
          name={
            createAccountTarget.name ?? `ولي أمر #${createAccountTarget.id}`
          }
          open={createAccountTarget !== null}
          onOpenChange={(open) => !open && setCreateAccountTarget(null)}
          onSuccess={fetchParents}
        />
      ) : null}

      <BulkCreateAccountsDialog
        kind="parent"
        ids={
          bulkCreateAccountsScope === "selected" ? [...selectedIds] : undefined
        }
        open={bulkCreateAccountsOpen}
        onOpenChange={setBulkCreateAccountsOpen}
        onSuccess={() => {
          setSelectedIds(new Set());
          fetchParents();
        }}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف ولي الأمر</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف &quot;
              {deleteTarget?.name ?? `ولي أمر #${deleteTarget?.id}`}&quot;؟ سيتم
              حذف حسابه أيضاً إن وُجد، ولا يمكن التراجع عن هذا الإجراء.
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
    </div>
  );
}
