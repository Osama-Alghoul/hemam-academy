"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, Loader2, Plus, Trash2, Users } from "lucide-react";
import type { ActionResponse } from "@/lib/api/types";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

export interface StudentRosterDialogProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loadRoster: () => Promise<StudentResource[]>;
  onAdd: (studentId: number) => Promise<ActionResponse>;
  onRemove: (studentId: number) => Promise<ActionResponse>;
}

export function StudentRosterDialog({
  title,
  open,
  onOpenChange,
  loadRoster,
  onAdd,
  onRemove,
}: StudentRosterDialogProps) {
  const [roster, setRoster] = useState<StudentResource[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allStudents, setAllStudents] = useState<StudentResource[]>([]);
  const [pickedStudentId, setPickedStudentId] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [isAdding, startAdding] = useTransition();

  function load() {
    if (!open) {
      return;
    }
    setError(null);
    setRoster(null);
    loadRoster()
      .then(setRoster)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل قائمة الطلاب.",
        );
      });
  }

  useEffect(load, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listStudents({ per_page: 200 })
      .then((r) => setAllStudents(r.items))
      .catch(() => {
        // add-picker degrades gracefully if this fails
      });
  }, [open]);

  const rosterIds = new Set((roster ?? []).map((s) => s.id));
  const addableStudents = allStudents.filter((s) => !rosterIds.has(s.id));

  function handleAdd() {
    if (!pickedStudentId) {
      return;
    }
    startAdding(async () => {
      const result = await onAdd(Number(pickedStudentId));
      if (!result.success) {
        toast.add({
          title: "تعذر إضافة الطالب",
          description: result.message,
          type: "error",
        });
        return;
      }
      setPickedStudentId("");
      load();
    });
  }

  async function handleRemove(studentId: number) {
    setPendingId(studentId);
    const result = await onRemove(studentId);
    setPendingId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر إزالة الطالب",
        description: result.message,
        type: "error",
      });
      return;
    }
    load();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>طلاب {title}</DialogTitle>
          <DialogDescription>إضافة أو إزالة طلاب من القائمة.</DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
            {error}
          </div>
        ) : !roster ? (
          <div className="space-y-2">
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg" />
          </div>
        ) : roster.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
            <Users className="size-6" />
            لا يوجد طلاب مسجّلون بعد.
          </div>
        ) : (
          <div className="space-y-2">
            {roster.map((student) => (
              <div
                key={student.id}
                className="flex items-center justify-between rounded-lg border border-border p-3"
              >
                <p className="text-sm text-foreground">{student.full_name}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pendingId === student.id}
                  onClick={() => handleRemove(student.id)}
                  aria-label="إزالة"
                >
                  {pendingId === student.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4 text-destructive" />
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2 border-t border-border pt-4">
          <Select
            items={Object.fromEntries(
              addableStudents.map((s) => [String(s.id), s.full_name]),
            )}
            value={pickedStudentId}
            onValueChange={(v) => setPickedStudentId(v ?? "")}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="اختر طالبًا لإضافته" />
            </SelectTrigger>
            <SelectContent>
              {addableStudents.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            disabled={isAdding || !pickedStudentId}
            onClick={handleAdd}
          >
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            إضافة
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
