"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { updateWorkshopPreparationParentSummary } from "@/lib/api/resources/workshop-preparations";
import { updateQuranPreparationParentSummary } from "@/lib/api/resources/quran-preparations";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { safeAction } from "@/lib/safe-action";
import { toast } from "@/components/ui/toast";

export interface MeetingSummaryTarget {
  kind: "workshop" | "quran";
  preparationId: number;
  /** e.g. "الجلسة 3 - مهارات التواصل", shown under the title. */
  label: string;
  summary: string | null;
}

/**
 * ملخص اللقاء: written after the session, separately from its تحضير, and
 * shown to the parents of the group's/circle's students. Can be edited in any
 * preparation status, approved included.
 */
export function MeetingSummaryDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: MeetingSummaryTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [text, setText] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (target) {
      setText(target.summary ?? "");
    }
  }, [target]);

  function handleSave() {
    if (!target) {
      return;
    }
    const value = text.trim() || null;
    startTransition(async () => {
      const result = await safeAction<unknown>(() =>
        target.kind === "workshop"
          ? updateWorkshopPreparationParentSummary(target.preparationId, value)
          : updateQuranPreparationParentSummary(target.preparationId, value),
      );
      if (!result.success) {
        toast.add({
          title: "تعذر حفظ ملخص اللقاء",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تم حفظ ملخص اللقاء", type: "success" });
      onSuccess();
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={target !== null}
      onOpenChange={onOpenChange}
      disablePointerDismissal
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ملخص اللقاء</DialogTitle>
          <DialogDescription>
            {target?.label}. اختياري، ويظهر لأولياء أمور الطلاب بعد حفظه.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="meeting-summary">ما الذي أخذه الطلاب؟</FieldLabel>
          <Textarea
            id="meeting-summary"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              target?.kind === "quran"
                ? "ما الذي أخذه الطلاب في هذا اللقاء؟"
                : "ما الذي أخذه الطلاب في هذه الجلسة؟"
            }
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
          <Button type="button" disabled={isPending} onClick={handleSave}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            حفظ الملخص
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
