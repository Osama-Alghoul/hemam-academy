"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { submitBugReport } from "@/lib/api/resources/bug-reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

export interface BugReportFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Reachable from the top nav for every logged-in user, regardless of role -
 * POST /bug-reports needs no special BE permission, just authentication.
 */
export function BugReportFormDialog({
  open,
  onOpenChange,
}: BugReportFormDialogProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pageUrl, setPageUrl] = useState(pathname);

  useEffect(() => {
    if (!open) {
      return;
    }
    setTitle("");
    setDescription("");
    setPageUrl(pathname);
  }, [open, pathname]);

  function handleSubmit() {
    if (!title.trim()) {
      toast.add({ title: "أدخل عنوان مختصر للبلاغ", type: "error" });
      return;
    }
    if (!description.trim()) {
      toast.add({ title: "أدخل تفاصيل المشكلة", type: "error" });
      return;
    }

    startTransition(async () => {
      const result = await submitBugReport({
        title: title.trim(),
        description: description.trim(),
        page_url: pageUrl.trim() || undefined,
      });

      if (!result.success) {
        toast.add({
          title: "تعذر إرسال البلاغ",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: "تم إرسال البلاغ",
        description: result.message ?? "شكرًا لمساعدتك في تحسين النظام.",
        type: "success",
      });
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>الإبلاغ عن خلل أو شكوى</DialogTitle>
          <DialogDescription>
            صف المشكلة التي واجهتك وسيصل بلاغك مباشرة إلى إدارة النظام.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel>عنوان البلاغ</FieldLabel>
            <Input
              placeholder="مثال: خلل في حفظ الحضور بالصفحة"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>تفاصيل المشكلة</FieldLabel>
            <Textarea
              rows={4}
              placeholder="اشرح ما حدث بالتفصيل..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>الصفحة (اختياري)</FieldLabel>
            <Input
              value={pageUrl}
              onChange={(e) => setPageUrl(e.target.value)}
            />
          </Field>
        </FieldGroup>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                جاري الإرسال...
              </>
            ) : (
              "إرسال البلاغ"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
