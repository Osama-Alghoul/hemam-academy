"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useUser } from "@/components/user-context";
import {
  deleteQuranPath,
  listQuranPaths,
  type QuranPathResource,
} from "@/lib/api/resources/quran-paths";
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
import { QuranPathFormDialog } from "./quran-path-form-dialog";
import { overseesArea } from "@/lib/roles";

type DialogState = { mode: "create" | "edit"; path?: QuranPathResource } | null;

export function QuranPathsTab() {
  const { user } = useUser();
  // "إضافة مسار" and the row actions menu used to render unconditionally -
  // any quran_paths.view holder without .create/.edit/.delete could see and
  // open them, then get a 403 on submit. Gate each on its own BE permission.
  const permissions = user?.permissions ?? [];
  // The path catalog is managed by oversight roles only (BE AccessScope).
  const isOversight = overseesArea(user?.roles, "quran");
  const canCreatePath =
    isOversight && permissions.includes("quran_paths.create");
  const canEditPath = isOversight && permissions.includes("quran_paths.edit");
  const canDeletePath =
    isOversight && permissions.includes("quran_paths.delete");
  const hasRowActions = canEditPath || canDeletePath;

  const [paths, setPaths] = useState<QuranPathResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuranPathResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPaths = useCallback(() => {
    setLoading(true);
    setError(null);
    listQuranPaths()
      .then(setPaths)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل المسارات القرآنية.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchPaths();
  }, [fetchPaths]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteQuranPath(deleteTarget.key);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف المسار",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف المسار", type: "success" });
    setDeleteTarget(null);
    fetchPaths();
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        {canCreatePath ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة مسار
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>الرمز</TableHead>
              <TableHead>الصفحات المستهدفة أسبوعيًا</TableHead>
              {hasRowActions ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: hasRowActions ? 4 : 3 }).map(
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
                  colSpan={hasRowActions ? 4 : 3}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button variant="outline" size="sm" onClick={fetchPaths}>
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : paths.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={hasRowActions ? 4 : 3}
                  className="py-10 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Layers className="size-6" />
                    لا يوجد مسارات مسجّلة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paths.map((path) => (
                <TableRow key={path.id}>
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    {path.name}
                  </TableCell>
                  <TableCell>{path.key}</TableCell>
                  <TableCell>{path.weekly_target_pages ?? "-"}</TableCell>
                  {hasRowActions ? (
                    <TableCell className="text-left">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canEditPath ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setDialogState({ mode: "edit", path })
                              }
                            >
                              <Pencil className="size-4" />
                              تعديل
                            </DropdownMenuItem>
                          ) : null}
                          {canDeletePath ? (
                            <>
                              {canEditPath ? <DropdownMenuSeparator /> : null}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(path)}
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

      <QuranPathFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.path?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        path={dialogState?.path}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchPaths}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف المسار</AlertDialogTitle>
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
