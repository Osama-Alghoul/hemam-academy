import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getWorkshop } from "@/lib/api/resources/workshops";
import {
  listWorkshopPreparations,
  type WorkshopPreparationResource,
} from "@/lib/api/resources/workshop-preparations";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { workshopGroupNames, workshopPresenterLabel } from "@/lib/workshops";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

const statusLabels: Record<string, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

export default async function WorkshopDetailPage({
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
  // GET /workshops/{id} needs workshops.view - see lib/route-permissions.ts.
  if (!user || !getRouteGuard(`/workshops/${id}`)!(user)) {
    redirect("/");
  }

  let workshop;
  try {
    workshop = await getWorkshop(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  // GET /workshop-preparations needs workshop_preparations.view - a
  // narrower permission than workshops.view, so this section only fetches
  // (and renders) for viewers who actually hold it.
  const permissions = user.permissions ?? [];
  const canViewPreparations = permissions.includes(
    "workshop_preparations.view",
  );
  const preparations: WorkshopPreparationResource[] = canViewPreparations
    ? await listWorkshopPreparations({ workshop_id: id, per_page: 50 })
        .then((r) => r.items)
        .catch(() => [])
    : [];

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/workshops"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الدورات والورش
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {workshop.name}
          </h2>
          <Badge variant={workshop.is_active ? "default" : "outline"}>
            {workshop.is_active ? "مفعّلة" : "معطّلة"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">تفاصيل الدورة</p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">
          بيانات الدورة
        </h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="الموضوع" value={workshop.topic ?? "-"} />
          <Field
            label="الفئة المستهدفة"
            value={workshop.target_stage_label ?? workshop.target_stage}
          />
          <Field
            label="الوقت"
            value={
              workshop.start_time
                ? `${workshop.start_time}${workshop.end_time ? ` - ${workshop.end_time}` : ""}`
                : "-"
            }
          />
          <Field
            label="المجموعات"
            value={workshopGroupNames(workshop) ?? "عام (بلا مجموعة محددة)"}
          />
          <Field
            label="المعلّمون"
            value={workshopPresenterLabel(workshop) ?? "-"}
          />
          <Field
            label="تاريخ الإنشاء"
            value={
              workshop.created_at
                ? new Date(workshop.created_at).toLocaleDateString("ar")
                : "-"
            }
          />
        </dl>
        {workshop.description ? (
          <div className="mt-4">
            <p className="text-xs font-semibold text-muted-foreground">الوصف</p>
            <p className="mt-1 text-sm text-foreground">
              {workshop.description}
            </p>
          </div>
        ) : null}
      </div>

      {(workshop.presenters ?? []).length > 0 ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-1 text-lg font-bold text-foreground">
            تحضير المعلّمين
          </h3>
          <p className="mb-4 text-sm text-muted-foreground">
            كل معلّم في الورشة يرفع تحضيره الخاص.
          </p>
          <ul className="divide-y divide-border">
            {workshop.presenters!.map((presenter) => (
              <li
                key={presenter.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="text-foreground">{presenter.name}</span>
                {presenter.preparation ? (
                  <Badge
                    variant={
                      presenter.preparation.status === "approved"
                        ? "default"
                        : "outline"
                    }
                  >
                    {statusLabels[presenter.preparation.status] ??
                      presenter.preparation.status}
                  </Badge>
                ) : (
                  <Badge variant="destructive">لم يُرفع بعد</Badge>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {canViewPreparations ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center gap-2 border-b border-border p-4">
            <ClipboardList className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">
              جلسات التحضير ({preparations.length})
            </h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الجلسة</TableHead>
                <TableHead>المجموعة</TableHead>
                <TableHead>التاريخ</TableHead>
                <TableHead>الموضوع</TableHead>
                <TableHead>الحالة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {preparations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center">
                    <p className="text-sm text-muted-foreground">
                      لا يوجد جلسات تحضير مرتبطة بهذه الدورة بعد.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                preparations.map((prep) => (
                  <TableRow key={prep.id}>
                    <TableCell>{prep.session_number ?? "-"}</TableCell>
                    <TableCell>
                      {prep.is_presenter_preparation
                        ? `تحضير المعلّم: ${prep.prepared_by_user?.name ?? "-"}`
                        : (prep.group?.name ?? `#${prep.group_id}`)}
                    </TableCell>
                    <TableCell>{prep.date}</TableCell>
                    <TableCell className="whitespace-normal">
                      {prep.topic}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          prep.status === "approved" ? "default" : "outline"
                        }
                      >
                        {statusLabels[prep.status] ?? prep.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </main>
  );
}
