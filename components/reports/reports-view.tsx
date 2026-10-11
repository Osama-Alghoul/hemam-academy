"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyReportTab } from "./daily-report-tab";
import { WeeklyReportTab } from "./weekly-report-tab";
import { TermSummaryTab } from "./term-summary-tab";
import { FinancialReportTab } from "./financial-report-tab";
import { RepeatedAbsencesTab } from "./repeated-absences-tab";

export interface ReportsViewProps {
  canFilterByGroup: boolean;
  canFilterByCircle: boolean;
  canPickTerm: boolean;
  canExport: boolean;
  // financial.view - a stricter, separate permission from reports.view
  // itself. Only super_admin sees this tab.
  canViewFinancial: boolean;
  // Staff only: the BE scopes it to the viewer's own students, so a parent
  // or student would only ever see an empty list.
  canViewRepeatedAbsences: boolean;
  canOpenStudentProfile: boolean;
}

export function ReportsView({
  canFilterByGroup,
  canFilterByCircle,
  canPickTerm,
  canExport,
  canViewFinancial,
  canViewRepeatedAbsences,
  canOpenStudentProfile,
}: ReportsViewProps) {
  return (
    <Tabs defaultValue="daily">
      <TabsList>
        <TabsTrigger value="daily">التقرير اليومي</TabsTrigger>
        <TabsTrigger value="weekly">التقرير الأسبوعي</TabsTrigger>
        <TabsTrigger value="term">التقرير الفصلي</TabsTrigger>
        {canViewRepeatedAbsences ? (
          <TabsTrigger value="absences">الغياب المتكرر</TabsTrigger>
        ) : null}
        {canViewFinancial ? (
          <TabsTrigger value="financial">التقرير المالي</TabsTrigger>
        ) : null}
      </TabsList>
      <TabsContent value="daily" className="mt-5">
        <DailyReportTab
          canFilterByGroup={canFilterByGroup}
          canFilterByCircle={canFilterByCircle}
          canExport={canExport}
        />
      </TabsContent>
      <TabsContent value="weekly" className="mt-5">
        <WeeklyReportTab
          canExport={canExport}
          canFilterByGroup={canFilterByGroup}
          canFilterByCircle={canFilterByCircle}
        />
      </TabsContent>
      <TabsContent value="term" className="mt-5">
        <TermSummaryTab canPickTerm={canPickTerm} canExport={canExport} />
      </TabsContent>
      {canViewRepeatedAbsences ? (
        <TabsContent value="absences" className="mt-5">
          <RepeatedAbsencesTab
            canExport={canExport}
            canOpenStudentProfile={canOpenStudentProfile}
          />
        </TabsContent>
      ) : null}
      {canViewFinancial ? (
        <TabsContent value="financial" className="mt-5">
          <FinancialReportTab canExport={canExport} />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
