"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users as UsersIcon,
} from "lucide-react";
import type { UserResource } from "@/lib/auth";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { listRoles, type RoleResource } from "@/lib/api/resources/roles";
import {
  bulkDeleteUsers,
  deleteUser,
  listUsers,
  toggleUserStatus,
} from "@/lib/api/resources/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { staffGenderLabels } from "@/lib/gender";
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
import { useUser } from "@/components/user-context";
import { UserFormDialog } from "./user-form-dialog";

const PER_PAGE = 10;

type DialogState = { mode: "create" | "edit"; user?: UserResource } | null;

export interface UsersManagementProps {
  /** Pre-applies a role filter and locks the role selector (used by /teachers). */
  initialRoleFilter?: string;
  /** Hides create/edit/delete/status actions (used by /teachers for users.view-only roles). */
  readOnly?: boolean;
  /**
   * Makes rows navigate to `${profileBasePath}/[id]` - "/teachers" for the
   * read-only /teachers view (its own profile page, with circle/group), or
   * "/users" for /users itself (a generic profile: fields + roles +
   * resolved permissions, GET /users/{id}). Coexists fine with the actions
   * dropdown when not readOnly - that cell stops click propagation.
   */
  profileBasePath?: "/teachers" | "/users";
}

export function UsersManagement({
  initialRoleFilter,
  readOnly,
  profileBasePath,
}: UsersManagementProps = {}) {
  const router = useRouter();
  const { user: currentUser } = useUser();
  const [users, setUsers] = useState<UserResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [roles, setRoles] = useState<RoleResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState(initialRoleFilter ?? "all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserResource | null>(null);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    listRoles()
      .then(setRoles)
      .catch(() => {
        // role labels/filter degrade gracefully if this fails
      });
  }, []);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    setError(null);
    listUsers({
      search: search || undefined,
      role: roleFilter !== "all" ? roleFilter : undefined,
      is_active: statusFilter === "all" ? undefined : statusFilter === "active",
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setUsers(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        // Thrown errors from a Server Action arrive client-side as a plain
        // Error (the custom ApiError subclass doesn't survive that RPC
        // boundary), but .message is preserved.
        setError(err instanceof Error ? err.message : "تعذر تحميل المستخدمين.");
      })
      .finally(() => setLoading(false));
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    fetchUsers();
    setSelectedIds(new Set());
  }, [fetchUsers]);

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
    const result = await bulkDeleteUsers([...selectedIds]);
    setIsBulkDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف المستخدمين المحددين",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({
      title: `تم حذف ${result.data?.deleted_count ?? selectedIds.size} مستخدم`,
      type: "success",
    });
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());
    fetchUsers();
  }

  function roleLabel(roleName: string): string {
    return roles.find((r) => r.name === roleName)?.label ?? roleName;
  }

  async function handleToggleStatus(user: UserResource) {
    setPendingActionId(user.id);
    const result = await toggleUserStatus(user.id);
    setPendingActionId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر تغيير حالة المستخدم",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({
      title: user.is_active ? "تم تعطيل المستخدم" : "تم تفعيل المستخدم",
      type: "success",
    });
    fetchUsers();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteUser(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف المستخدم",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف المستخدم", type: "success" });
    setDeleteTarget(null);
    fetchUsers();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ابحث بالاسم أو البريد الإلكتروني..."
            className="pr-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {initialRoleFilter ? null : (
            <Select
              items={{
                all: "كل الأدوار",
                ...Object.fromEntries(roles.map((r) => [r.name, r.label])),
              }}
              value={roleFilter}
              onValueChange={(value) => {
                setRoleFilter(value as string);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="كل الأدوار" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الأدوار</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.name}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select
            items={{ all: "كل الحالات", active: "نشط", inactive: "موقوف" }}
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="كل الحالات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              <SelectItem value="active">نشط</SelectItem>
              <SelectItem value="inactive">موقوف</SelectItem>
            </SelectContent>
          </Select>
          {readOnly ? null : (
            <Button onClick={() => setDialogState({ mode: "create" })}>
              <Plus className="size-4" />
              إضافة مستخدم
            </Button>
          )}
        </div>
      </div>

      {!readOnly && selectedIds.size > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-sm text-foreground">
            تم تحديد <span className="font-semibold">{selectedIds.size}</span>{" "}
            مستخدم
          </p>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setBulkDeleteOpen(true)}
          >
            <Trash2 className="size-4" />
            حذف المحدد
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {readOnly ? null : (
                <TableHead className="w-10">
                  <Checkbox
                    checked={
                      users.length > 0 &&
                      users
                        .filter((u) => u.id !== currentUser?.id)
                        .every((u) => selectedIds.has(u.id))
                    }
                    onCheckedChange={(checked) =>
                      setSelectedIds(
                        checked
                          ? new Set(
                              users
                                .filter((u) => u.id !== currentUser?.id)
                                .map((u) => u.id),
                            )
                          : new Set(),
                      )
                    }
                    aria-label="تحديد الكل"
                  />
                </TableHead>
              )}
              <TableHead>الاسم</TableHead>
              <TableHead>الجوال</TableHead>
              <TableHead>الجنس</TableHead>
              <TableHead>الأدوار</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>تاريخ الإنشاء</TableHead>
              {readOnly ? null : (
                <TableHead className="text-right">الإجراءات</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: readOnly ? 6 : 8 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell
                  colSpan={readOnly ? 6 : 8}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchUsers}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={readOnly ? 6 : 8}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <UsersIcon className="size-6" />
                    لا يوجد مستخدمون مطابقون.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow
                  key={user.id}
                  className={
                    profileBasePath
                      ? "cursor-pointer hover:bg-muted/50"
                      : undefined
                  }
                  onClick={
                    profileBasePath
                      ? () => router.push(`${profileBasePath}/${user.id}`)
                      : undefined
                  }
                >
                  {readOnly ? null : (
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(user.id)}
                        disabled={user.id === currentUser?.id}
                        onCheckedChange={(checked) =>
                          toggleSelected(user.id, checked === true)
                        }
                        aria-label={`تحديد ${user.name}`}
                      />
                    </TableCell>
                  )}
                  <TableCell className="whitespace-normal">
                    <p className="font-semibold text-foreground">{user.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </TableCell>
                  <TableCell>{user.phone ?? "-"}</TableCell>
                  <TableCell>
                    {user.gender ? staffGenderLabels[user.gender] : "-"}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      {user.roles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">-</span>
                      ) : (
                        user.roles.map((role) => (
                          <Badge key={role} variant="outline">
                            {roleLabel(role)}
                          </Badge>
                        ))
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.is_active ? "default" : "outline"}>
                      {user.is_active ? "نشط" : "موقوف"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.created_at
                      ? new Date(user.created_at).toLocaleDateString("ar")
                      : "-"}
                  </TableCell>
                  {readOnly ? null : (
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
                          <DropdownMenuItem
                            onClick={() =>
                              setDialogState({ mode: "edit", user })
                            }
                          >
                            <Pencil className="size-4" />
                            تعديل
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={pendingActionId === user.id}
                            onClick={() => handleToggleStatus(user)}
                          >
                            {pendingActionId === user.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : user.is_active ? (
                              <Ban className="size-4" />
                            ) : (
                              <Check className="size-4" />
                            )}
                            {user.is_active ? "تعطيل" : "تفعيل"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeleteTarget(user)}
                          >
                            <Trash2 className="size-4" />
                            حذف
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} مستخدم - صفحة {meta.currentPage} من {meta.lastPage}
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

      <UserFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.user?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        user={dialogState?.user}
        roles={roles}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchUsers}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف المستخدم</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {deleteTarget?.name}؟ لا يمكن التراجع عن هذا
              الإجراء.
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
            <AlertDialogTitle>حذف المستخدمين المحددين</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {selectedIds.size} مستخدم؟ لا يمكن التراجع عن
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
