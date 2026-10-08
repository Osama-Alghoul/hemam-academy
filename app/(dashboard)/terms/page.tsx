import { redirect } from "next/navigation";
import { CalendarRange, Star } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { getCurrentTerm } from "@/lib/api/resources/terms";
import { TermsTab, statusLabels } from "@/components/settings/terms-tab";
import { EducationalStagesTab } from "@/components/settings/educational-stages-tab";
import { Badge } from "@/components/ui/badge";

export default async function TermsPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/terms")!(user)) {
    redirect("/");
  }

  const permissions = user.permissions ?? [];
  // No term may be marked current yet, which 404s - that's a valid state,
  // not an error, so the card is simply omitted.
  const currentTerm = await getCurrentTerm().catch(() => null);

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <p className="mb-2 text-sm font-semibold text-accent">
          إدارة الأكاديمية
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
          الفصول الدراسية
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          عرض قائمة الفصول الدراسية وحالاتها.
        </p>
      </section>

      {currentTerm ? (
        <div className="rounded-2xl border border-accent/30 bg-accent/5 p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-accent">
            <Star className="size-4 fill-accent" />
            الفصل الدراسي الحالي
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <CalendarRange className="size-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-foreground">
                {currentTerm.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {currentTerm.code} · {currentTerm.start_date ?? "-"} -{" "}
                {currentTerm.end_date ?? "-"}
              </p>
            </div>
            <Badge variant="default" className="mr-auto">
              {statusLabels[currentTerm.status] ?? currentTerm.status}
            </Badge>
          </div>
        </div>
      ) : null}

      <TermsTab
        canCreate={permissions.includes("terms.create")}
        canEdit={permissions.includes("terms.edit")}
        canDelete={permissions.includes("terms.delete")}
        canSetCurrent={permissions.includes("terms.set_current")}
      />

      <EducationalStagesTab />
    </main>
  );
}
