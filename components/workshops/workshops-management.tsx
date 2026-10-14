"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { WorkshopsTab } from "./workshops-tab";
import { WorkshopPreparationsTab } from "./workshop-preparations-tab";

export function WorkshopsManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];

  // Each tab hits a BE endpoint gated on its own permission, distinct from
  // the /workshops page guard (workshops.view OR workshop_preparations.view)
  // - hide tabs the viewer can't actually use instead of showing a 403.
  // Sports activities used to have a third tab here too, but it just
  // duplicated /sports-activities once its rows started navigating there -
  // removed in favor of that standalone page being the only place for it.
  const canSeeWorkshops = permissions.includes("workshops.view");
  const canSeePreparations = permissions.includes("workshop_preparations.view");

  const defaultTab = canSeeWorkshops ? "workshops" : "preparations";

  return (
    <Tabs syncKey="tab" defaultValue={defaultTab}>
      <TabsList>
        {canSeeWorkshops ? (
          <TabsTrigger value="workshops">الدورات والورش</TabsTrigger>
        ) : null}
        {canSeePreparations ? (
          <TabsTrigger value="preparations">تحضير الجلسات</TabsTrigger>
        ) : null}
      </TabsList>
      {canSeeWorkshops ? (
        <TabsContent value="workshops" className="mt-5">
          <WorkshopsTab />
        </TabsContent>
      ) : null}
      {canSeePreparations ? (
        <TabsContent value="preparations" className="mt-5">
          <WorkshopPreparationsTab />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
