"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyReportTab } from "./daily-report-tab";
import { WeeklyReportTab } from "./weekly-report-tab";
import { TermSummaryTab } from "./term-summary-tab";

export interface ReportsViewProps {
  canFilterByGroup: boolean;
  canFilterByCircle: boolean;
  canPickTerm: boolean;
  canExport: boolean;
}

export function ReportsView({
  canFilterByGroup,
  canFilterByCircle,
  canPickTerm,
  canExport,
}: ReportsViewProps) {
  return (
    <Tabs defaultValue="daily">
      <TabsList>
        <TabsTrigger value="daily">التقرير اليومي</TabsTrigger>
        <TabsTrigger value="weekly">التقرير الأسبوعي</TabsTrigger>
        <TabsTrigger value="term">التقرير الفصلي</TabsTrigger>
      </TabsList>
      <TabsContent value="daily" className="mt-5">
        <DailyReportTab
          canFilterByGroup={canFilterByGroup}
          canFilterByCircle={canFilterByCircle}
          canExport={canExport}
        />
      </TabsContent>
      <TabsContent value="weekly" className="mt-5">
        <WeeklyReportTab canExport={canExport} />
      </TabsContent>
      <TabsContent value="term" className="mt-5">
        <TermSummaryTab canPickTerm={canPickTerm} canExport={canExport} />
      </TabsContent>
    </Tabs>
  );
}
