"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuranCirclesTab } from "./quran-circles-tab";
import { QuranPathsTab } from "./quran-paths-tab";
import { GroupsTab } from "./groups-tab";

export function QuranManagement() {
  return (
    <Tabs defaultValue="circles">
      <TabsList>
        <TabsTrigger value="circles">الحلقات القرآنية</TabsTrigger>
        <TabsTrigger value="paths">المسارات القرآنية</TabsTrigger>
        <TabsTrigger value="groups">المجموعات</TabsTrigger>
      </TabsList>
      <TabsContent value="circles" className="mt-5">
        <QuranCirclesTab />
      </TabsContent>
      <TabsContent value="paths" className="mt-5">
        <QuranPathsTab />
      </TabsContent>
      <TabsContent value="groups" className="mt-5">
        <GroupsTab />
      </TabsContent>
    </Tabs>
  );
}
