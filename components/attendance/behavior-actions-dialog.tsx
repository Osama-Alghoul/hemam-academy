"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, ClipboardList, Loader2, Plus } from "lucide-react";
import {
  addBehaviorAction,
  getBehaviorIncident,
  type BehaviorIncidentResource,
} from "@/lib/api/resources/behavior-incidents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useUser } from "@/components/user-context";

export interface BehaviorActionsDialogProps {
  incidentId: number | null;
  onOpenChange: (open: boolean) => void;
}

export function BehaviorActionsDialog({
  incidentId,
  onOpenChange,
}: BehaviorActionsDialogProps) {
  const { user } = useUser();
  const canAddAction = (user?.permissions ?? []).includes(
    "behavior.action_store",
  );
  const [incident, setIncident] = useState<BehaviorIncidentResource | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [actionTaken, setActionTaken] = useState("");
  const [isPending, startTransition] = useTransition();

  function load() {
    if (incidentId === null) {
      return;
    }
    setError(null);
    setIncident(null);
    getBehaviorIncident(incidentId)
      .then(setIncident)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل الإجراءات.");
      });
  }

  useEffect(load, [incidentId]);

  function handleAdd() {
    if (incidentId === null || !actionTaken.trim()) {
      return;
    }
    startTransition(async () => {
      const result = await addBehaviorAction(incidentId, {
        action_taken: actionTaken.trim(),
      });
      if (!result.success) {
        toast.add({
          title: "تعذر إضافة الإجراء",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تمت إضافة الإجراء", type: "success" });
      setActionTaken("");
      load();
    });
  }

  return (
    <Dialog open={incidentId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>الإجراءات المتخذة</DialogTitle>
          <DialogDescription>{incident?.title}</DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
            {error}
          </div>
        ) : !incident ? (
          <div className="space-y-2">
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg" />
          </div>
        ) : (
          <div className="space-y-2">
            {(incident.actions ?? []).length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
                <ClipboardList className="size-6" />
                لا توجد إجراءات مسجلة بعد.
              </div>
            ) : (
              (incident.actions ?? []).map((action) => (
                <div
                  key={action.id}
                  className="rounded-lg border border-border p-3"
                >
                  <p className="text-sm text-foreground">
                    {action.action_taken}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {action.action_date}
                    {action.taken_by_user
                      ? ` - ${action.taken_by_user.name}`
                      : ""}
                  </p>
                  {action.notes ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {action.notes}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        )}

        {canAddAction ? (
          <div className="flex items-end gap-2 border-t border-border pt-4">
            <Field className="flex-1">
              <FieldLabel htmlFor="new-action">إجراء جديد</FieldLabel>
              <Input
                id="new-action"
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="مثال: التواصل مع ولي الأمر"
              />
            </Field>
            <Button
              type="button"
              disabled={isPending || !actionTaken.trim()}
              onClick={handleAdd}
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              إضافة
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
