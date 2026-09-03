import { ShieldCheck } from "lucide-react";
import type { UserResource } from "@/lib/auth";
import { permissionLabels, roleLabels } from "@/lib/rbac-labels";
import { Badge } from "@/components/ui/badge";

export interface GenericDashboardProps {
  user: UserResource;
}

/**
 * Fallback for roles with no dedicated dashboard (group_guide, sports_officer,
 * student, ...) — there's no self-scoped API endpoint for their own group/
 * activity/record yet, so this shows only what's real: who they are and what
 * they're permitted to do, instead of fabricated stats.
 */
export function GenericDashboard({ user }: GenericDashboardProps) {
  const roleLabel = user.roles[0] ? (roleLabels[user.roles[0]] ?? user.roles[0]) : null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-primary/10 p-3 text-primary">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <p className="font-bold text-primary">{user.name}</p>
            <p className="text-sm text-muted-foreground">{roleLabel ?? user.email}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 font-bold text-primary">الصلاحيات المتاحة لك</h3>
        {user.permissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا توجد صلاحيات مرتبطة بحسابك حاليًا.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {user.permissions.map((permission) => (
              <Badge key={permission} variant="outline">
                {permissionLabels[permission] ?? permission}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
