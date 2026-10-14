"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RolesTab } from "./roles-tab";
import { PermissionsTab } from "./permissions-tab";

export function SettingsManagement() {
  return (
    <Tabs syncKey="tab" defaultValue="roles">
      <TabsList>
        <TabsTrigger value="roles">الأدوار</TabsTrigger>
        <TabsTrigger value="permissions">الصلاحيات</TabsTrigger>
      </TabsList>
      <TabsContent value="roles" className="mt-5">
        <RolesTab />
      </TabsContent>
      <TabsContent value="permissions" className="mt-5">
        <PermissionsTab />
      </TabsContent>
    </Tabs>
  );
}
