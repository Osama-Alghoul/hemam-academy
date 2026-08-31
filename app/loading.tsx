import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground">
      {/* Sidebar Skeleton (Visible on Desktop) */}
      <aside className="fixed inset-y-0 right-0 z-40 hidden lg:flex w-72 flex-col border-l border-border bg-sidebar p-5 shadow-sm">
        {/* Logo & Brand */}
        <div className="mb-9 flex items-center gap-3">
          <Skeleton className="h-14 w-14 rounded-xl shrink-0" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex flex-1 flex-col gap-1">
          {[
            { w: "w-24", active: true },
            { w: "w-16", active: false },
            { w: "w-20", active: false },
            { w: "w-28", active: false },
            { w: "w-28", active: false },
            { w: "w-28", active: false },
            { w: "w-20", active: false },
            { w: "w-36", active: false },
            { w: "w-20", active: false },
          ].map((item, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 ${
                item.active ? "bg-primary/10" : ""
              }`}
            >
              <Skeleton className="size-4.5 rounded-md shrink-0" />
              <Skeleton className={`h-4 ${item.w}`} />
            </div>
          ))}
        </div>

        {/* Bottom Panel */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-primary/5 p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <Skeleton className="size-5 rounded-md shrink-0" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-9 w-full rounded-lg mt-3" />
          </div>
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pr-72">
        {/* Header Skeleton */}
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-border bg-background/95 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-lg lg:hidden" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-6 w-44 md:h-7" />
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-5">
            <Skeleton className="hidden md:block h-10 w-60 rounded-xl" />
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex items-center gap-2 border-r border-border pr-3">
              <Skeleton className="size-9 rounded-full shrink-0" />
              <div className="hidden md:flex flex-col gap-1 text-right">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Main Content Skeleton */}
        <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
          {/* Welcome / Section Title */}
          <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-40 md:h-9" />
              <Skeleton className="h-4 w-56 md:w-72" />
            </div>
            <Skeleton className="h-11 w-36 rounded-xl shrink-0" />
          </section>

          {/* Quick Stats Grid */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-8 w-16" />
                  </div>
                  <Skeleton className="size-11 rounded-xl shrink-0" />
                </div>
                <Skeleton className="h-3.5 w-28 rounded-md mt-4" />
              </div>
            ))}
          </section>

          {/* Chart and Session Cards */}
          <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
            {/* Weekly Attendance Bar Chart Skeleton */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6 flex flex-col justify-between">
              <div className="mb-6 flex items-center justify-between">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-3.5 w-40" />
                </div>
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="flex h-52 items-end justify-between gap-2 px-2">
                {[68, 84, 76, 90, 70, 80, 86].map((h, i) => (
                  <div
                    key={i}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <Skeleton className="h-3 w-6" />
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-muted animate-pulse"
                      style={{ height: `${h}%` }}
                    />
                    <Skeleton className="h-3 w-8" />
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Quran Sessions Skeleton */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
                <Skeleton className="size-5 rounded-md" />
              </div>
              <div className="space-y-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-4 w-8" />
                    </div>
                    <Skeleton className="h-2 w-full rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bottom Cards Section */}
          <section className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-4 w-60" />
                </div>
                <Skeleton className="h-10 w-32 rounded-xl shrink-0" />
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-12" />
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-4 w-28 mt-2" />
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
