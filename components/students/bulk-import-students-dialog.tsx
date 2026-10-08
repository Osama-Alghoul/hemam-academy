"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  UploadCloud,
  Users,
} from "lucide-react";
import {
  bulkCreateStudents,
  importStudents,
  type BulkImportResult,
} from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const genderLabels: Record<string, string> = { male: "ذكر", female: "أنثى" };

export interface BulkImportStudentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function BulkImportStudentsDialog({
  open,
  onOpenChange,
  onSuccess,
}: BulkImportStudentsDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkImportResult | null>(null);

  // Indices into result.duplicates - the array itself never gets spliced
  // (only filtered for display via `addedIndexes`), so an index stays a
  // stable identity for the lifetime of a given result.
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(
    new Set(),
  );
  const [addedIndexes, setAddedIndexes] = useState<Set<number>>(new Set());
  const [isAddingDuplicates, startAddingDuplicates] = useTransition();

  function reset() {
    setFile(null);
    setFileError(null);
    setResult(null);
    setSelectedIndexes(new Set());
    setAddedIndexes(new Set());
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset();
      // A prior successful (even partially) import may have added students -
      // refresh the list either way, harmless if nothing changed.
      if (result) {
        onSuccess();
      }
    }
    onOpenChange(nextOpen);
  }

  function handleImport() {
    if (!file) {
      setFileError("يجب اختيار ملف.");
      return;
    }
    setFileError(null);

    startTransition(async () => {
      const response = await importStudents(file);
      if (!response.success) {
        toast.add({
          title: "تعذر استيراد الملف",
          description: response.message,
          type: "error",
        });
        return;
      }
      setResult(response.data ?? null);
    });
  }

  const pendingDuplicates = (result?.duplicates ?? [])
    .map((duplicate, index) => ({ duplicate, index }))
    .filter(({ index }) => !addedIndexes.has(index));
  const allPendingSelected =
    pendingDuplicates.length > 0 &&
    pendingDuplicates.every(({ index }) => selectedIndexes.has(index));

  function toggleSelected(index: number, checked: boolean) {
    setSelectedIndexes((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(index);
      } else {
        next.delete(index);
      }
      return next;
    });
  }

  function toggleSelectAll(checked: boolean) {
    setSelectedIndexes(
      checked
        ? new Set(pendingDuplicates.map(({ index }) => index))
        : new Set(),
    );
  }

  function handleAddDuplicates(indexes: number[]) {
    if (!result || indexes.length === 0) {
      return;
    }
    startAddingDuplicates(async () => {
      const students = indexes.map((i) => result.duplicates[i].row);
      const response = await bulkCreateStudents(students);
      if (!response.success) {
        toast.add({
          title: "تعذر إضافة الطلاب المكررين",
          description: response.message,
          type: "error",
        });
        return;
      }
      const addedCount = response.data?.success_count ?? indexes.length;
      toast.add({
        title: "تمت الإضافة",
        description: `تمت إضافة ${addedCount} طالب.`,
        type: "success",
      });
      setAddedIndexes((prev) => {
        const next = new Set(prev);
        indexes.forEach((i) => next.add(i));
        return next;
      });
      setSelectedIndexes((prev) => {
        const next = new Set(prev);
        indexes.forEach((i) => next.delete(i));
        return next;
      });
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>استيراد طلاب من Excel</DialogTitle>
          <DialogDescription>
            رفع ملف Excel أو CSV يحتوي على بيانات مجموعة من الطلاب دفعة واحدة.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <CheckCircle2 className="size-5 shrink-0 text-primary" />
              <p className="text-foreground">
                تمت إضافة{" "}
                <span className="font-semibold">{result.success_count}</span>{" "}
                طالب بنجاح
                {result.errors_count > 0 ? (
                  <>
                    {" "}
                    - تعذّرت إضافة{" "}
                    <span className="font-semibold text-destructive">
                      {result.errors_count}
                    </span>{" "}
                    صف.
                  </>
                ) : (
                  "."
                )}
                {result.duplicates_count > 0 ? (
                  <>
                    {" "}
                    - تم تجاهل{" "}
                    <span className="font-semibold text-amber-600 dark:text-amber-500">
                      {result.duplicates_count}
                    </span>{" "}
                    اسم مكرر (راجعهم أدناه).
                  </>
                ) : null}
              </p>
            </div>

            {result.errors.length > 0 ? (
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {result.errors.map((err, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                    <p className="text-foreground">
                      {err.national_id ? `(${err.national_id}) - ` : ""}
                      {err.message}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {pendingDuplicates.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Users className="size-4" />
                    أسماء مكررة ({pendingDuplicates.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                      <Checkbox
                        checked={allPendingSelected}
                        onCheckedChange={(checked) =>
                          toggleSelectAll(checked === true)
                        }
                      />
                      تحديد الكل
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        isAddingDuplicates || selectedIndexes.size === 0
                      }
                      onClick={() =>
                        handleAddDuplicates(Array.from(selectedIndexes))
                      }
                    >
                      {isAddingDuplicates ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Plus className="size-4" />
                      )}
                      إضافة المحدد ({selectedIndexes.size})
                    </Button>
                  </div>
                </div>

                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {pendingDuplicates.map(({ duplicate, index }) => (
                    <div
                      key={index}
                      className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs"
                    >
                      <Checkbox
                        className="mt-0.5"
                        checked={selectedIndexes.has(index)}
                        onCheckedChange={(checked) =>
                          toggleSelected(index, checked === true)
                        }
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-foreground">
                            {duplicate.full_name}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-xs"
                            disabled={isAddingDuplicates}
                            onClick={() => handleAddDuplicates([index])}
                          >
                            إضافة
                          </Button>
                        </div>
                        <p className="text-muted-foreground">
                          {duplicate.source === "database"
                            ? "موجود مسبقًا في قاعدة البيانات"
                            : "مكرر داخل نفس الملف"}
                          {" - "}
                          {genderLabels[duplicate.existing.gender] ??
                            duplicate.existing.gender}
                          {duplicate.existing.birth_date
                            ? ` - تاريخ الميلاد: ${duplicate.existing.birth_date}`
                            : ""}
                          {duplicate.existing.school
                            ? ` - المدرسة: ${duplicate.existing.school}`
                            : ""}
                          {duplicate.existing.father_phone
                            ? ` - هاتف الأب: ${duplicate.existing.father_phone}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            <Field data-invalid={!!fileError}>
              <FieldLabel htmlFor="students-import-file">الملف</FieldLabel>
              <Input
                id="students-import-file"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setFileError(null);
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Excel أو CSV - حتى 10 ميجابايت. يجب أن يحتوي الملف على صف
                ترويسة.
              </p>
              {fileError ? (
                <p className="mt-1 text-xs text-destructive">{fileError}</p>
              ) : null}
            </Field>
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
          >
            {result ? "إغلاق" : "إلغاء"}
          </Button>
          {!result ? (
            <Button type="button" disabled={isPending} onClick={handleImport}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UploadCloud className="size-4" />
              )}
              استيراد
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
