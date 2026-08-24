"use client";

import { createContext, useContext, useMemo, useState } from "react";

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
  role: "admin" | "supervisor" | "teacher";
  setRole: (role: PermissionContextValue["role"]) => void;
  can: (permission: PermissionKey) => boolean;
};

const permissions: Record<PermissionContextValue["role"], PermissionKey[]> = {
  admin: [
    "dashboard",
    "students",
    "teachers",
    "attendance",
    "quran",
    "workshops",
    "reports",
    "users",
    "settings",
  ],
  supervisor: [
    "dashboard",
    "students",
    "teachers",
    "attendance",
    "quran",
    "workshops",
    "reports",
  ],
  teacher: ["dashboard", "students", "attendance", "quran", "workshops"],
};

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function PermissionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [role, setRole] = useState<PermissionContextValue["role"]>("admin");
  const value = useMemo(
    () => ({
      role,
      setRole,
      can: (permission: PermissionKey) =>
        permissions[role].includes(permission),
    }),
    [role],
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
