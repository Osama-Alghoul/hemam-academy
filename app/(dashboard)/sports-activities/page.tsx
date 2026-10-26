import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { SportsActivitiesManagement } from "@/components/sports-activities/sports-activities-management";
import { overseesArea } from "@/lib/roles";

export default async function SportsActivitiesPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/sports-activities")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">
          إدارة الأكاديمية
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الأنشطة الرياضية
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          إدارة الفعاليات والأنشطة الرياضية بالأكاديمية.
        </p>
      </section>
      {/* SportsActivityFormDialog (create + edit) requires picking an
          academic_term_id, sourced from GET /terms which needs terms.view -
          sports_officer holds sports.create/.edit but not terms.view
          (confirmed live), so the dialog's term Select would have no
          options. Require terms.view too instead of exposing a broken
          dialog. */}
      <SportsActivitiesManagement
        canCreate={
          permissions.includes("sports.create") &&
          permissions.includes("terms.view")
        }
        canEdit={
          permissions.includes("sports.edit") &&
          permissions.includes("terms.view")
        }
        canDelete={permissions.includes("sports.delete")}
        // A non-oversight viewer may only edit/delete activities they coach
        // (BE AccessScope); the list is already limited to theirs.
        ownCoachId={overseesArea(user.roles, "sports") ? null : user.id}
      />
    </main>
  );
}
