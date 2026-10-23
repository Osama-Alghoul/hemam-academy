import { Skeleton } from "@/components/ui/skeleton";
import { SectionSkeleton } from "./sections";

/** Shown the moment a student's name is clicked, until the student record arrives. */
export default function Loading() {
  return (
    <main className="mx-auto max-w-375 space-y-7 p-5 md:p-9">
      <section>
        <Skeleton className="mb-3 h-4 w-28" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-32" />
          </div>
        </div>
        <Skeleton className="mt-3 h-4 w-32" />
      </section>
      <SectionSkeleton rows={3} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-2.5 w-full rounded-full" />
          </div>
        ))}
      </div>
      <SectionSkeleton />
    </main>
  );
}
