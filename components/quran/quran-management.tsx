"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { QuranCirclesTab } from "./quran-circles-tab";
import { QuranPathsTab } from "./quran-paths-tab";
import { GroupsTab } from "./groups-tab";
import { QuranPreparationsTab } from "./quran-preparations-tab";

export function QuranManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];

  // Each tab hits a BE endpoint gated on its own permission, distinct from
  // the /quran page guard (which only requires holding ANY of the three) —
  // a viewer who qualifies for the page via one permission but lacks the
  // others would otherwise land on a tab that 403s. Hide tabs the viewer
  // can't actually use instead of showing that error.
  const canSeeCircles = permissions.includes("quran_circles.view");
  const canSeePaths = permissions.includes("quran_paths.view");
  const canSeeGroups = permissions.includes("groups.view");
  const canSeePreparations = permissions.includes("quran_preparations.view");

  const defaultTab = canSeeCircles
    ? "circles"
    : canSeePaths
      ? "paths"
      : canSeeGroups
        ? "groups"
        : "preparations";

  return (
    <Tabs defaultValue={defaultTab}>
      <TabsList>
        {canSeeCircles ? (
          <TabsTrigger value="circles">الحلقات القرآنية</TabsTrigger>
        ) : null}
        {canSeePaths ? (
          <TabsTrigger value="paths">المسارات القرآنية</TabsTrigger>
        ) : null}
        {canSeeGroups ? <TabsTrigger value="groups">المجموعات</TabsTrigger> : null}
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
      {canSeeGroups ? (
        <TabsContent value="groups" className="mt-5">
          <GroupsTab />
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
