"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { updateAnnouncementExpiry } from "@/lib/api/resources/announcements";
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

export interface RepublishAnnouncementDialogProps {
  announcementId: number | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RepublishAnnouncementDialog({
  announcementId,
  onOpenChange,
  onSuccess,
}: RepublishAnnouncementDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [expiresAt, setExpiresAt] = useState("");

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setExpiresAt("");
    }
    onOpenChange(nextOpen);
  }

  function handleConfirm() {
    if (!announcementId) {
      return;
    }
    startTransition(async () => {
      const result = await updateAnnouncementExpiry(
        announcementId,
        expiresAt ? new Date(expiresAt).toISOString() : null,
      );
      if (!result.success) {
        toast.add({
          title: "تعذر إعادة نشر الإعلان",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تمت إعادة نشر الإعلان", type: "success" });
      handleClose(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={announcementId !== null} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>إعادة نشر الإعلان</DialogTitle>
          <DialogDescription>
            يظهر الإعلان من جديد في الصفحة الرئيسية. اترك تاريخ الانتهاء
            فارغًا ليبقى بلا انتهاء، أو حدّد تاريخًا جديدًا.
          </DialogDescription>
        </DialogHeader>

        <Field>
          <FieldLabel htmlFor="republish-expires">
            تاريخ الانتهاء الجديد (اختياري)
          </FieldLabel>
          <Input
            id="republish-expires"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </Field>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
          >
            إلغاء
          </Button>
          <Button type="button" disabled={isPending} onClick={handleConfirm}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            إعادة النشر
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
