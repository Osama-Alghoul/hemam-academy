"use client";
import { useState } from "react";
import { AcademyAside } from "../academy-aside";
import { AppNav } from "./nav";
import { PermissionKey, PermissionProvider } from "../permission-context";

export const AppFrame = ({
  children,
  siteAdminUrl,
}: {
  children: React.ReactNode;
  siteAdminUrl: string | null;
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [active, setActive] = useState<PermissionKey>("dashboard");
  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground">
      <PermissionProvider>
        <AcademyAside
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
          active={active}
          setActive={setActive}
          siteAdminUrl={siteAdminUrl}
        />
        {mobileOpen && (
          <button
            aria-label="إغلاق القائمة"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-primary/20 lg:hidden"
          />
        )}
        <div className="lg:pr-72">
          <AppNav setMobileOpen={setMobileOpen} />
          {children}
        </div>
      </PermissionProvider>
    </div>
  );
};
