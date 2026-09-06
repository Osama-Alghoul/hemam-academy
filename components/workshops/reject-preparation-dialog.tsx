"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { rejectWorkshopPreparation } from "@/lib/api/resources/workshop-preparations";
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

export interface RejectPreparationDialogProps {
  preparationId: number | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RejectPreparationDialog({
  preparationId,
  onOpenChange,
  onSuccess,
}: RejectPreparationDialogProps) {
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleReject() {
    if (preparationId === null || !reason.trim()) {
      return;
    }
    startTransition(async () => {
      const result = await rejectWorkshopPreparation(
        preparationId,
        reason.trim(),
      );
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
          <DialogTitle>رفض التحضير</DialogTitle>
          <DialogDescription>
            يرجى ذكر سبب الرفض ليتم إبلاغ من قام بالتحضير.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="rejection-reason">سبب الرفض</FieldLabel>
          <Textarea
            id="rejection-reason"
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
