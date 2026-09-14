"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { rejectQuranPreparation } from "@/lib/api/resources/quran-preparations";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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

export interface RejectQuranPreparationDialogProps {
  preparationId: number | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RejectQuranPreparationDialog({
  preparationId,
  onOpenChange,
  onSuccess,
}: RejectQuranPreparationDialogProps) {
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleReject() {
    if (preparationId === null || !reason.trim()) {
      return;
    }
    startTransition(async () => {
      const result = await rejectQuranPreparation(preparationId, reason.trim());
      if (!result.success) {
        toast.add({
          title: "تعذر رفض التحضير",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تم رفض التحضير", type: "success" });
      setReason("");
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={preparationId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>رفض التحضير القرآني</DialogTitle>
          <DialogDescription>
            يرجى ذكر سبب الرفض ليتم إبلاغ المربي القرآني.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="qprep-rejection-reason">سبب الرفض</FieldLabel>
          <Textarea
            id="qprep-rejection-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending || !reason.trim()}
            onClick={handleReject}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            رفض
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
