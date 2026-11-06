"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@/components/user-context";
import { AttendanceTab } from "./attendance-tab";
import { AttendanceArchiveTab } from "./attendance-archive-tab";
import { AttendanceGroupsView } from "./attendance-groups-view";
import { AttendanceCirclesView } from "./attendance-circles-view";
import { BehaviorTab } from "./behavior-tab";
import { BehaviorGroupsView } from "./behavior-groups-view";

export function AttendanceManagement() {
  const { user } = useUser();
  const permissions = user?.permissions ?? [];
  // Groups/matrix overviews hit BE endpoints gated on stricter permissions
  // than the /attendance page guard (attendance.record) - group_guide,
  // sports_officer, and quran_teacher can record attendance but don't hold
  // attendance.summary/behavior.view, so they'd only get 403s from those
  // endpoints. Fall back to the flat record tables for them.
  const canSeeAttendanceOverview = permissions.includes("attendance.summary");
  const canSeeBehaviorOverview = permissions.includes("behavior.view");

  // The top-level "attendance"/"behavior" tabs each hit their own BE
  // endpoint (GET /attendance needs attendance.view, GET /behavior-incidents
  // needs behavior.view) - distinct from the page guard (attendance.record).
  // Every attendance.record holder also holds attendance.view in the live
  // matrix, but sports_officer holds attendance.record without behavior.view,
  // so the "behavior" tab would 403 for it. Hide tabs the viewer can't
  // actually use instead of showing that error.
  const canSeeAttendanceTab = permissions.includes("attendance.view");
  const canSeeBehaviorTab = permissions.includes("behavior.view");
  const defaultTab = canSeeAttendanceTab ? "attendance" : "behavior";

  // The overview sub-tabs list educational groups or Quran circles, so each
  // is only shown to viewers who can see that kind of entity at all: a
  // quran_supervisor/quran_teacher holds no groups.view (their "المجموعات"
  // was always empty), an educational_supervisor holds no
  // quran_circles.view. Roles are additive, so an account holding both
  // kinds of permission still gets both sub-tabs.
  const canSeeGroups = permissions.includes("groups.view");
  const canSeeCircles = permissions.includes("quran_circles.view");
  const attendanceSubTab = canSeeGroups
    ? "groups"
    : canSeeCircles
      ? "circles"
      : "records";

  return (
    <Tabs syncKey="tab" defaultValue={defaultTab}>
      <TabsList>
        {canSeeAttendanceTab ? (
          <TabsTrigger value="attendance">الحضور والغياب</TabsTrigger>
        ) : null}
        {canSeeBehaviorTab ? (
          <TabsTrigger value="behavior">السلوك</TabsTrigger>
        ) : null}
      </TabsList>
      {canSeeAttendanceTab ? (
        <TabsContent value="attendance" className="mt-5">
          {canSeeAttendanceOverview ? (
            <Tabs syncKey="view" defaultValue={attendanceSubTab}>
              <TabsList variant="line">
                {canSeeGroups ? (
                  <TabsTrigger value="groups">المجموعات</TabsTrigger>
                ) : null}
                {canSeeCircles ? (
                  <TabsTrigger value="circles">الحلقات القرآنية</TabsTrigger>
                ) : null}
                <TabsTrigger value="archive">الأرشيف</TabsTrigger>
                <TabsTrigger value="records">كل السجلات</TabsTrigger>
              </TabsList>
              {canSeeGroups ? (
                <TabsContent value="groups" className="mt-5">
                  <AttendanceGroupsView />
                </TabsContent>
              ) : null}
              {canSeeCircles ? (
                <TabsContent value="circles" className="mt-5">
                  <AttendanceCirclesView />
                </TabsContent>
              ) : null}
              <TabsContent value="archive" className="mt-5">
                <AttendanceArchiveTab />
              </TabsContent>
              <TabsContent value="records" className="mt-5">
                <AttendanceTab />
              </TabsContent>
            </Tabs>
          ) : (
            // Field roles (teacher/guide/coach) have no overviews: the
            // archive of their own meetings, plus the per-student records.
            <Tabs syncKey="view" defaultValue="records">
              <TabsList variant="line">
                <TabsTrigger value="archive">الأرشيف</TabsTrigger>
                <TabsTrigger value="records">كل السجلات</TabsTrigger>
              </TabsList>
              <TabsContent value="archive" className="mt-5">
                <AttendanceArchiveTab />
              </TabsContent>
              <TabsContent value="records" className="mt-5">
                <AttendanceTab />
              </TabsContent>
            </Tabs>
          )}
        </TabsContent>
      ) : null}
      {canSeeBehaviorTab ? (
        <TabsContent value="behavior" className="mt-5">
          {canSeeBehaviorOverview && canSeeGroups ? (
            <Tabs syncKey="view" defaultValue="overview">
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
      ) : null}
    </Tabs>
  );
}
