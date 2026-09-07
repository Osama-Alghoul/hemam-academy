"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadXlsWorkbook, type XlsSheet } from "@/lib/export-xls";

export function ExportReportButton({
  fileName,
  sheets,
  disabled,
}: {
  fileName: string;
  sheets: XlsSheet[];
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={() => downloadXlsWorkbook(fileName, sheets)}
    >
      <FileDown className="size-4" />
      تصدير إلى Excel
    </Button>
  );
}
