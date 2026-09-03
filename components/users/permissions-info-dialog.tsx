"use client";

import { useMemo } from "react";
import type { RoleResource } from "@/lib/api/resources/roles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export interface PermissionsInfoDialogProps {
  roles: RoleResource[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PermissionsInfoDialog({
  roles,
  open,
  onOpenChange,
}: PermissionsInfoDialogProps) {
  const permissions = useMemo(() => {
    const byName = new Map<string, { label: string; roleLabels: string[] }>();
    for (const role of roles) {
      for (const permission of role.permissions ?? []) {
        const entry = byName.get(permission.name) ?? {
          label: permission.label,
          roleLabels: [],
        };
        entry.roleLabels.push(role.label);
        byName.set(permission.name, entry);
      }
    }
    return Array.from(byName.entries()).map(([name, value]) => ({
      name,
      ...value,
    }));
  }, [roles]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>شرح الصلاحيات</DialogTitle>
          <DialogDescription>
            الصلاحيات المتاحة في النظام، وما يمنحه كل منها، والأدوار التي تملكها.
          </DialogDescription>
        </DialogHeader>

        {permissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            تعذر تحميل قائمة الصلاحيات.
          </p>
        ) : (
          <div className="space-y-3">
            {permissions.map((permission) => (
              <div
                key={permission.name}
                className="rounded-lg border border-border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {permission.label}
                  </p>
                  <code className="text-xs text-muted-foreground">
                    {permission.name}
                  </code>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {permission.roleLabels.map((roleLabel) => (
                    <Badge key={roleLabel} variant="outline">
                      {roleLabel}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
