"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import {
  importStudents,
  type BulkImportResult,
} from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

  function reset() {
    setFile(null);
    setFileError(null);
    setResult(null);
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset();
      // A prior successful (even partially) import may have added students —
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

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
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
                تمت إضافة <span className="font-semibold">{result.success_count}</span> طالب
                بنجاح
                {result.errors_count > 0 ? (
                  <>
                    {" "}
                    — تعذّرت إضافة{" "}
                    <span className="font-semibold text-destructive">
                      {result.errors_count}
                    </span>{" "}
                    صف.
                  </>
                ) : (
                  "."
                )}
              </p>
            </div>

            {result.errors.length > 0 ? (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {result.errors.map((err, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                    <p className="text-foreground">
                      {err.national_id ? `(${err.national_id}) — ` : ""}
                      {err.message}
                    </p>
                  </div>
                ))}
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
                Excel أو CSV — حتى 10 ميجابايت. يجب أن يحتوي الملف على صف ترويسة.
              </p>
              {fileError ? (
                <p className="mt-1 text-xs text-destructive">{fileError}</p>
              ) : null}
            </Field>
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button type="button" variant="outline" onClick={() => handleClose(false)}>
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
