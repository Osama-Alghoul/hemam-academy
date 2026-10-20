"use client";

import { History } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown at the top of a form that reopened with an unsaved draft (lib/form-draft.ts). */
export function DraftRestoredNotice({ onDiscard }: { onDiscard: () => void }) {
  return (
    <div className="mb-3 flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
      <History className="size-4 shrink-0 text-primary" />
      <p className="flex-1">تمت استعادة ما كتبته سابقًا ولم يُحفظ بعد.</p>
      <Button type="button" size="sm" variant="ghost" onClick={onDiscard}>
        تجاهل المسودة
      </Button>
    </div>
  );
}
