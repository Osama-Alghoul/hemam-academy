"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import {
  assignStudentsToGroup,
  getGroupStudents,
  removeStudentFromGroup,
} from "@/lib/api/resources/groups";
import {
  assignStudentsToQuranCircle,
  getQuranCircleStudents,
  removeStudentFromQuranCircle,
} from "@/lib/api/resources/quran-circles";
import { Button } from "@/components/ui/button";
import { StudentRosterDialog } from "./student-roster-dialog";

export interface ManageRosterButtonProps {
  kind: "group" | "circle";
  id: number;
  title: string;
}

/** "إضافة طلاب" trigger + StudentRosterDialog, for the read-only /groups/[id]
 * and /quran/circles/[id] detail pages (server components) - lets a
 * groups.assign_students/quran_circles.assign_students holder manage the
 * roster right from the profile instead of only from the list tab's dialog.
 * Refreshes the server page on close so the roster table below reflects any
 * add/remove made inside the dialog. */
export function ManageRosterButton({
  kind,
  id,
  title,
}: ManageRosterButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const loadRoster =
    kind === "group"
      ? () => getGroupStudents(id)
      : () => getQuranCircleStudents(id, 200).then((r) => r.items);
  const onAdd =
    kind === "group"
      ? (studentId: number) => assignStudentsToGroup(id, [studentId])
      : (studentId: number) => assignStudentsToQuranCircle(id, [studentId]);
  const onRemove =
    kind === "group"
      ? (studentId: number) => removeStudentFromGroup(id, studentId)
      : (studentId: number) => removeStudentFromQuranCircle(id, studentId);

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <UserPlus className="size-4" />
        إضافة طلاب
      </Button>
      <StudentRosterDialog
        title={title}
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            router.refresh();
          }
        }}
        loadRoster={loadRoster}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    </>
  );
}
