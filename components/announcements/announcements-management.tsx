"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Megaphone,
  MoreVertical,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteAnnouncement,
  listAnnouncements,
  type AnnouncementResource,
} from "@/lib/api/resources/announcements";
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
import { RepublishAnnouncementDialog } from "./republish-announcement-dialog";

const PER_PAGE = 10;

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString("ar") : "-";
}

export function AnnouncementsManagement() {
  const [announcements, setAnnouncements] = useState<AnnouncementResource[]>(
    [],
  );
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "expired"
  >("all");
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<AnnouncementResource | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [republishTargetId, setRepublishTargetId] = useState<number | null>(
    null,
  );

  const fetchAnnouncements = useCallback(() => {
    setLoading(true);
    setError(null);
    listAnnouncements({
      status: statusFilter !== "all" ? statusFilter : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setAnnouncements(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل الإعلانات.");
      })
      .finally(() => setLoading(false));
  }, [statusFilter, page]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteAnnouncement(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الإعلان",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الإعلان", type: "success" });
    setDeleteTarget(null);
    fetchAnnouncements();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Select
          items={{ all: "كل الإعلانات", active: "سارية", expired: "منتهية" }}
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value as "all" | "active" | "expired");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="كل الإعلانات" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الإعلانات</SelectItem>
            <SelectItem value="active">سارية</SelectItem>
            <SelectItem value="expired">منتهية</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>العنوان</TableHead>
              <TableHead>الناشر</TableHead>
              <TableHead>تاريخ النشر</TableHead>
              <TableHead>تاريخ الانتهاء</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-28" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchAnnouncements}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : announcements.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Megaphone className="size-6" />
                    لا يوجد إعلانات.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              announcements.map((announcement) => (
                <TableRow key={announcement.id}>
                  <TableCell className="whitespace-normal font-medium text-foreground">
                    {announcement.title}
                  </TableCell>
                  <TableCell>
                    {announcement.created_by_user?.name ?? "-"}
                  </TableCell>
                  <TableCell>{formatDate(announcement.created_at)}</TableCell>
                  <TableCell>{formatDate(announcement.expires_at)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={announcement.is_expired ? "outline" : "default"}
                    >
                      {announcement.is_expired ? "منتهي" : "ساري"}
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
                        {announcement.is_expired ? (
                          <DropdownMenuItem
                            onClick={() =>
                              setRepublishTargetId(announcement.id)
                            }
                          >
                            <RefreshCw className="size-4" />
                            إعادة النشر
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeleteTarget(announcement)}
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

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} إعلان - صفحة {meta.currentPage} من {meta.lastPage}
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

      <RepublishAnnouncementDialog
        announcementId={republishTargetId}
        onOpenChange={(open) => !open && setRepublishTargetId(null)}
        onSuccess={fetchAnnouncements}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الإعلان</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا الإعلان نهائيًا؟ لا يمكن التراجع عن هذا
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
    </div>
  );
}
