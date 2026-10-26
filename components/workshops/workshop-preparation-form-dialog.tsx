"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createWorkshopPreparation,
  updateWorkshopPreparation,
  type StoreWorkshopPreparationRequest,
  type UpdateWorkshopPreparationRequest,
  type WorkshopPreparationResource,
} from "@/lib/api/resources/workshop-preparations";
import type { PreparationAttachmentResource } from "@/lib/api/resources/preparation-attachments";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import { useUser } from "@/components/user-context";
import { overseesArea } from "@/lib/roles";
import { PreparationAttachments } from "@/components/shared/preparation-attachments";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import {
  listWorkshops,
  type WorkshopResource,
} from "@/lib/api/resources/workshops";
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
import { uploadPreparationFiles } from "@/lib/direct-upload";
import { toast } from "@/components/ui/toast";
import { groupGuideIds } from "@/lib/groups";
import { readDraft, useFormDraft } from "@/lib/form-draft";
import { DraftRestoredNotice } from "@/components/shared/draft-restored-notice";

const schema = z.object({
  academic_term_id: z.string().trim().min(1, "الفصل الدراسي مطلوب."),
  group_id: z.string().trim().min(1, "المجموعة مطلوبة."),
  workshop_id: z.string().trim().optional(),
  session_number: z
    .string()
    .trim()
    .min(1, "رقم الجلسة مطلوب.")
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) >= 1,
      "رقم الجلسة يجب أن يكون رقمًا صحيحًا 1 أو أكثر.",
    ),
  date: z.string().trim().min(1, "التاريخ مطلوب."),
  topic: z.string().trim().min(1, "موضوع الجلسة مطلوب."),
  preparation_stage: z.string().trim().min(1, "مرحلة التحضير مطلوبة."),
  deepening_stage: z.string().trim().min(1, "مرحلة التعميق مطلوبة."),
  application_stage: z.string().trim().min(1, "مرحلة التطبيق مطلوبة."),
  notes: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

function buildDefaultValues(
  preparation: WorkshopPreparationResource | undefined,
  defaultTermId: number | undefined,
  defaultGroupId: number | undefined,
  defaultSessionNumber: number | undefined,
  defaultDate: string | undefined,
): FormValues {
  return {
    academic_term_id: preparation?.academic_term_id
      ? String(preparation.academic_term_id)
      : defaultTermId
        ? String(defaultTermId)
        : "",
    group_id: preparation?.group_id
      ? String(preparation.group_id)
      : defaultGroupId
        ? String(defaultGroupId)
        : "",
    workshop_id: preparation?.workshop_id
      ? String(preparation.workshop_id)
      : "",
    session_number: preparation?.session_number
      ? String(preparation.session_number)
      : defaultSessionNumber
        ? String(defaultSessionNumber)
        : "",
    date: preparation?.date ?? defaultDate ?? "",
    topic: preparation?.topic ?? "",
    preparation_stage: preparation?.preparation_stage ?? "",
    deepening_stage: preparation?.deepening_stage ?? "",
    application_stage: preparation?.application_stage ?? "",
    notes: preparation?.notes ?? "",
  };
}

export interface WorkshopPreparationFormDialogProps {
  mode: "create" | "edit";
  preparation?: WorkshopPreparationResource;
  // Create-mode-only prefill for a "quick action" launch (e.g. a dashboard's
  // "تحضير" button aimed at a specific group's upcoming session) - the
  // pickers stay editable, just pre-set instead of empty.
  defaultTermId?: number;
  defaultGroupId?: number;
  defaultSessionNumber?: number;
  defaultDate?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function WorkshopPreparationFormDialog({
  mode,
  preparation,
  defaultTermId,
  defaultGroupId,
  defaultSessionNumber,
  defaultDate,
  open,
  onOpenChange,
  onSuccess,
}: WorkshopPreparationFormDialogProps) {
  const { user } = useUser();
  const canUploadAttachments = (user?.permissions ?? []).includes(
    "workshop_preparations.edit",
  );
  const canDeleteAttachments = (user?.permissions ?? []).includes(
    "workshop_preparations.delete",
  );

  const [isPending, startTransition] = useTransition();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [workshops, setWorkshops] = useState<WorkshopResource[]>([]);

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
    // A group_guide may only prepare for their own groups (enforced BE-side
    // by AccessScope); the workshops list is already scoped by the BE.
    const ownOnly = !overseesArea(user?.roles, "educational");
    listGroups({ per_page: 100 }).then((r) =>
      setGroups(
        ownOnly ? r.items.filter((g) => groupGuideIds(g).includes(user?.id ?? -1)) : r.items,
      ),
    );
    listWorkshops({ per_page: 100 }).then((r) => setWorkshops(r.items));
  }, [open, user?.roles, user?.id]);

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
      defaultGroupId,
      defaultSessionNumber,
      defaultDate,
    ),
  });

  // Typed text is kept on this device until it's saved (lib/form-draft.ts).
  const draftKey = user
    ? `workshop-prep:${user.id}:${preparation ? preparation.id : "new"}`
    : null;
  const { discardDraft } = useFormDraft(draftKey, watch);
  const [draftRestored, setDraftRestored] = useState(false);

  useEffect(() => {
    if (open) {
      const defaults = buildDefaultValues(
        preparation,
        defaultTermId,
        defaultGroupId,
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
    defaultGroupId,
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
        defaultGroupId,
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
    const result = await uploadPreparationFiles<WorkshopPreparationResource>(
      "workshop_preparation",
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
        group_id: Number(values.group_id),
        workshop_id: values.workshop_id ? Number(values.workshop_id) : null,
        session_number: Number(values.session_number),
        date: values.date,
        topic: values.topic,
        preparation_stage: values.preparation_stage,
        deepening_stage: values.deepening_stage,
        application_stage: values.application_stage,
        notes: values.notes || null,
      };

      const result = await safeAction(() =>
        mode === "create"
          ? createWorkshopPreparation(payload satisfies StoreWorkshopPreparationRequest)
          : updateWorkshopPreparation(preparation!.id, payload satisfies UpdateWorkshopPreparationRequest),
      );

      if (!result.success) {
        const knownFields: (keyof FormValues)[] = [
          "academic_term_id",
          "group_id",
          "workshop_id",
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
        const upload = await uploadPreparationFiles<WorkshopPreparationResource>(
          "workshop_preparation",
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
            {mode === "create" ? "إضافة تحضير جلسة" : "تعديل تحضير الجلسة"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "أدخل بيانات تحضير الجلسة الجديدة."
              : "حدّث بيانات تحضير الجلسة."}{" "}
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
              <Field data-invalid={!!errors.group_id}>
                <FieldLabel>المجموعة</FieldLabel>
                <Controller
                  control={control}
                  name="group_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        groups.map((g) => [String(g.id), g.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر المجموعة" />
                      </SelectTrigger>
                      <SelectContent>
                        {groups.map((g) => (
                          <SelectItem key={g.id} value={String(g.id)}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError
                  errors={errors.group_id ? [errors.group_id] : undefined}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>الدورة/الورشة</FieldLabel>
                <Controller
                  control={control}
                  name="workshop_id"
                  render={({ field }) => (
                    <Select
                      items={Object.fromEntries(
                        workshops.map((w) => [String(w.id), w.name]),
                      )}
                      value={field.value}
                      onValueChange={(v) => field.onChange(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="بدون دورة محددة" />
                      </SelectTrigger>
                      <SelectContent>
                        {workshops.map((w) => (
                          <SelectItem key={w.id} value={String(w.id)}>
                            {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field data-invalid={!!errors.session_number}>
                <FieldLabel htmlFor="prep-session-number">
                  رقم الجلسة
                </FieldLabel>
                <Input
                  id="prep-session-number"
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
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.date}>
                <FieldLabel htmlFor="prep-date">التاريخ</FieldLabel>
                <Input
                  id="prep-date"
                  type="date"
                  aria-invalid={!!errors.date}
                  {...register("date")}
                />
                <FieldError errors={errors.date ? [errors.date] : undefined} />
              </Field>
              <Field data-invalid={!!errors.topic}>
                <FieldLabel htmlFor="prep-topic">موضوع الجلسة</FieldLabel>
                <Input
                  id="prep-topic"
                  aria-invalid={!!errors.topic}
                  {...register("topic")}
                />
                <FieldError
                  errors={errors.topic ? [errors.topic] : undefined}
                />
              </Field>
            </div>

            <Field data-invalid={!!errors.preparation_stage}>
              <FieldLabel htmlFor="prep-preparation-stage">
                مرحلة التحضير
              </FieldLabel>
              <Textarea
                id="prep-preparation-stage"
                rows={2}
                aria-invalid={!!errors.preparation_stage}
                {...register("preparation_stage")}
              />
              <FieldError
                errors={
                  errors.preparation_stage
                    ? [errors.preparation_stage]
                    : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.deepening_stage}>
              <FieldLabel htmlFor="prep-deepening-stage">
                مرحلة التعميق
              </FieldLabel>
              <Textarea
                id="prep-deepening-stage"
                rows={2}
                aria-invalid={!!errors.deepening_stage}
                {...register("deepening_stage")}
              />
              <FieldError
                errors={
                  errors.deepening_stage ? [errors.deepening_stage] : undefined
                }
              />
            </Field>

            <Field data-invalid={!!errors.application_stage}>
              <FieldLabel htmlFor="prep-application-stage">
                مرحلة التطبيق
              </FieldLabel>
              <Textarea
                id="prep-application-stage"
                rows={2}
                aria-invalid={!!errors.application_stage}
                {...register("application_stage")}
              />
              <FieldError
                errors={
                  errors.application_stage
                    ? [errors.application_stage]
                    : undefined
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="prep-notes">ملاحظات (اختياري)</FieldLabel>
              <Textarea id="prep-notes" rows={2} {...register("notes")} />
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
                <FieldLabel htmlFor="prep-attachments">
                  المرفقات (اختياري)
                </FieldLabel>
                <Input
                  id="prep-attachments"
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
