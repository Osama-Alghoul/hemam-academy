"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import type { ParentResource } from "@/lib/api/resources/parents";
import type { StudentResource } from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { StudentFormDialog } from "./student-form-dialog";

export interface EditStudentButtonProps {
  student: StudentResource;
  parents: ParentResource[];
}

/** "تعديل" trigger + StudentFormDialog for the read-only /students/[id]
 * profile page (a server component) - mirrors ManageRosterButton's pattern
 * for /groups/[id] and /quran/circles/[id]. Refreshes the page on a
 * successful edit so the displayed data reflects the change. */
export function EditStudentButton({
  student,
  parents,
}: EditStudentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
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
