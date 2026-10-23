"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { listParents, type ParentResource } from "@/lib/api/resources/parents";
import type { StudentResource } from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { StudentFormDialog } from "./student-form-dialog";

export interface EditStudentButtonProps {
  student: StudentResource;
  /** students.edit + parents.view: load the parents list for the "ولي الأمر" picker. */
  canPickParents: boolean;
}

/** "تعديل" trigger + StudentFormDialog for the read-only /students/[id]
 * profile page (a server component) - mirrors ManageRosterButton's pattern
 * for /groups/[id] and /quran/circles/[id]. Refreshes the page on a
 * successful edit so the displayed data reflects the change.
 *
 * The parents list (up to 500) is only fetched the first time the dialog
 * opens, not with the page: it was the slowest request on the profile.
 * Until it arrives the picker holds the student's own parent, so the
 * current value still shows its name. */
export function EditStudentButton({
  student,
  canPickParents,
}: EditStudentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [parents, setParents] = useState<ParentResource[]>(
    student.parent ? [student.parent] : [],
  );
  const [parentsRequested, setParentsRequested] = useState(false);

  function handleOpen() {
    setOpen(true);
    if (!canPickParents || parentsRequested) {
      return;
    }
    setParentsRequested(true);
    // 500, not 100 - see the same fix/comment in students-management.tsx.
    listParents({ per_page: 500 })
      .then((r) => setParents(r.items))
      // Picker degrades to "none" + the current parent; retry next open.
      .catch(() => setParentsRequested(false));
  }

  return (
    <>
      <Button variant="outline" onClick={handleOpen}>
        <Pencil className="size-4" />
        تعديل
      </Button>
      <StudentFormDialog
        mode="edit"
        student={student}
        parents={parents}
        open={open}
        onOpenChange={setOpen}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
