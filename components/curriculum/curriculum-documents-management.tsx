"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  FileText,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import {
  deleteCurriculumDocument,
  listCurriculumDocuments,
  type CurriculumDocumentCategory,
  type CurriculumDocumentResource,
} from "@/lib/api/resources/curriculum-documents";
import { Badge } from "@/components/ui/badge";
import { roleLabels } from "@/lib/rbac-labels";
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
import {
  CurriculumDocumentFormDialog,
  categoryLabels,
} from "./curriculum-document-form-dialog";

const PER_PAGE = 15;

function formatFileSize(bytes: number | null): string {
  if (!bytes) {
    return "-";
  }
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export interface CurriculumDocumentsManagementProps {
  canManage: boolean;
}

export function CurriculumDocumentsManagement({
  canManage,
}: CurriculumDocumentsManagementProps) {
  const [documents, setDocuments] = useState<CurriculumDocumentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<CurriculumDocumentResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchDocuments = useCallback(() => {
    setLoading(true);
    setError(null);
    listCurriculumDocuments({
      category:
        categoryFilter !== "all"
          ? (categoryFilter as CurriculumDocumentCategory)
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
        setDocuments(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل مستودع المنهجية.",
        );
      })
      .finally(() => setLoading(false));
  }, [categoryFilter, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteCurriculumDocument(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الملف",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الملف", type: "success" });
    setDeleteTarget(null);
    fetchDocuments();
  }

  const columnCount = canManage ? 7 : 5;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Select
          items={{ all: "كل التصنيفات", ...categoryLabels }}
          value={categoryFilter}
          onValueChange={(value) => {
            setCategoryFilter(value as string);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="كل التصنيفات" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل التصنيفات</SelectItem>
            {Object.entries(categoryLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canManage ? (
          <Button onClick={() => setUploadOpen(true)}>
            <UploadCloud className="size-4" />
            رفع ملف جديد
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>العنوان</TableHead>
              <TableHead>التصنيف</TableHead>
              <TableHead>الفصل الدراسي</TableHead>
              {canManage ? <TableHead>الجمهور</TableHead> : null}
              <TableHead>حجم الملف</TableHead>
              <TableHead>رفعه</TableHead>
              {canManage ? (
                <TableHead className="text-right">الإجراءات</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: columnCount }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-28" />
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchDocuments}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <FileText className="size-6" />
                    لا يوجد ملفات في المستودع بعد.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="whitespace-normal font-semibold text-foreground">
                    <a
                      href={doc.file_url ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 hover:underline"
                    >
                      <Download className="size-3.5" />
                      {doc.title}
                    </a>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {categoryLabels[doc.category] ?? doc.category}
                    </Badge>
                  </TableCell>
                  <TableCell>{doc.academic_term?.name ?? "-"}</TableCell>
                  {canManage ? (
                    <TableCell>
                      {doc.visible_roles.length === 0
                        ? "الكل"
                        : doc.visible_roles
                            .map((r) => roleLabels[r] ?? r)
                            .join("، ")}
                    </TableCell>
                  ) : null}
                  <TableCell>{formatFileSize(doc.file_size)}</TableCell>
                  <TableCell>{doc.uploaded_by_user?.name ?? "-"}</TableCell>
                  {canManage ? (
                    <TableCell className="text-left">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label="حذف"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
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
            {meta.total} ملف - صفحة {meta.currentPage} من {meta.lastPage}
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

      {canManage ? (
        <CurriculumDocumentFormDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          onSuccess={fetchDocuments}
        />
      ) : null}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الملف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف &quot;{deleteTarget?.title}&quot; من مستودع
              المنهجية؟ لا يمكن التراجع عن هذا الإجراء.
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
