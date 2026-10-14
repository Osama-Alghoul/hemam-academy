"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { QuranCirclesTab } from "./quran-circles-tab";
import { QuranPathsTab } from "./quran-paths-tab";
import { QuranPreparationsTab } from "./quran-preparations-tab";

export function QuranManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];

  // Each tab hits a BE endpoint gated on its own permission, distinct from
  // the /quran page guard (which only requires holding ANY of the two) -
  // a viewer who qualifies for the page via one permission but lacks the
  // others would otherwise land on a tab that 403s. Hide tabs the viewer
  // can't actually use instead of showing that error.
  // "المجموعات" moved out to its own /groups page - no longer a tab here.
  const canSeeCircles = permissions.includes("quran_circles.view");
  const canSeePaths = permissions.includes("quran_paths.view");
  const canSeePreparations = permissions.includes("quran_preparations.view");

  const defaultTab = canSeeCircles
    ? "circles"
    : canSeePaths
      ? "paths"
      : "preparations";

  return (
    <Tabs syncKey="tab" defaultValue={defaultTab}>
      <TabsList>
        {canSeeCircles ? (
          <TabsTrigger value="circles">الحلقات القرآنية</TabsTrigger>
        ) : null}
        {canSeePaths ? (
          <TabsTrigger value="paths">المسارات القرآنية</TabsTrigger>
        ) : null}
        {canSeePreparations ? (
          <TabsTrigger value="preparations">التحضير القرآني</TabsTrigger>
        ) : null}
      </TabsList>
      {canSeeCircles ? (
        <TabsContent value="circles" className="mt-5">
          <QuranCirclesTab />
        </TabsContent>
      ) : null}
      {canSeePaths ? (
        <TabsContent value="paths" className="mt-5">
          <QuranPathsTab />
        </TabsContent>
      ) : null}
      {canSeePreparations ? (
        <TabsContent value="preparations" className="mt-5">
          <QuranPreparationsTab />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
