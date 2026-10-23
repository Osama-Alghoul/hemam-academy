import { Bug, ChevronDown, LogOut, Menu } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { logoutAction } from "@/app/actions/auth";
import { useUser } from "@/components/user-context";
import { Button } from "@/components/ui/button";
import { BugReportFormDialog } from "@/components/bug-reports/bug-report-form-dialog";

const noopSubscribe = () => () => {};

/**
 * Greeting by the viewer's own clock: the server renders in UTC, so the
 * hour is only read in the browser (the server snapshot is a neutral
 * greeting, swapped right after hydration without a mismatch).
 */
function useGreeting(): string {
  const isMorning = useSyncExternalStore(
    noopSubscribe,
    () => new Date().getHours() < 12,
    () => null,
  );
  if (isMorning === null) {
    return "مرحباً";
  }
  return isMorning ? "صباح الخير" : "مساء الخير";
}

export const AppNav = ({
  setMobileOpen,
}: {
  setMobileOpen: (value: boolean) => void;
}) => {
  const { user } = useUser();
  const greeting = useGreeting();
  const [userDropdown, setUserDropdown] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  // const [notice, setNotice] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-border bg-background/95 px-5 backdrop-blur md:px-9">
      <div className="flex items-center gap-3">
        <button
          aria-label="فتح القائمة"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 hover:bg-muted lg:hidden"
        >
          <Menu className="size-5" />
        </button>
        <div>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString("ar-SA", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">
            {greeting} {user?.name}
          </h1>
        </div>
      </div>
      <div className="flex items-center gap-2 md:gap-5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setBugReportOpen(true)}
        >
          <Bug className="size-4" />
          <span className="hidden md:inline">الإبلاغ عن خلل</span>
        </Button>
        <BugReportFormDialog
          open={bugReportOpen}
          onOpenChange={setBugReportOpen}
        />
        {/* <div className="hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground md:flex">
          <Search className="size-4" />
          <span>ابحث في الأكاديمية...</span>
          <kbd className="mr-4 rounded bg-muted px-1.5 py-0.5 text-[10px]">
            ⌘ K
          </kbd>
        </div>
        <button
          onClick={() => setNotice(!notice)}
          aria-label="الإشعارات"
          className="relative rounded-xl p-2.5 hover:bg-muted"
        >
          <Bell className="size-5 text-muted-foreground" />
          {notice && (
            <span className="absolute right-0 top-0 size-2.5 rounded-full bg-accent" />
          )}
        </button> */}
        <div className="relative">
          <button
            onClick={() => setUserDropdown(!userDropdown)}
            className="flex items-center gap-2 border-r border-border pr-3 hover:opacity-80 transition cursor-pointer"
          >
            <div className="flex size-9 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
              {user?.name ? user.name.charAt(0) : "م"}
            </div>
            <div className="hidden text-right md:block">
              <p className="text-sm font-semibold">
                {user?.name || "مدير النظام"}
              </p>
              <p className="text-xs text-muted-foreground">
                {user?.email || "admin@hemam.org"}
              </p>
            </div>
            <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
          </button>

          {userDropdown && (
            <div className="absolute left-0 top-full mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl z-50 animate-in fade-in slide-in-from-top-2">
              <div className="border-b border-border p-3 text-right">
                <p className="text-sm font-bold text-foreground">
                  {user?.name || "مدير النظام"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.email || "admin@hemam.org"}
                </p>
              </div>
              <form action={logoutAction} className="mt-1">
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 rounded-xl p-2.5 text-xs font-semibold text-destructive hover:bg-destructive/10 transition cursor-pointer"
                >
                  <LogOut className="size-4" />
                  تسجيل الخروج
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
