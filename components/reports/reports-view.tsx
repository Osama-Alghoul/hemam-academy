"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DailyReportTab } from "./daily-report-tab";
import { WeeklyReportTab } from "./weekly-report-tab";
import { TermSummaryTab } from "./term-summary-tab";
import { FinancialReportTab } from "./financial-report-tab";
import { RepeatedAbsencesTab } from "./repeated-absences-tab";
import type { ReportDomain } from "@/lib/roles";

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
  // lib/roles.ts reportScope: the domains this viewer gets, and whether the
  // BE limits them to their own group/circle/activities.
  domains: ReportDomain[];
  restricted: boolean;
}

export function ReportsView({
  canFilterByGroup,
  canFilterByCircle,
  canPickTerm,
  canExport,
  canViewFinancial,
  canViewRepeatedAbsences,
  canOpenStudentProfile,
  domains,
  restricted,
}: ReportsViewProps) {
  // Weekly reports only exist for the educational and Quran domains.
  const weeklyDomains = domains.filter(
    (d): d is Exclude<ReportDomain, "sports"> => d !== "sports",
  );
  const hasDomains = domains.length > 0;
  const defaultTab = hasDomains
    ? "daily"
    : canViewRepeatedAbsences
      ? "absences"
      : canViewFinancial
        ? "financial"
        : null;

  if (!defaultTab) {
    return (
      <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        لا توجد تقارير متاحة لحسابك.
      </p>
    );
  }

  return (
    <Tabs syncKey="tab" defaultValue={defaultTab}>
      <TabsList>
        {hasDomains ? (
          <TabsTrigger value="daily">التقرير اليومي</TabsTrigger>
        ) : null}
        {weeklyDomains.length > 0 ? (
          <TabsTrigger value="weekly">التقرير الأسبوعي</TabsTrigger>
        ) : null}
        {hasDomains ? (
          <TabsTrigger value="term">التقرير الفصلي</TabsTrigger>
        ) : null}
        {canViewRepeatedAbsences ? (
          <TabsTrigger value="absences">الغياب المتكرر</TabsTrigger>
        ) : null}
        {canViewFinancial ? (
          <TabsTrigger value="financial">التقرير المالي</TabsTrigger>
        ) : null}
      </TabsList>
      {hasDomains ? (
        <TabsContent value="daily" className="mt-5">
          <DailyReportTab
            canFilterByGroup={canFilterByGroup}
            canFilterByCircle={canFilterByCircle}
            canExport={canExport}
            domains={domains}
            restricted={restricted}
          />
        </TabsContent>
      ) : null}
      {weeklyDomains.length > 0 ? (
        <TabsContent value="weekly" className="mt-5">
          <WeeklyReportTab
            canExport={canExport}
            canFilterByGroup={canFilterByGroup}
            canFilterByCircle={canFilterByCircle}
            domains={weeklyDomains}
          />
        </TabsContent>
      ) : null}
      {hasDomains ? (
        <TabsContent value="term" className="mt-5">
          <TermSummaryTab
            canPickTerm={canPickTerm}
            canExport={canExport}
            domains={domains}
            restricted={restricted}
          />
        </TabsContent>
      ) : null}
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
