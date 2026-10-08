import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { ApiError } from "@/lib/api/http";
import { getUser } from "@/lib/api/resources/users";
import { roleLabels, permissionLabels } from "@/lib/rbac-labels";
import { Badge } from "@/components/ui/badge";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const currentUser = await getCurrentUser();
  // GET /users/{id} needs users.view - see lib/route-permissions.ts.
  if (!currentUser || !getRouteGuard(`/users/${id}`)!(currentUser)) {
    redirect("/");
  }

  let profileUser;
  try {
    profileUser = await getUser(id);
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
          href="/users"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowRight className="size-4" />
          العودة إلى المستخدمين
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">
            {profileUser.name}
          </h2>
          <Badge variant={profileUser.is_active ? "default" : "outline"}>
            {profileUser.is_active ? "نشط" : "موقوف"}
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">بروفايل المستخدم</p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">البيانات</h3>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="البريد الإلكتروني" value={profileUser.email} />
          <Field label="الجوال" value={profileUser.phone ?? "-"} />
          <Field
            label="تاريخ الإنشاء"
            value={
              profileUser.created_at
                ? new Date(profileUser.created_at).toLocaleDateString("ar")
                : "-"
            }
          />
        </dl>
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
            الأدوار
          </p>
          <div className="flex flex-wrap gap-1.5">
            {profileUser.roles.length === 0 ? (
              <span className="text-sm text-muted-foreground">-</span>
            ) : (
              profileUser.roles.map((role) => (
                <Badge key={role} variant="outline">
                  {roleLabels[role] ?? role}
                </Badge>
              ))
            )}
          </div>
        </div>
      </div>

      {profileUser.quran_circle ||
      profileUser.group ||
      profileUser.student_profile ? (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold text-foreground">
            الحلقة القرآنية والمجموعة التربوية
          </h3>
          {profileUser.quran_circle || profileUser.group ? (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field
                label="الحلقة القرآنية (يشرف عليها)"
                value={profileUser.quran_circle_name ?? "-"}
              />
              <Field
                label="المجموعة التربوية (يشرف عليها)"
                value={profileUser.group_name ?? "-"}
              />
            </dl>
          ) : null}
          {profileUser.student_profile ? (
            <dl
              className={
                profileUser.quran_circle || profileUser.group
                  ? "mt-4 grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3"
                  : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              <Field
                label="الحلقة القرآنية (كطالب)"
                value={profileUser.student_profile.quran_circle_name ?? "-"}
              />
              <Field
                label="المجموعة التربوية (كطالب)"
                value={profileUser.student_profile.group_name ?? "-"}
              />
            </dl>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="size-4 text-muted-foreground" />
          <h3 className="text-lg font-bold text-foreground">
            الصلاحيات ({profileUser.permissions.length})
          </h3>
        </div>
        {profileUser.permissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            لا يملك هذا المستخدم أي صلاحيات حاليًا.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {profileUser.permissions.map((permission) => (
              <Badge key={permission} variant="outline">
                {permissionLabels[permission] ?? permission}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
