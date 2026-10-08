"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, FileDown, KeyRound, Loader2 } from "lucide-react";
import { bulkCreateParentAccounts } from "@/lib/api/resources/parents";
import { bulkCreateStudentAccounts } from "@/lib/api/resources/students";
import { downloadXlsWorkbook } from "@/lib/export-xls";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";

export interface BulkCreateAccountsDialogProps {
  kind: "student" | "parent";
  /** Specific ids (e.g. the current selection) - omit to create accounts
   * for every student/parent that doesn't have one yet. */
  ids?: number[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the dialog is closed after a successful creation, so the
   * caller can refetch its list. */
  onSuccess: () => void;
}

interface CreatedRow {
  name: string;
  email: string;
  password: string;
}

export function BulkCreateAccountsDialog({
  kind,
  ids,
  open,
  onOpenChange,
  onSuccess,
}: BulkCreateAccountsDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [succeeded, setSucceeded] = useState(false);
  const [accounts, setAccounts] = useState<CreatedRow[]>([]);

  function handleCreate() {
    startTransition(async () => {
      const result =
        kind === "student"
          ? await bulkCreateStudentAccounts(ids)
          : await bulkCreateParentAccounts(ids);

      if (!result.success) {
        toast.add({
          title: "تعذر إنشاء الحسابات",
          description: result.message,
          type: "error",
        });
        return;
      }

      setAccounts(result.data?.accounts ?? []);
      setSucceeded(true);
    });
  }

  function handleDownload() {
    downloadXlsWorkbook(
      kind === "student" ? "حسابات-الطلاب" : "حسابات-اولياء-الامور",
      [
        {
          name: "الحسابات",
          rows: [
            ["الاسم", "البريد الإلكتروني", "كلمة المرور"],
            ...accounts.map((a) => [a.name, a.email, a.password]),
          ],
        },
      ],
    );
  }

  function handleClose(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      if (succeeded) {
        onSuccess();
      }
      setTimeout(() => {
        setSucceeded(false);
        setAccounts([]);
      }, 200);
    }
  }

  const targetLabel =
    kind === "student"
      ? ids
        ? `${ids.length} طالب محدد`
        : "كل الطلاب الذين لا يملكون حسابًا بعد"
      : ids
        ? `${ids.length} ولي أمر محدد`
        : "كل أولياء الأمور الذين لا يملكون حسابًا بعد";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-sm">
        {!succeeded ? (
          <>
            <DialogHeader>
              <DialogTitle>إنشاء حسابات دخول</DialogTitle>
              <DialogDescription>
                سيتم إنشاء حسابات لـ {targetLabel}.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p>
                ستحصل بعد الإنشاء على ملف Excel يحوي البريد الإلكتروني وكلمة
                المرور لكل حساب - يجب حفظه فورًا، فكلمات المرور تُخزَّن مشفّرة
                ولا يمكن استرجاعها لاحقًا.
              </p>
            </div>
            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
              >
                إلغاء
              </Button>
              <Button type="button" disabled={isPending} onClick={handleCreate}>
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                إنشاء الحسابات
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>تم إنشاء {accounts.length} حساب</DialogTitle>
              <DialogDescription>
                نزّل الملف الآن ودوّن كلمات المرور - لن تظهر مرة أخرى.
              </DialogDescription>
            </DialogHeader>
            <Button type="button" variant="outline" onClick={handleDownload}>
              <FileDown className="size-4" />
              تنزيل ملف Excel
            </Button>
            <DialogFooter className="mt-2">
              <Button type="button" onClick={() => handleClose(false)}>
                تم الحفظ، إغلاق
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
