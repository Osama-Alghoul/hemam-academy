"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { ExportParams, ExportTarget } from "@/lib/api/resources/exports";
import { downloadExport } from "@/lib/download-export";

/** Downloads an Excel file the BE builds (GET /exports/...). */
export function ExportXlsButton({
  target,
  id,
  params,
  fallbackName,
  label = "تصدير إلى Excel",
  size,
  disabled,
}: {
  target: ExportTarget;
  id?: number;
  params?: ExportParams;
  // Used only if the BE's Content-Disposition can't be read.
  fallbackName: string;
  label?: string;
  size?: "sm" | "default";
  disabled?: boolean;
}) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setExporting(true);
    const result = await downloadExport(target, { id, params, fallbackName });
    setExporting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر التصدير",
        description: result.message,
        type: "error",
      });
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={disabled || exporting}
      onClick={handleExport}
    >
      {exporting ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <FileDown className="size-4" />
      )}
      {label}
    </Button>
  );
}
