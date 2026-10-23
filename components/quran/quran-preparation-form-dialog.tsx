"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createQuranPreparation,
  updateQuranPreparation,
  type QuranPreparationResource,
  type StoreQuranPreparationRequest,
  type UpdateQuranPreparationRequest,
} from "@/lib/api/resources/quran-preparations";
import type { PreparationAttachmentResource } from "@/lib/api/resources/preparation-attachments";
import {
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { useUser } from "@/components/user-context";
import { PreparationAttachments } from "@/components/shared/preparation-attachments";
import { DraftRestoredNotice } from "@/components/shared/draft-restored-notice";
import { readDraft, useFormDraft } from "@/lib/form-draft";
import { uploadPreparationFiles } from "@/lib/direct-upload";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { safeAction, uploadSizeError } from "@/lib/safe-action";
import { toast } from "@/components/ui/toast";

const schema = z.object({
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  quran_circle_id: z.string().trim().min(1, "الحلقة القرآنية مطلوبة."),
  session_number: z
    .string()
    .trim()
    .min(1, "رقم الجلسة مطلوب.")
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) >= 1,
      "رقم الجلسة يجب أن يكون رقمًا صحيحًا 1 أو أكثر.",
    ),
  date: z.string().trim().min(1, "التاريخ مطلوب."),
  topic: z.string().trim().min(1, "موضوع اللقاء مطلوب."),
  taqeen_verses: z.string().trim().min(1, "آيات التلقين مطلوبة."),
  tadabbur_notes: z.string().trim().min(1, "الوقفات التدبرية مطلوبة."),
  majlis_quran: z.string().trim().min(1, "مجلس القرآن مطلوب."),
  notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(
  preparation: QuranPreparationResource | undefined,
  defaultTermId: number | undefined,
  defaultCircleId: number | undefined,
  defaultSessionNumber: number | undefined,
  defaultDate: string | undefined,
): FormValues {
  return {
    academic_term_id: preparation?.academic_term_id
      ? String(preparation.academic_term_id)
      : defaultTermId
        ? String(defaultTermId)
        : "",
    quran_circle_id: preparation?.quran_circle_id
      ? String(preparation.quran_circle_id)
      : defaultCircleId
        ? String(defaultCircleId)
        : "",
    session_number: preparation?.session_number
      ? String(preparation.session_number)
      : defaultSessionNumber
        ? String(defaultSessionNumber)
        : "",
    date: preparation?.date ?? defaultDate ?? "",
    topic: preparation?.topic ?? "",
    taqeen_verses: preparation?.taqeen_verses ?? "",
    tadabbur_notes: preparation?.tadabbur_notes ?? "",
    majlis_quran: preparation?.majlis_quran ?? "",
    notes: preparation?.notes ?? "",
  };
}

export interface QuranPreparationFormDialogProps {
  mode: "create" | "edit";
  preparation?: QuranPreparationResource;
  // Create-mode-only prefill for a "quick action" launch (e.g. a dashboard's
  // "تحضير" button aimed at a specific circle's upcoming session) - the
  // pickers stay editable, just pre-set instead of empty.
  defaultTermId?: number;
  defaultCircleId?: number;
  defaultSessionNumber?: number;
  defaultDate?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function QuranPreparationFormDialog({
  mode,
  preparation,
  defaultTermId,
  defaultCircleId,
  defaultSessionNumber,
  defaultDate,
  open,
  onOpenChange,
  onSuccess,
}: QuranPreparationFormDialogProps) {
  const { user } = useUser();
  const canUploadAttachments = (user?.permissions ?? []).includes(
    "quran_preparations.edit",
  );
  const canDeleteAttachments = (user?.permissions ?? []).includes(
    "quran_preparations.delete",
  );

  const [isPending, startTransition] = useTransition();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [circles, setCircles] = useState<QuranCircleResource[]>([]);

  const [attachments, setAttachments] = useState<
    PreparationAttachmentResource[]
  >(preparation?.attachments ?? []);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);
  // Create-mode-only: files picked before the record exists, uploaded from
  // the browser right after it's created (lib/direct-upload.ts).
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    listQuranCircles({ per_page: 100 }).then((r) => setCircles(r.items));
  }, [open]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: buildDefaultValues(
      preparation,
      defaultTermId,
      defaultCircleId,
      defaultSessionNumber,
      defaultDate,
    ),
  });

  // Typed text is kept on this device until it's saved (lib/form-draft.ts).
  const draftKey = user
    ? `quran-prep:${user.id}:${preparation ? preparation.id : "new"}`
    : null;
  const { discardDraft } = useFormDraft(draftKey, watch);
  const [draftRestored, setDraftRestored] = useState(false);

  useEffect(() => {
    if (open) {
      const defaults = buildDefaultValues(
        preparation,
        defaultTermId,
        defaultCircleId,
        defaultSessionNumber,
        defaultDate,
      );
      const draft = draftKey ? readDraft<FormValues>(draftKey) : null;
      reset(draft ? { ...defaults, ...draft } : defaults);
      setDraftRestored(!!draft);
      setAttachments(preparation?.attachments ?? []);
      setPendingFiles([]);
    }
  }, [
    open,
    preparation,
    defaultTermId,
    defaultCircleId,
    defaultSessionNumber,
    defaultDate,
    draftKey,
    reset,
  ]);

  function handleDiscardDraft() {
    discardDraft();
    setDraftRestored(false);
    reset(
      buildDefaultValues(
        preparation,
        defaultTermId,
        defaultCircleId,
        defaultSessionNumber,
        defaultDate,
      ),
    );
  }

  async function handleUploadAttachments(files: File[]) {
    if (!preparation) {
      return;
    }
    setUploadingAttachments(true);
    const result = await uploadPreparationFiles<QuranPreparationResource>(
      "quran_preparation",
      preparation.id,
      files,
    );
    setUploadingAttachments(false);
    if (result.data) {
      setAttachments(result.data.attachments ?? []);
    }
    if (!result.success) {
      toast.add({
        title: "تعذر رفع المرفقات",
        description: result.message,
        type: "error",
      });
      return;
    }
    setAttachments(result.data?.attachments ?? []);
    toast.add({ title: "تم رفع المرفقات بنجاح", type: "success" });
    onSuccess();
  }

  function handleAttachmentDeleted(attachmentId: number) {
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    onSuccess();
  }

  function onSubmit(values: FormValues) {
    const sizeError =
      mode === "create" ? uploadSizeError(pendingFiles) : null;
    if (sizeError) {
      toast.add({
        title: "حجم الملفات كبير جدًا",
        description: sizeError,
        type: "error",
      });
      return;
    }
    startTransition(async () => {
      const payload = {
        academic_term_id: Number(values.academic_term_id),
        quran_circle_id: Number(values.quran_circle_id),
        session_number: Number(values.session_number),
        date: values.date,
        topic: values.topic,
        taqeen_verses: values.taqeen_verses,
        tadabbur_notes: values.tadabbur_notes,
        majlis_quran: values.majlis_quran,
        notes: values.notes || null,
      };

      const result = await safeAction(() =>
        mode === "create"
          ? createQuranPreparation(payload satisfies StoreQuranPreparationRequest)
          : updateQuranPreparation(preparation!.id, payload satisfies UpdateQuranPreparationRequest),
      );

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "quran_circle_id",
          "session_number",
          "date",
          "topic",
        ];
        if (result.errors) {
          for (const [field, messages] of Object.entries(result.errors)) {
            if ((knownFields as string[]).includes(field)) {
              setError(field as keyof FormValues, { message: messages[0] });
            }
          }
        }
        toast.add({
          title:
            mode === "create" ? "تعذر إضافة التحضير" : "تعذر تحديث التحضير",
          description: result.message,
          type: "error",
        });
        return;
      }

      discardDraft();
      setDraftRestored(false);
      toast.add({
        title: mode === "create" ? "تمت إضافة التحضير" : "تم تحديث التحضير",
        description: result.message,
        type: "success",
      });
      if (mode === "create" && pendingFiles.length > 0 && result.data) {
        const upload = await uploadPreparationFiles<QuranPreparationResource>(
          "quran_preparation",
          result.data.id,
          pendingFiles,
        );
        if (!upload.success) {
          toast.add({
            title: "تعذر رفع المرفقات",
            description: `${upload.message ?? ""} يمكنك إرفاقها من تعديل التحضير.`,
            type: "error",
          });
        }
      }
      onSuccess();
      onOpenChange(false);
    });
  }

  return (
    // Clicking outside doesn't close it, so a stray click can't throw the
    // form away (the draft would survive anyway).
    <Dialog open={open} onOpenChange={onOpenChange} disablePointerDismissal>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "إضافة تحضير قرآني" : "تعديل التحضير القرآني"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات التحضير القرآني الجديد."
              : "حدّث بيانات التحضير القرآني."}{" "}
            يُحفظ ما تكتبه تلقائيًا على هذا الجهاز حتى تضغط حفظ.
          </DialogDescription>
        </DialogHeader>

        {draftRestored ? (
          <DraftRestoredNotice onDiscard={handleDiscardDraft} />
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.academic_term_id}>
                <FieldLabel>الفصل الدراسي</FieldLabel>
                <Controller
                  control={control}
                  name="academic_term_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        terms.map((t) => [String(t.id), t.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر الفصل" />
                      </SelectTrigger>
                      <SelectContent>
                        {terms.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={
                    errors.academic_term_id
                      ? [errors.academic_term_id]
                      : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.quran_circle_id}>
                <FieldLabel>الحلقة القرآنية</FieldLabel>
                <Controller
                  control={control}
                  name="quran_circle_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        circles.map((c) => [String(c.id), c.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر الحلقة" />
                      </SelectTrigger>
                      <SelectContent>
                        {circles.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={
                    errors.quran_circle_id
                      ? [errors.quran_circle_id]
                      : undefined
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.session_number}>
                <FieldLabel htmlFor="qprep-session-number">
                  رقم الجلسة
                </FieldLabel>
                <Input
                  id="qprep-session-number"
                  type="number"
                  min={1}
                  aria-invalid={!!errors.session_number}
                  {...register("session_number")}
                />
                <FieldError
                  errors={
                    errors.session_number ? [errors.session_number] : undefined
                  }
                />
              </Field>
              <Field data-invalid={!!errors.date}>
                <FieldLabel htmlFor="qprep-date">التاريخ</FieldLabel>
                <Input
                  id="qprep-date"
                  type="date"
                  aria-invalid={!!errors.date}
                  {...register("date")}
                />
                <FieldError errors={errors.date ? [errors.date] : undefined} />
              </Field>
            </div>

            <Field data-invalid={!!errors.topic}>
              <FieldLabel htmlFor="qprep-topic">موضوع اللقاء</FieldLabel>
              <Input
                id="qprep-topic"
                aria-invalid={!!errors.topic}
                {...register("topic")}
              />
              <FieldError errors={errors.topic ? [errors.topic] : undefined} />
            </Field>

            <Field data-invalid={!!errors.taqeen_verses}>
              <FieldLabel htmlFor="qprep-taqeen-verses">
                آيات التلقين
              </FieldLabel>
              <Textarea
                id="qprep-taqeen-verses"
                rows={2}
                aria-invalid={!!errors.taqeen_verses}
                {...register("taqeen_verses")}
              />
              <FieldError
                errors={
                  errors.taqeen_verses ? [errors.taqeen_verses] : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.tadabbur_notes}>
              <FieldLabel htmlFor="qprep-tadabbur-notes">
                الوقفات التدبرية
              </FieldLabel>
              <Textarea
                id="qprep-tadabbur-notes"
                rows={2}
                aria-invalid={!!errors.tadabbur_notes}
                {...register("tadabbur_notes")}
              />
              <FieldError
                errors={
                  errors.tadabbur_notes ? [errors.tadabbur_notes] : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.majlis_quran}>
              <FieldLabel htmlFor="qprep-majlis-quran">مجلس القرآن</FieldLabel>
              <Textarea
                id="qprep-majlis-quran"
                rows={2}
                aria-invalid={!!errors.majlis_quran}
                {...register("majlis_quran")}
              />
              <FieldError
                errors={errors.majlis_quran ? [errors.majlis_quran] : undefined}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="qprep-notes">ملاحظات (اختياري)</FieldLabel>
              <Textarea id="qprep-notes" rows={2} {...register("notes")} />
            </Field>

            {mode === "edit" && preparation ? (
              <PreparationAttachments
                attachments={attachments}
                canUpload={canUploadAttachments}
                canDelete={canDeleteAttachments}
                uploading={uploadingAttachments}
                onUpload={handleUploadAttachments}
                onDeleted={handleAttachmentDeleted}
              />
            ) : null}

            {mode === "create" && canUploadAttachments ? (
              <Field>
                <FieldLabel htmlFor="qprep-attachments">
                  المرفقات (اختياري)
                </FieldLabel>
                <Input
                  id="qprep-attachments"
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                  onChange={(e) =>
                    setPendingFiles(Array.from(e.target.files ?? []))
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  PDF أو Word أو صورة - حتى 16 ميجابايت لكل ملف.
                  {pendingFiles.length > 0
                    ? ` (${pendingFiles.length} ملف محدد)`
                    : ""}
                </p>
              </Field>
            ) : null}
          </FieldGroup>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جاري الحفظ...
                </>
              ) : mode === "create" ? (
                "إضافة"
              ) : (
                "حفظ التغييرات"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
