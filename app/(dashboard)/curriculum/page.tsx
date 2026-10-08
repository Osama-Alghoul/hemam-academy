import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/actions/auth";
import { getRouteGuard } from "@/lib/route-permissions";
import { CurriculumDocumentsManagement } from "@/components/curriculum/curriculum-documents-management";

export default async function CurriculumPage() {
  const user = await getCurrentUser();
  if (!user || !getRouteGuard("/curriculum")!(user)) {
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
          مستودع المنهجية الرقمية
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          الحقائب التربوية ودوسيات التدبر والخطط المعتمدة - المرجع الرسمي
          الموحّد لضبط الجودة وعدم الاجتهاد الفردي.
        </p>
      </section>
      <CurriculumDocumentsManagement
        canManage={permissions.includes("curriculum_documents.manage")}
      />
    </main>
  );
}
