"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileEdit, Loader2, Paperclip, Send } from "lucide-react";
import {
  getMyWorkshopPreparation,
  saveMyWorkshopPreparation,
  submitMyWorkshopPreparation,
  type WorkshopPreparationResource,
} from "@/lib/api/resources/workshop-preparations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { safeAction, uploadSizeError } from "@/lib/safe-action";
import { toast } from "@/components/ui/toast";
import { useUser } from "@/components/user-context";
import { DraftRestoredNotice } from "@/components/shared/draft-restored-notice";
import { readDraft, useFormDraft } from "@/lib/form-draft";
import { uploadPreparationFiles } from "@/lib/direct-upload";

const statusLabels: Record<string, string> = {
  draft: "مسودة",
  submitted: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

const schema = z.object({
  date: z.string().trim().min(1, "تاريخ الورشة مطلوب."),
  topic: z.string().trim().min(1, "عنوان التحضير مطلوب."),
  preparation_stage: z.string().trim().min(1, "مرحلة التحضير مطلوبة."),
  deepening_stage: z.string().trim().min(1, "مرحلة التعميق مطلوبة."),
  application_stage: z.string().trim().min(1, "مرحلة التطبيق مطلوبة."),
  notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

function toValues(prep: WorkshopPreparationResource | null): FormValues {
  return {
    date: prep?.date ?? new Date().toISOString().slice(0, 10),
    topic: prep?.topic ?? "",
    preparation_stage: prep?.preparation_stage ?? "",
    deepening_stage: prep?.deepening_stage ?? "",
    application_stage: prep?.application_stage ?? "",
    notes: prep?.notes ?? "",
  };
}

/**
 * A workshop teacher's own تحضير (one per teacher per workshop): the
 * button shows its status, the dialog creates/edits it and sends it for
 * review. Backed by /workshops/{id}/my-preparation, which needs no
 * permission beyond being one of the workshop's teachers.
 */
export function PresenterPreparationButton({
  workshopId,
  initialStatus,
}: {
  workshopId: number;
  initialStatus: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(initialStatus);
  const [prep, setPrep] = useState<WorkshopPreparationResource | null>(null);
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toValues(null),
  });

  // Typed text is kept on this device until it's saved (lib/form-draft.ts).
  const { user } = useUser();
  const draftKey = user ? `presenter-prep:${user.id}:${workshopId}` : null;
  const { discardDraft } = useFormDraft(draftKey, watch);
  const [draftRestored, setDraftRestored] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setLoading(true);
    setFiles([]);
    const restore = (p: WorkshopPreparationResource | null) => {
      // An approved تحضير can't be edited, so an old draft would only confuse.
      const draft =
        draftKey && p?.status !== "approved"
          ? readDraft<FormValues>(draftKey)
          : null;
      reset(draft ? { ...toValues(p), ...draft } : toValues(p));
      setDraftRestored(!!draft);
    };
    getMyWorkshopPreparation(workshopId)
      .then((p) => {
        setPrep(p);
        setStatus(p?.status ?? null);
        restore(p);
      })
      .catch(() => restore(null))
      .finally(() => setLoading(false));
  }, [open, workshopId, draftKey, reset]);

  function handleDiscardDraft() {
    discardDraft();
    setDraftRestored(false);
    reset(toValues(prep));
  }

  const approved = prep?.status === "approved";

  function onSave(values: FormValues) {
    const sizeError = uploadSizeError(files);
    if (sizeError) {
      toast.add({
        title: "حجم الملفات كبير جدًا",
        description: sizeError,
        type: "error",
      });
      return;
    }
    startTransition(async () => {
      const result = await safeAction(() =>
        saveMyWorkshopPreparation(
          workshopId,
          { ...values, notes: values.notes || null },
        ),
      );
      if (!result.success) {
        for (const [field, messages] of Object.entries(result.errors ?? {})) {
          if (field in values) {
            setError(field as keyof FormValues, { message: messages[0] });
          }
        }
        toast.add({
          title: "تعذر حفظ التحضير",
          description: result.message,
          type: "error",
        });
        return;
      }
      // Files go up separately, straight to the API (Vercel caps requests
      // through Next at 4.5MB), once the تحضير they belong to exists.
      let saved = result.data ?? null;
      let uploadError: string | null = null;
      if (files.length > 0) {
        const upload = await uploadPreparationFiles<WorkshopPreparationResource>(
          "presenter_preparation",
          workshopId,
          files,
        );
        if (upload.data) {
          saved = upload.data;
        }
        if (!upload.success) {
          uploadError = upload.message ?? "تعذر رفع المرفقات.";
        }
      }
      discardDraft();
      setDraftRestored(false);
      setPrep(saved);
      setStatus(saved?.status ?? "draft");
      if (uploadError) {
        toast.add({
          title: "تم حفظ التحضير، لكن تعذر رفع المرفقات",
          description: uploadError,
          type: "error",
        });
        return;
      }
      setFiles([]);
      toast.add({
        title: "تم حفظ التحضير",
        description: "أرسله للمراجعة عندما يكون جاهزًا.",
        type: "success",
      });
    });
  }

  function onSubmitForReview() {
    startTransition(async () => {
      const result = await safeAction(() =>
        submitMyWorkshopPreparation(workshopId),
      );
      if (!result.success) {
        toast.add({
          title: "تعذر إرسال التحضير",
          description: result.message,
          type: "error",
        });
        return;
      }
      setPrep(result.data ?? null);
      setStatus("submitted");
      toast.add({
        title: "تم إرسال التحضير للمراجعة",
        description: result.message,
        type: "success",
      });
      setOpen(false);
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <FileEdit className="size-4" />
          {status ? "تحضيري" : "رفع التحضير"}
        </Button>
        {status ? (
          <Badge variant={status === "approved" ? "default" : "outline"}>
            {statusLabels[status] ?? status}
          </Badge>
        ) : (
          <Badge variant="destructive">لم يُرفع بعد</Badge>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>تحضيري للورشة</DialogTitle>
            <DialogDescription>
              تحضيرك الخاص لهذه الورشة، يراجعه المشرف ويعتمده. يُحفظ ما تكتبه
              تلقائيًا على هذا الجهاز حتى تضغط حفظ.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSave)}>
              {draftRestored ? (
                <DraftRestoredNotice onDiscard={handleDiscardDraft} />
              ) : null}
              {prep?.status === "rejected" && prep.rejection_reason ? (
                <p className="mb-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  سبب الإرجاع: {prep.rejection_reason}
                </p>
              ) : null}
              {approved ? (
                <p className="mb-3 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                  تم اعتماد تحضيرك ولا يمكن تعديله.
                </p>
              ) : null}

              <fieldset disabled={approved || isPending}>
                <FieldGroup className="gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field data-invalid={!!errors.date}>
                      <FieldLabel htmlFor="pp-date">تاريخ الورشة</FieldLabel>
                      <Input id="pp-date" type="date" {...register("date")} />
                      <FieldError errors={errors.date ? [errors.date] : undefined} />
                    </Field>
                    <Field data-invalid={!!errors.topic}>
                      <FieldLabel htmlFor="pp-topic">العنوان</FieldLabel>
                      <Input id="pp-topic" {...register("topic")} />
                      <FieldError errors={errors.topic ? [errors.topic] : undefined} />
                    </Field>
                  </div>
                  <Field data-invalid={!!errors.preparation_stage}>
                    <FieldLabel htmlFor="pp-prep">مرحلة التحضير</FieldLabel>
                    <Textarea id="pp-prep" rows={2} {...register("preparation_stage")} />
                    <FieldError
                      errors={errors.preparation_stage ? [errors.preparation_stage] : undefined}
                    />
                  </Field>
                  <Field data-invalid={!!errors.deepening_stage}>
                    <FieldLabel htmlFor="pp-deep">مرحلة التعميق</FieldLabel>
                    <Textarea id="pp-deep" rows={2} {...register("deepening_stage")} />
                    <FieldError
                      errors={errors.deepening_stage ? [errors.deepening_stage] : undefined}
                    />
                  </Field>
                  <Field data-invalid={!!errors.application_stage}>
                    <FieldLabel htmlFor="pp-app">مرحلة التطبيق</FieldLabel>
                    <Textarea id="pp-app" rows={2} {...register("application_stage")} />
                    <FieldError
                      errors={errors.application_stage ? [errors.application_stage] : undefined}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pp-notes">ملاحظات (اختياري)</FieldLabel>
                    <Textarea id="pp-notes" rows={2} {...register("notes")} />
                  </Field>

                  {(prep?.attachments ?? []).length > 0 ? (
                    <ul className="space-y-1 text-sm">
                      {prep!.attachments!.map((a) => (
                        <li key={a.id} className="flex items-center gap-2">
                          <Paperclip className="size-3.5 text-muted-foreground" />
                          <a
                            href={a.file_url ?? undefined}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline"
                          >
                            {a.file_name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {!approved ? (
                    <Field>
                      <FieldLabel htmlFor="pp-files">إضافة مرفقات (اختياري)</FieldLabel>
                      <Input
                        id="pp-files"
                        type="file"
                        multiple
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                        onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        PDF أو Word أو صورة - حتى 16 ميجابايت لكل ملف.
                        {files.length > 0 ? ` (${files.length} ملف محدد)` : ""}
                      </p>
                    </Field>
                  ) : null}
                </FieldGroup>
              </fieldset>

              <DialogFooter className="mt-4">
                {!approved && prep && prep.status !== "submitted" ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={onSubmitForReview}
                  >
                    <Send className="size-4" />
                    إرسال للمراجعة
                  </Button>
                ) : null}
                {!approved ? (
                  <Button type="submit" disabled={isPending}>
                    {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                    حفظ
                  </Button>
                ) : null}
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
