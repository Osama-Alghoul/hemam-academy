"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TermsTab } from "./terms-tab";
import { RolesTab } from "./roles-tab";
import { PermissionsTab } from "./permissions-tab";

export function SettingsManagement() {
  return (
    <Tabs defaultValue="terms">
      <TabsList>
        <TabsTrigger value="terms">الفصول الدراسية</TabsTrigger>
        <TabsTrigger value="roles">الأدوار</TabsTrigger>
        <TabsTrigger value="permissions">الصلاحيات</TabsTrigger>
      </TabsList>
      <TabsContent value="terms" className="mt-5">
        <TermsTab />
      </TabsContent>
      <TabsContent value="roles" className="mt-5">
        <RolesTab />
      </TabsContent>
      <TabsContent value="permissions" className="mt-5">
        <PermissionsTab />
      </TabsContent>
    </Tabs>
  );
}
