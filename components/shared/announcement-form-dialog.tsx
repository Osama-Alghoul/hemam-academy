"use client";

import { useState, useTransition } from "react";
import { Loader2, Megaphone } from "lucide-react";
import { createAnnouncement } from "@/lib/api/resources/announcements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import { toast } from "@/components/ui/toast";

export interface AnnouncementFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AnnouncementFormDialog({
  open,
  onOpenChange,
  onSuccess,
}: AnnouncementFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [expiresAt, setExpiresAt] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(
    null,
  );

  function reset() {
    setTitle("");
    setDescription("");
    setImage(null);
    setExpiresAt("");
    setTitleError(null);
    setDescriptionError(null);
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset();
    }
    onOpenChange(nextOpen);
  }

  function handleSubmit() {
    setTitleError(null);
    setDescriptionError(null);

    const trimmedTitle = title.trim();
    // RichTextEditor's contentEditable can hold just whitespace/empty tags
    // (e.g. a stray <br>) — strip tags for the emptiness check so that
    // doesn't pass as "has content".
    const plainDescription = description.replace(/<[^>]*>/g, "").trim();

    let hasError = false;
    if (!trimmedTitle) {
      setTitleError("عنوان الإعلان مطلوب.");
      hasError = true;
    }
    if (!plainDescription) {
      setDescriptionError("نص الإعلان مطلوب.");
      hasError = true;
    }
    if (hasError) {
      return;
    }

    startTransition(async () => {
      const result = await createAnnouncement(
        {
          title: trimmedTitle,
          description,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        },
        image,
      );

      if (!result.success) {
        toast.add({
          title: "تعذر نشر الإعلان",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم نشر الإعلان بنجاح", type: "success" });
      handleClose(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="size-5" />
            نشر إعلان جديد
          </DialogTitle>
          <DialogDescription>
            يظهر الإعلان في الصفحة الرئيسية لأولياء الأمور والمشرفين فور
            النشر.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup className="gap-4">
          <Field data-invalid={!!titleError}>
            <FieldLabel htmlFor="announcement-title">العنوان</FieldLabel>
            <Input
              id="announcement-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!titleError}
            />
            <FieldError errors={titleError ? [{ message: titleError }] : undefined} />
          </Field>

          <Field data-invalid={!!descriptionError}>
            <FieldLabel>النص</FieldLabel>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="اكتب نص الإعلان هنا..."
            />
            <FieldError
              errors={
                descriptionError ? [{ message: descriptionError }] : undefined
              }
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="announcement-image">
              صورة (اختياري)
            </FieldLabel>
            <Input
              id="announcement-image"
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              JPG أو PNG أو WEBP — حتى 5 ميجابايت.
            </p>
          </Field>

          <Field>
            <FieldLabel htmlFor="announcement-expires">
              تاريخ الانتهاء (اختياري)
            </FieldLabel>
            <Input
              id="announcement-expires"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              بعد هذا التاريخ يختفي الإعلان تلقائيًا من الصفحة الرئيسية. اتركه
              فارغًا ليبقى الإعلان بلا تاريخ انتهاء.
            </p>
          </Field>
        </FieldGroup>

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
          >
            إلغاء
          </Button>
          <Button type="button" disabled={isPending} onClick={handleSubmit}>
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                جاري النشر...
              </>
            ) : (
              "نشر"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
