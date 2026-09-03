import { getMyChildren } from "@/lib/api/resources/parents";
import {
  getStudentQuranProfile,
  type QuranStudentProfileResource,
  type StudentResource,
} from "@/lib/api/resources/students";

export interface ChildWithProfile {
  student: StudentResource;
  profile: QuranStudentProfileResource | null;
}

/** A parent's children, each paired with their Quran profile (null if none yet). */
export async function loadChildrenWithProfiles(): Promise<ChildWithProfile[]> {
  const students = await getMyChildren();
  return Promise.all(
    students.map(async (student) => {
      try {
        const profile = await getStudentQuranProfile(student.id);
        return { student, profile };
      } catch {
        return { student, profile: null };
      }
    }),
  );
}
