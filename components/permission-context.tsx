"use client";

import { createContext, useContext, useMemo } from "react";
import { useUser } from "./user-context";

type PermissionKey =
  | "dashboard"
  | "students"
  | "teachers"
  | "attendance"
  | "quran"
  | "workshops"
  | "reports"
  | "users"
  | "settings";

type PermissionContextValue = {
  can: (permission: PermissionKey) => boolean;
};

// The real RBAC model (confirmed live against /system/permissions-matrix) has
// 11 domain permission strings, not these nav-section keys — this map is the
// only place that translates between the two. A section with no entry (e.g.
// "dashboard") is always visible to any authenticated user.
const requiredPermissions: Partial<Record<PermissionKey, string[]>> = {
  // students.manage covers managers; parent.children.view covers parents
  // viewing their own children (/students branches per role, see
  // app/(dashboard)/students/page.tsx).
  students: ["students.manage", "parent.children.view"],
  attendance: ["attendance.record"],
  quran: ["courses.manage"],
  workshops: ["courses.manage"],
  // reports.view is "Yes" for every single role in the live matrix (including
  // student/parent), so it can't be what gates this page — it's a full
  // enrollment-management CRUD screen. Gate on students.manage instead, same
  // as who's allowed to manage the students the enrollments belong to.
  reports: ["students.manage"],
  users: ["users.manage"],
  settings: ["system.admin"],
};

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();

  const value = useMemo<PermissionContextValue>(
    () => ({
      can: (permission) => {
        // quran_teacher has no dedicated permission string for "can see own
        // circle's roster" in the 11-permission matrix — checking the role
        // directly for this one case (/students' teacher branch).
        if (permission === "students" && user?.roles?.includes("quran_teacher")) {
          return true;
        }
        // /teachers is a read-only, role-filtered view of the Users page.
        // It only makes sense for roles that can see users.view but can't
        // reach the full /users management page (which needs users.manage):
        // educational_supervisor and quran_supervisor. Anyone who already
        // holds users.manage (super_admin, general_manager) has the exact
        // same data one click away in /users, so hide the duplicate there.
        if (permission === "teachers") {
          return (
            !!user?.permissions?.includes("users.view") &&
            !user?.permissions?.includes("users.manage")
          );
        }
        const required = requiredPermissions[permission];
        if (!required) return true;
        return required.some((p) => user?.permissions?.includes(p));
      },
    }),
    [user],
  );

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermission() {
  const context = useContext(PermissionContext);
  if (!context)
    throw new Error("usePermission must be used inside PermissionProvider");
  return context;
}

export type { PermissionKey };
