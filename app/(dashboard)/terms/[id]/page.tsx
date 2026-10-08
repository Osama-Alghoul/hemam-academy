import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getTerm } from "@/lib/api/resources/terms";
import { statusLabels } from "@/components/settings/terms-tab";
import { Badge } from "@/components/ui/badge";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

export default async function TermDetailPage({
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
  // Same audience as the terms list - GET /terms/{term} needs the same
  // terms.view permission as GET /terms.
  if (!user || !getRouteGuard("/terms")!(user)) {
    redirect("/");
  }

  let term;
  try {
    term = await getTerm(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Link
          href="/terms"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى الفصول الدراسية
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {term.name}
          </h2>
          {term.is_current ? (
            <Badge variant="default">
              <Star className="size-3.5 fill-current" />
              الفصل الحالي
            </Badge>
          ) : (
            <Badge variant="outline">
              {statusLabels[term.status] ?? term.status}
            </Badge>
          )}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          تفاصيل الفصل الدراسي
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">بيانات الفصل</h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="الرمز" value={term.code} />
          <Field
            label="الحالة"
            value={statusLabels[term.status] ?? term.status}
          />
          <Field label="تاريخ البداية" value={term.start_date ?? "-"} />
          <Field label="تاريخ النهاية" value={term.end_date ?? "-"} />
          <Field label="عدد الجلسات" value={String(term.total_sessions)} />
          {term.enrollments_count !== undefined ? (
            <Field
              label="عدد التسجيلات"
              value={String(term.enrollments_count)}
            />
          ) : null}
          {term.default_subscription_fee !== undefined ? (
            <Field
              label="الاشتراك الافتراضي"
              value={
                term.default_subscription_fee != null
                  ? `${term.default_subscription_fee}`
                  : "-"
              }
            />
          ) : null}
          <Field
            label="تاريخ الإنشاء"
            value={
              term.created_at
                ? new Date(term.created_at).toLocaleDateString("ar")
                : "-"
            }
          />
        </dl>
      </div>
    </main>
  );
}
