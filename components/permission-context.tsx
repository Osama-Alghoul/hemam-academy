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
  students: ["students.manage"],
  teachers: ["users.manage", "users.view"],
  attendance: ["attendance.record"],
  quran: ["courses.manage"],
  workshops: ["courses.manage"],
  reports: ["reports.view"],
  users: ["users.manage"],
  settings: ["system.admin"],
};

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();

  const value = useMemo<PermissionContextValue>(
    () => ({
      can: (permission) => {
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
