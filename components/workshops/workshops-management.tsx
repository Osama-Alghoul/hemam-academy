"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkshopsTab } from "./workshops-tab";
import { WorkshopPreparationsTab } from "./workshop-preparations-tab";
import { SportsActivitiesTab } from "./sports-activities-tab";

export function WorkshopsManagement() {
  return (
    <Tabs defaultValue="workshops">
      <TabsList>
        <TabsTrigger value="workshops">الدورات والورش</TabsTrigger>
        <TabsTrigger value="preparations">تحضير الجلسات</TabsTrigger>
        <TabsTrigger value="sports">الأنشطة الرياضية</TabsTrigger>
      </TabsList>
      <TabsContent value="workshops" className="mt-5">
        <WorkshopsTab />
      </TabsContent>
      <TabsContent value="preparations" className="mt-5">
        <WorkshopPreparationsTab />
      </TabsContent>
      <TabsContent value="sports" className="mt-5">
        <SportsActivitiesTab />
      </TabsContent>
    </Tabs>
  );
}
