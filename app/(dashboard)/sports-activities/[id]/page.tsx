import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getSportsActivity } from "@/lib/api/resources/sports-activities";
import {
  genderLabels,
  statusLabels,
} from "@/components/sports-activities/sports-activities-management";
import { SportsActivityWorkspace } from "@/components/sports-activities/sports-activity-workspace";
import { Badge } from "@/components/ui/badge";
import { overseesArea } from "@/lib/roles";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

export default async function SportsActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const user = await getCurrentUser();
  // Same audience as the list - GET /sports-activities/{id} needs the same
  // sports.view permission as GET /sports-activities.
  if (!user || !getRouteGuard("/sports-activities")!(user)) {
    redirect("/");
  }

  let activity;
  try {
    activity = await getSportsActivity(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const permissions = user.permissions ?? [];
  // A non-oversight viewer (sports_officer) may only prepare/evaluate the
  // activities they coach (BE AccessScope); a parent only views.
  const ownsActivity =
    overseesArea(user.roles, "sports") || activity.coach_id === user.id;
  const canPrepare = ownsActivity && permissions.includes("sports.prepare");
  const canEvaluate = ownsActivity && permissions.includes("sports.evaluate");

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/sports-activities"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الأنشطة الرياضية
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {activity.title}
          </h2>
          <Badge
            variant={activity.status === "completed" ? "default" : "outline"}
          >
            {statusLabels[activity.status] ?? activity.status}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          تفاصيل النشاط الرياضي
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">
          بيانات النشاط
        </h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="الفصل الدراسي"
            value={activity.academic_term?.name ?? "-"}
          />
          <Field label="نوع النشاط" value={activity.activity_type || "-"} />
          <Field
            label="الجنس"
            value={genderLabels[activity.gender] ?? activity.gender}
          />
          <Field label="التاريخ" value={activity.activity_date} />
          <Field
            label="الوقت"
            value={
              activity.start_time
                ? `${activity.start_time}${activity.end_time ? ` - ${activity.end_time}` : ""}`
                : "-"
            }
          />
          <Field
            label="المجموعة"
            value={activity.group_name ?? "عام (بلا مجموعة محددة)"}
          />
          <Field label="المكان" value={activity.location ?? "-"} />
          <Field label="المدرّب" value={activity.coach?.name ?? "-"} />
        </dl>
        {activity.description ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">الوصف</p>
            <p className="mt-1 text-sm text-foreground">
              {activity.description}
            </p>
          </div>
        ) : null}
      </div>

      <SportsActivityWorkspace
        activityId={id}
        initialActivity={activity}
        canPrepare={canPrepare}
        canEvaluate={canEvaluate}
      />
    </main>
  );
}
