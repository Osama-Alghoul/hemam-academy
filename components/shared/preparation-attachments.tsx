"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { deletePreparationAttachment } from "@/lib/api/resources/preparation-attachments";
import type { PreparationAttachmentResource } from "@/lib/api/resources/preparation-attachments";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

// Kept in sync with StorePreparationAttachmentsRequest on the BE.
const ACCEPTED_EXTENSIONS = ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp";
const MAX_FILE_SIZE_BYTES = 16 * 1024 * 1024;

function formatFileSize(bytes: number | null): string {
  if (!bytes) {
    return "-";
  }
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export interface PreparationAttachmentsProps {
  attachments: PreparationAttachmentResource[];
  // Whether the viewer may add new files (e.g. workshop_preparations.edit).
  canUpload: boolean;
  // Whether the viewer may delete files - admin-only cleanup
  // (workshop_preparations.delete / quran_preparations.delete / sports.delete).
  canDelete: boolean;
  uploading: boolean;
  onUpload: (files: File[]) => void;
  onDeleted: (attachmentId: number) => void;
}

export function PreparationAttachments({
  attachments,
  canUpload,
  canDelete,
  uploading,
  onUpload,
  onDeleted,
}: PreparationAttachmentsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  function handleFilesPicked(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return;
    }
    const files = Array.from(fileList);
    const tooLarge = files.filter((f) => f.size > MAX_FILE_SIZE_BYTES);
    if (tooLarge.length > 0) {
      toast.add({
        title: "حجم الملف كبير جدًا",
        description: `يجب ألا يتجاوز حجم كل ملف 16 ميجابايت: ${tooLarge
          .map((f) => f.name)
          .join("، ")}`,
        type: "error",
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }
    onUpload(files);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleDelete(attachment: PreparationAttachmentResource) {
    setDeletingId(attachment.id);
    const result = await deletePreparationAttachment(attachment.id);
    setDeletingId(null);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الملف",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الملف", type: "success" });
    onDeleted(attachment.id);
  }

  if (!canUpload && attachments.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Paperclip className="size-4" />
        المرفقات
      </div>

      {attachments.length > 0 ? (
        <ul className="space-y-1.5">
          {attachments.map((attachment) => (
            <li
              key={attachment.id}
              className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2.5 py-1.5 text-sm"
            >
              <a
                href={attachment.file_url ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 items-center gap-2 text-foreground hover:underline"
              >
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{attachment.file_name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  ({formatFileSize(attachment.file_size)})
                </span>
              </a>
              {canDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={deletingId === attachment.id}
                  onClick={() => handleDelete(attachment)}
                  aria-label="حذف الملف"
                >
                  {deletingId === attachment.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4 text-destructive" />
                  )}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">لا توجد مرفقات.</p>
      )}

      {canUpload ? (
        <div className="space-y-1 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_EXTENSIONS}
            className="hidden"
            onChange={(e) => handleFilesPicked(e.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UploadCloud className="size-4" />
            )}
            إضافة ملفات
          </Button>
          <p className="text-xs text-muted-foreground">
            PDF أو Word أو صورة - حتى 16 ميجابايت لكل ملف.
          </p>
        </div>
      ) : null}
    </div>
  );
}
