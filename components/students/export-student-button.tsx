"use client";

import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ExportSection {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// A plain .xlsx file needs a zip-based binary format we'd otherwise have to
// pull in a library for. Excel (and Google Sheets/LibreOffice) also open
// SpreadsheetML XML directly when saved with a .xls extension, so this
// builds that instead - a real, multi-row spreadsheet with zero dependencies.
function buildWorkbookXml(
  sheetName: string,
  sections: ExportSection[],
): string {
  const rowsXml = sections
    .flatMap((section) => [
      `<Row><Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(section.title)}</Data></Cell></Row>`,
      ...section.rows.map(
        (row) =>
          `<Row><Cell><Data ss:Type="String">${escapeXml(row.label)}</Data></Cell><Cell><Data ss:Type="String">${escapeXml(row.value)}</Data></Cell></Row>`,
      ),
      `<Row></Row>`,
    ])
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="Header"><Font ss:Bold="1"/></Style></Styles>
<Worksheet ss:Name="${escapeXml(sheetName).slice(0, 31)}"><Table>${rowsXml}</Table></Worksheet>
</Workbook>`;
}

export function ExportStudentButton({
  fileName,
  sheetName,
  sections,
}: {
  fileName: string;
  sheetName: string;
  sections: ExportSection[];
}) {
  function handleExport() {
    const xml = buildWorkbookXml(sheetName, sections);
    const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <Button variant="outline" onClick={handleExport}>
      <FileDown className="size-4" />
      تصدير إلى Excel
    </Button>
  );
}
