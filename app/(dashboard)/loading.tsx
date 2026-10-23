import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown inside the dashboard frame (sidebar + top bar stay) while any
 * dashboard page loads, so a click answers right away instead of the old
 * page sitting there until the new one is ready. app/loading.tsx only
 * covers the first load, above this layout. Pages with a shape worth
 * matching (e.g. students/[id]) have their own loading.tsx.
 */
export default function Loading() {
  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section className="space-y-3">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </section>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap gap-3">
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </main>
  );
}
