import Link from "next/link";
import { Presentation } from "lucide-react";
import type { WorkshopResource } from "@/lib/api/resources/workshops";
import { workshopGroupNames } from "@/lib/workshops";
import { PresenterPreparationButton } from "@/components/workshops/presenter-preparation-dialog";

/**
 * "ورشاتي": the workshops the viewer presents (GET /workshops/my). A
 * presenter is often not the group's guide and may hold no workshops.view,
 * so everything they need is shown inline; the title links to the full
 * page only for viewers who can open it. Renders nothing when empty.
 */
export function MyWorkshopsCard({
  workshops,
  canOpen,
  userId,
}: {
  workshops: WorkshopResource[];
  canOpen: boolean;
  userId: number;
}) {
  if (workshops.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Presentation className="size-6" />
        </div>
        <div>
          <h3 className="font-bold text-primary">ورشاتي</h3>
          <p className="text-sm text-muted-foreground">
            الدورات والورش التي تقدّمها.
          </p>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {workshops.map((workshop) => (
          <li
            key={workshop.id}
            className="space-y-1 rounded-xl border border-border p-4"
          >
            {canOpen ? (
              <Link
                href={`/workshops/${workshop.id}`}
                className="font-semibold text-foreground hover:text-primary hover:underline"
              >
                {workshop.name}
              </Link>
            ) : (
              <p className="font-semibold text-foreground">{workshop.name}</p>
            )}
            {workshop.topic ? (
              <p className="text-sm text-muted-foreground">{workshop.topic}</p>
            ) : null}
            <p className="text-sm text-muted-foreground">
              المجموعات: {workshopGroupNames(workshop) ?? "عامة"}
            </p>
            {workshop.start_time ? (
              <p className="text-sm text-muted-foreground">
                الوقت: {workshop.start_time}
                {workshop.end_time ? ` - ${workshop.end_time}` : ""}
              </p>
            ) : null}
            <PresenterPreparationButton
              workshopId={workshop.id}
              initialStatus={
                workshop.presenters?.find((p) => p.id === userId)?.preparation
                  ?.status ?? null
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
