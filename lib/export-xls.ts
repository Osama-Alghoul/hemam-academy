/** A cell that opens `href` when clicked (e.g. a wa.me link). */
export interface XlsLink {
  text: string;
  href: string;
}

export type XlsCell = string | number | XlsLink;

export interface XlsSheet {
  name: string;
  rows: XlsCell[][];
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
// builds that instead - a real, multi-sheet spreadsheet with zero
// dependencies. Each sheet's first row is treated as its header row.
function buildWorkbookXml(sheets: XlsSheet[]): string {
  const sheetsXml = sheets
    .map((sheet) => {
      const rowsXml = sheet.rows
        .map((row, rowIndex) => {
          const cellsXml = row
            .map((cell) => {
              if (typeof cell === "object") {
                return `<Cell ss:StyleID="Link" ss:HRef="${escapeXml(cell.href)}"><Data ss:Type="String">${escapeXml(
                  cell.text,
                )}</Data></Cell>`;
              }
              const isNumber = typeof cell === "number";
              const style = rowIndex === 0 ? ' ss:StyleID="Header"' : "";
              return `<Cell${style}><Data ss:Type="${isNumber ? "Number" : "String"}">${
                isNumber ? cell : escapeXml(String(cell))
              }</Data></Cell>`;
            })
            .join("");
          return `<Row>${cellsXml}</Row>`;
        })
        .join("");
      return `<Worksheet ss:Name="${escapeXml(sheet.name).slice(0, 31)}"><Table>${rowsXml}</Table></Worksheet>`;
    })
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="Header"><Font ss:Bold="1"/></Style><Style ss:ID="Link"><Font ss:Color="#0563C1" ss:Underline="Single"/></Style></Styles>
${sheetsXml}
</Workbook>`;
}

/** Client-only - builds and triggers a download of a multi-sheet .xls workbook. */
export function downloadXlsWorkbook(
  fileName: string,
  sheets: XlsSheet[],
): void {
  const xml = buildWorkbookXml(sheets);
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
