"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import {
  updateBugReportStatus,
  type BugReportResource,
  type BugReportStatus,
} from "@/lib/api/resources/bug-reports";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export const bugReportStatusLabels: Record<BugReportStatus, string> = {
  pending: "قيد الانتظار",
  in_progress: "قيد المعالجة والتحقق",
  resolved: "تم حل الخلل",
  closed: "مغلق",
};

export interface UpdateBugReportStatusDialogProps {
  report: BugReportResource | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function UpdateBugReportStatusDialog({
  report,
  onOpenChange,
  onSuccess,
}: UpdateBugReportStatusDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<BugReportStatus>("pending");
  const [adminNotes, setAdminNotes] = useState("");

  useEffect(() => {
    if (report) {
      setStatus(report.status);
      setAdminNotes(report.admin_notes ?? "");
    }
  }, [report]);

  function handleSubmit() {
    if (!report) {
      return;
    }
    startTransition(async () => {
      const result = await updateBugReportStatus(report.id, {
        status,
        admin_notes: adminNotes.trim() || undefined,
      });

      if (!result.success) {
        toast.add({
          title: "تعذر تحديث حالة البلاغ",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم تحديث حالة البلاغ", type: "success" });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={report !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{report?.title}</DialogTitle>
          <DialogDescription>{report?.description}</DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel>الحالة</FieldLabel>
            <Select
              items={bugReportStatusLabels}
              value={status}
              onValueChange={(v) => setStatus(v as BugReportStatus)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(bugReportStatusLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>ملاحظات الإدارة (تصل للمستخدم)</FieldLabel>
            <Textarea
              rows={3}
              placeholder="مثال: تم علاج الخلل بالصفحة بنجاح وشكرًا لتعاونكم"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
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
                جاري الحفظ...
              </>
            ) : (
              "حفظ"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
