"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import {
  updateAttendance,
  type AttendanceResource,
  type AttendanceStatus,
} from "@/lib/api/resources/attendance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

const statusLabels: Record<AttendanceStatus, string> = {
  present: "حاضر",
  absent: "غائب",
  late: "متأخر",
  excused: "معذور",
};

export interface EditAttendanceDialogProps {
  record: AttendanceResource | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditAttendanceDialog({
  record,
  onOpenChange,
  onSuccess,
}: EditAttendanceDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<AttendanceStatus>(
    record?.status ?? "present",
  );
  const [notes, setNotes] = useState(record?.notes ?? "");

  function handleSubmit() {
    if (!record) {
      return;
    }
    startTransition(async () => {
      const result = await updateAttendance(record.id, {
        status,
        notes: notes || null,
      });
      if (!result.success) {
        toast.add({
          title: "تعذر تحديث السجل",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تم تحديث سجل الحضور", type: "success" });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={record !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>تعديل سجل الحضور</DialogTitle>
          <DialogDescription>{record?.student?.full_name}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field>
            <FieldLabel>الحالة</FieldLabel>
            <Select
              items={statusLabels}
              value={status}
              onValueChange={(v) => setStatus(v as AttendanceStatus)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="attendance-notes">ملاحظات</FieldLabel>
            <Input
              id="attendance-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : "حفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
