import { LogOut, ShieldCheck, X } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import type { PermissionKey } from "./permission-context";
import { usePermission } from "./permission-context";
import { navLinks } from "./layout/navLinks";

export const AcademyAside = ({
  mobileOpen,
  setMobileOpen,
  active,
  setActive,
}: {
  mobileOpen: boolean;
  setMobileOpen: (value: boolean) => void;
  active: PermissionKey;
  setActive: (value: PermissionKey) => void;
}) => {
  const { role, setRole, can } = usePermission();
  const visibleNav = navLinks.filter((item) => can(item.key));
  return (
    <aside
      className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col border-l border-border bg-sidebar p-5 shadow-sm transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "translate-x-full"}`}
    >
      <div className="mb-9 flex items-center gap-3">
        <img
          src="/icon.jpeg"
          alt="أكاديمية الصفوة القرآنية"
          className="h-14 w-14 rounded-xl object-cover"
        />
        <div>
          <p className="font-serif text-lg font-bold text-primary">
            أكاديمية الصفوة
          </p>
          <p className="text-xs text-muted-foreground">لتحفيظ القرآن الكريم</p>
        </div>
        <button
          aria-label="إغلاق القائمة"
          onClick={() => setMobileOpen(false)}
          className="mr-auto lg:hidden"
        >
          <X className="size-5" />
        </button>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {visibleNav.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => {
              setActive(key);
              setMobileOpen(false);
            }}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${active === key ? "bg-primary text-primary-foreground shadow-sm" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}
          >
            <Icon className="size-4.5" />
            {label}
          </button>
        ))}
      </nav>
      <div className="space-y-3">
        <div className="rounded-2xl bg-primary/5 p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="size-5 text-accent" />
            <span className="text-xs font-bold text-primary">
              وضع العرض التجريبي
            </span>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            غيّر الدور لرؤية الصلاحيات المختلفة في الواجهة.
          </p>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            className="mt-3 w-full rounded-lg border border-border bg-background px-2 py-2 text-xs"
          >
            <option value="admin">مدير النظام</option>
            <option value="supervisor">مشرف أكاديمي</option>
            <option value="teacher">معلم</option>
          </select>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs font-bold text-destructive transition hover:bg-destructive/10"
          >
            <LogOut className="size-4" />
            تسجيل الخروج
          </button>
        </form>
      </div>
    </aside>
  );
};
