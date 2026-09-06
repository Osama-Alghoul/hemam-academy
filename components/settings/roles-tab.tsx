"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  deleteRole,
  listRoles,
  type RoleResource,
} from "@/lib/api/resources/roles";
import {
  listPermissions,
  type PermissionResource,
} from "@/lib/api/resources/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { RoleFormDialog } from "./role-form-dialog";

type DialogState = { mode: "create" | "edit"; role?: RoleResource } | null;

export function RolesTab() {
  const [roles, setRoles] = useState<RoleResource[] | null>(null);
  const [permissions, setPermissions] = useState<PermissionResource[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchRoles = useCallback(() => {
    setError(null);
    listRoles()
      .then(setRoles)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الأدوار.",
        );
      });
  }, []);

  useEffect(() => {
    fetchRoles();
    listPermissions()
      .then(setPermissions)
      .catch(() => {
        // the role form's checkbox list degrades gracefully if this fails
      });
  }, [fetchRoles]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteRole(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الدور",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الدور", type: "success" });
    setDeleteTarget(null);
    fetchRoles();
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setDialogState({ mode: "create" })}>
          <Plus className="size-4" />
          إضافة دور
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم المعروض</TableHead>
              <TableHead>الاسم التقني</TableHead>
              <TableHead>عدد الصلاحيات</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!roles && !error ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 4 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchRoles}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : roles!.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <ShieldCheck className="size-6" />
                    لا توجد أدوار.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              roles!.map((role) => (
                <TableRow key={role.id}>
                  <TableCell className="font-semibold text-foreground">
                    {role.label || role.name}
                  </TableCell>
                  <TableCell>
                    <code dir="ltr" className="text-xs text-muted-foreground">
                      {role.name}
                    </code>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {role.permissions?.length ?? 0} صلاحية
                    </Badge>
                  </TableCell>
                  <TableCell className="text-left">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreVertical className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => setDialogState({ mode: "edit", role })}
                        >
                          <Pencil className="size-4" />
                          تعديل
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeleteTarget(role)}
                        >
                          <Trash2 className="size-4" />
                          حذف
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <RoleFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.role?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        role={dialogState?.role}
        permissions={permissions}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchRoles}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الدور</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {deleteTarget?.label || deleteTarget?.name}؟
              سيفقد المستخدمون المرتبطون بهذا الدور صلاحياتهم المرتبطة به. لا
              يمكن التراجع عن هذا الإجراء.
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
