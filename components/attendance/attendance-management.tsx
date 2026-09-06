"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { AttendanceTab } from "./attendance-tab";
import { AttendanceGroupsView } from "./attendance-groups-view";
import { BehaviorTab } from "./behavior-tab";
import { BehaviorGroupsView } from "./behavior-groups-view";

export function AttendanceManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // Groups/matrix overviews hit BE endpoints gated on stricter permissions
  // than the /attendance page guard (attendance.record) — group_guide,
  // sports_officer, and quran_teacher can record attendance but don't hold
  // attendance.summary/behavior.view, so they'd only get 403s from those
  // endpoints. Fall back to the flat record tables for them.
  const canSeeAttendanceOverview = permissions.includes("attendance.summary");
  const canSeeBehaviorOverview = permissions.includes("behavior.view");

  return (
    <Tabs defaultValue="attendance">
      <TabsList>
        <TabsTrigger value="attendance">الحضور والغياب</TabsTrigger>
        <TabsTrigger value="behavior">السلوك</TabsTrigger>
      </TabsList>
      <TabsContent value="attendance" className="mt-5">
        {canSeeAttendanceOverview ? (
          <Tabs defaultValue="overview">
            <TabsList variant="line">
              <TabsTrigger value="overview">المجموعات</TabsTrigger>
              <TabsTrigger value="records">كل السجلات</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-5">
              <AttendanceGroupsView />
            </TabsContent>
            <TabsContent value="records" className="mt-5">
              <AttendanceTab />
            </TabsContent>
          </Tabs>
        ) : (
          <AttendanceTab />
        )}
      </TabsContent>
      <TabsContent value="behavior" className="mt-5">
        {canSeeBehaviorOverview ? (
          <Tabs defaultValue="overview">
            <TabsList variant="line">
              <TabsTrigger value="overview">المجموعات</TabsTrigger>
              <TabsTrigger value="records">كل السجلات</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-5">
              <BehaviorGroupsView />
            </TabsContent>
            <TabsContent value="records" className="mt-5">
              <BehaviorTab />
            </TabsContent>
          </Tabs>
        ) : (
          <BehaviorTab />
        )}
      </TabsContent>
    </Tabs>
  );
}
