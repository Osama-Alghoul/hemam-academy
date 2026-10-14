"use client";

import { createContext, useContext, useMemo } from "react";
import { getRouteGuard } from "@/lib/route-permissions";
import { useUser } from "./user-context";

type PermissionKey =
  | "dashboard"
  | "students"
  | "parents"
  | "teachers"
  | "attendance"
  | "quran"
  | "workshops"
  | "sports-activities"
  | "reports"
  | "terms"
  | "users"
  | "settings"
  | "bug-reports"
  | "curriculum"
  | "groups"
  | "points"
  | "announcements";

type PermissionContextValue = {
  can: (permission: PermissionKey) => boolean;
};

const PermissionContext = createContext<PermissionContextValue | null>(null);

export function PermissionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useUser();

  const value = useMemo<PermissionContextValue>(
    () => ({
      // Nav-section keys map 1:1 onto route paths (see sectionRoutes in
      // academy-aside.tsx), so the same lib/route-permissions.ts guards used
      // by middleware.ts and each page.tsx also drive nav-link visibility
      // here - one place to keep in sync with the BE's permission matrix.
      can: (permission) => {
        const guard = getRouteGuard(`/${permission}`);
        if (!guard) {
          return true;
        }
        return guard({ permissions: user?.permissions, roles: user?.roles });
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
  if (!context) {
    throw new Error("usePermission must be used inside PermissionProvider");
  }
  return context;
}

export type { PermissionKey };
