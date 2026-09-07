"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { WorkshopsTab } from "./workshops-tab";
import { WorkshopPreparationsTab } from "./workshop-preparations-tab";
import { SportsActivitiesTab } from "./sports-activities-tab";

export function WorkshopsManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];

  // Each tab hits a BE endpoint gated on its own permission, distinct from
  // the /workshops page guard (workshops.view OR workshop_preparations.view
  // OR sports.create) — sports_officer, for example, qualifies for the page
  // via sports.create but holds neither workshops.view nor
  // workshop_preparations.view, so those two tabs would otherwise 403. Hide
  // tabs the viewer can't actually use instead of showing that error.
  const canSeeWorkshops = permissions.includes("workshops.view");
  const canSeePreparations = permissions.includes("workshop_preparations.view");
  const canSeeSports = permissions.includes("sports.view");

  const defaultTab = canSeeWorkshops
    ? "workshops"
    : canSeePreparations
      ? "preparations"
      : "sports";

  return (
    <Tabs defaultValue={defaultTab}>
      <TabsList>
        {canSeeWorkshops ? (
          <TabsTrigger value="workshops">الدورات والورش</TabsTrigger>
        ) : null}
        {canSeePreparations ? (
          <TabsTrigger value="preparations">تحضير الجلسات</TabsTrigger>
        ) : null}
        {canSeeSports ? (
          <TabsTrigger value="sports">الأنشطة الرياضية</TabsTrigger>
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
      {canSeeSports ? (
        <TabsContent value="sports" className="mt-5">
          <SportsActivitiesTab />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
