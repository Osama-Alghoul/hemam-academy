"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { createParentAccount } from "@/lib/api/resources/parents";
import { createStudentAccount } from "@/lib/api/resources/students";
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
import { toast } from "@/components/ui/toast";

export interface CreateAccountDialogProps {
  kind: "student" | "parent";
  id: number;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the dialog is closed after a successful creation, so the
   * caller can refetch its list (the "له حساب" badge won't update itself). */
  onSuccess: () => void;
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.add({ title: "تعذر النسخ", type: "error" });
    }
  }

  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-muted-foreground">
        {label}
      </p>
      <div className="flex items-center gap-2">
        <Input readOnly value={value} className="font-mono" dir="ltr" />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="size-4 text-primary" />
          ) : (
            <Copy className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}

export function CreateAccountDialog({
  kind,
  id,
  name,
  open,
  onOpenChange,
  onSuccess,
}: CreateAccountDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [succeeded, setSucceeded] = useState(false);
  const [account, setAccount] = useState<{
    email: string;
    password: string;
  } | null>(null);

  function handleCreate() {
    startTransition(async () => {
      const result =
        kind === "student"
          ? await createStudentAccount(id)
          : await createParentAccount(id);

      if (!result.success) {
        toast.add({
          title: "تعذر إنشاء الحساب",
          description: result.message,
          type: "error",
        });
        return;
      }

      if (result.data) {
        setAccount({
          email: result.data.email,
          password: result.data.password,
        });
      }
      setSucceeded(true);
    });
  }

  function handleClose(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      if (succeeded) {
        onSuccess();
      }
      // Reset for next open - after a tick so the dialog's exit animation
      // doesn't flash the confirm view before it's fully closed.
      setTimeout(() => {
        setSucceeded(false);
        setAccount(null);
      }, 200);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-sm">
        {!succeeded ? (
          <>
            <DialogHeader>
              <DialogTitle>إنشاء حساب دخول</DialogTitle>
              <DialogDescription>
                إنشاء حساب دخول لـ &quot;{name}&quot;.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p>
                بعد الإنشاء ستظهر كلمة المرور{" "}
                <span className="font-semibold">مرة واحدة فقط</span> - يجب
                تدوينها فورًا، فهي تُخزَّن مشفّرة ولا يمكن استرجاعها لاحقًا.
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
                إنشاء الحساب
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>تم إنشاء الحساب</DialogTitle>
              <DialogDescription>
                دوّن كلمة المرور الآن - لن تظهر مرة أخرى بعد إغلاق هذه النافذة.
              </DialogDescription>
            </DialogHeader>
            {account ? (
              <div className="space-y-3">
                <CopyField label="البريد الإلكتروني" value={account.email} />
                <CopyField label="كلمة المرور" value={account.password} />
              </div>
            ) : null}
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
