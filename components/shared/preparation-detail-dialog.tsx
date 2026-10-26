"use client";

import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import type { UserResource } from "@/lib/auth";
import type { AcademicTermResource } from "@/lib/api/resources/terms";
import type { PreparationAttachmentResource } from "@/lib/api/resources/preparation-attachments";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PreparationAttachments } from "@/components/shared/preparation-attachments";
import { ExportXlsButton } from "@/components/shared/export-xls-button";

// Workshop and Quran preparations share this lifecycle.
const statusLabels: Record<string, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

export interface PreparationBase {
  id: number;
  topic: string;
  date: string;
  status: string;
  rejection_reason: string | null;
  notes: string | null;
  parent_summary: string | null;
  academic_term?: AcademicTermResource;
  prepared_by_user?: UserResource | null;
  reviewed_by_user?: UserResource | null;
  attachments?: PreparationAttachmentResource[];
}

export interface PreparationDetailDialogProps<T extends PreparationBase> {
  // The row from the list, shown right away while the full record loads.
  preparation: T | null;
  onOpenChange: (open: boolean) => void;
  load: (id: number) => Promise<T>;
  subtitle: (preparation: T) => string;
  // Extra label/value pairs next to term/prepared by/reviewed by.
  info?: (preparation: T) => { label: string; value?: string | null }[];
  // The preparation's own text fields, in form order.
  sections: (preparation: T) => { label: string; value?: string | null }[];
  // The BE export of this one تحضير.
  exportTarget: "workshop_preparation" | "quran_preparation";
}

/** Read-only view of a تحضير, for any status (editing stays draft-only). */
export function PreparationDetailDialog<T extends PreparationBase>({
  preparation,
  onOpenChange,
  load,
  subtitle,
  info,
  sections,
  exportTarget,
}: PreparationDetailDialogProps<T>) {
  const [loaded, setLoaded] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = preparation?.id ?? null;

  useEffect(() => {
    if (id === null) {
      return;
    }
    setLoaded(null);
    setError(null);
    load(id)
      .then(setLoaded)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل بيانات التحضير.",
        );
      });
    // `load` is a stable server action; refetch only when the row changes.
  }, [id]);

  const prep = loaded ?? preparation;

  return (
    <Dialog open={preparation !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{prep?.topic ?? "التحضير"}</DialogTitle>
          <DialogDescription>{prep ? subtitle(prep) : null}</DialogDescription>
        </DialogHeader>

        {prep ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={prep.status === "approved" ? "default" : "outline"}>
                {statusLabels[prep.status] ?? prep.status}
              </Badge>
              <span className="text-muted-foreground">{prep.date}</span>
              <div className="ms-auto">
                <ExportXlsButton
                  size="sm"
                  target={exportTarget}
                  id={prep.id}
                  fallbackName={`تحضير - ${prep.topic}`}
                />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <Info label="الفصل" value={prep.academic_term?.name} />
              {(info?.(prep) ?? []).map((item) => (
                <Info key={item.label} label={item.label} value={item.value} />
              ))}
              <Info label="أعدّه" value={prep.prepared_by_user?.name} />
              <Info label="راجعه" value={prep.reviewed_by_user?.name} />
            </dl>

            {prep.status === "rejected" && prep.rejection_reason ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-destructive">
                <p className="font-medium">سبب الرفض</p>
                <p className="whitespace-pre-wrap">{prep.rejection_reason}</p>
              </div>
            ) : null}

            {sections(prep).map((section) => (
              <TextBlock
                key={section.label}
                label={section.label}
                value={section.value}
              />
            ))}
            <TextBlock label="ملاحظات" value={prep.notes} />
            <TextBlock label="ملخص اللقاء" value={prep.parent_summary} />

            {error ? (
              <p className="flex items-center gap-2 text-destructive">
                <AlertCircle className="size-4" />
                {error}
              </p>
            ) : loaded ? (
              <div className="space-y-2">
                <p className="font-medium">المرفقات</p>
                {(loaded.attachments ?? []).length > 0 ? (
                  <PreparationAttachments
                    attachments={loaded.attachments ?? []}
                    canUpload={false}
                    canDelete={false}
                    uploading={false}
                    onUpload={() => {}}
                    onDeleted={() => {}}
                  />
                ) : (
                  <p className="text-muted-foreground">لا يوجد مرفقات.</p>
                )}
              </div>
            ) : (
              <Skeleton className="h-10 w-full" />
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || "-"}</dd>
    </div>
  );
}

function TextBlock({ label, value }: { label: string; value?: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <div className="space-y-1">
      <p className="font-medium">{label}</p>
      <p className="whitespace-pre-wrap text-muted-foreground">{value}</p>
    </div>
  );
}
