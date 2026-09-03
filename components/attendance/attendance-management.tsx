"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttendanceTab } from "./attendance-tab";
import { BehaviorTab } from "./behavior-tab";

export function AttendanceManagement() {
  return (
    <Tabs defaultValue="attendance">
      <TabsList>
        <TabsTrigger value="attendance">الحضور والغياب</TabsTrigger>
        <TabsTrigger value="behavior">السلوك</TabsTrigger>
      </TabsList>
      <TabsContent value="attendance" className="mt-5">
        <AttendanceTab />
      </TabsContent>
      <TabsContent value="behavior" className="mt-5">
        <BehaviorTab />
      </TabsContent>
    </Tabs>
  );
}
