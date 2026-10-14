import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ReportsView } from "@/components/reports/reports-view";
import { hasStaffRole, reportScope } from "@/lib/roles";

// reports.view itself is near-universal (every role holds it, including
// student/parent), so it can't be used to gate the export button. Excel
// export is role-based instead - admin roles (super_admin, general_manager,
// female_general_manager - same permissions as general_manager, just BE-side
// gender-scoped data, see lib/rbac-labels.ts) and the two supervisory roles
// (educational_supervisor, quran_supervisor).
const EXPORT_ROLES = [
  "super_admin",
  "general_manager",
  "female_general_manager",
  "educational_supervisor",
  "quran_supervisor",
];

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/reports")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];
  const roles = user.roles ?? [];
  const canExport = roles.some((role) => EXPORT_ROLES.includes(role));
  // group_guide / quran_teacher / sports_officer see only their own group /
  // circle / activities (enforced BE-side by AccessScope); an account with
  // several of these roles gets each role's domain.
  const { domains, restricted } = reportScope(roles);

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">
          إدارة الأكاديمية
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          التقارير
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          محرك التقارير اليومية والأسبوعية والفصلية.
        </p>
      </section>
      <ReportsView
        canFilterByGroup={permissions.includes("groups.view")}
        canFilterByCircle={permissions.includes("quran_circles.view")}
        canPickTerm={permissions.includes("terms.view")}
        canExport={canExport}
        canViewFinancial={permissions.includes("financial.view")}
        canViewRepeatedAbsences={hasStaffRole(roles)}
        canOpenStudentProfile={
          permissions.includes("students.view") &&
          permissions.includes("users.view")
        }
        domains={domains}
        restricted={restricted}
      />
    </main>
  );
}
