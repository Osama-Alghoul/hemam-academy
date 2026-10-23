"use client";

import { useEffect, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, UploadCloud } from "lucide-react";
import type {
  CurriculumDocumentCategory,
  CurriculumDocumentRole,
  StoreCurriculumDocumentRequest,
} from "@/lib/api/resources/curriculum-documents";
import { uploadCurriculumDocument } from "@/lib/direct-upload";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { roleLabels } from "@/lib/rbac-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
import { toast } from "@/components/ui/toast";

export const categoryLabels: Record<CurriculumDocumentCategory, string> = {
  educational_package: "حقيبة تربوية",
  tadabbur_dossier: "دوسية تدبر",
  approved_plan: "خطة معتمدة",
};

const AUDIENCE_ROLES: CurriculumDocumentRole[] = [
  "educational_supervisor",
  "quran_supervisor",
];

const schema = z.object({
  title: z.string().trim().min(1, "عنوان الملف مطلوب."),
  description: z.string().trim().optional(),
  category: z.enum([
    "educational_package",
    "tadabbur_dossier",
    "approved_plan",
  ]),
  academic_term_id: z.string().trim().optional(),
});

type FormValues = z.infer<typeof schema>;

export interface CurriculumDocumentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CurriculumDocumentFormDialog({
  open,
  onOpenChange,
  onSuccess,
}: CurriculumDocumentFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  // Empty = unrestricted (visible to everyone with curriculum_documents.view).
  const [visibleRoles, setVisibleRoles] = useState<CurriculumDocumentRole[]>(
    [],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
  }, [open]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      description: "",
      category: "educational_package",
      academic_term_id: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: "",
        description: "",
        category: "educational_package",
        academic_term_id: "",
      });
      setFile(null);
      setFileError(null);
      setVisibleRoles([]);
    }
  }, [open, reset]);

  function onSubmit(values: FormValues) {
    if (!file) {
      setFileError("يجب اختيار ملف.");
      return;
    }
    // Same as the BE's rule (StoreCurriculumDocumentRequest, max:20480).
    if (file.size > 20 * 1024 * 1024) {
      setFileError("حجم الملف يجب ألا يتجاوز 20 ميجابايت.");
      return;
    }
    setFileError(null);

    startTransition(async () => {
      const result = await uploadCurriculumDocument(
        {
          title: values.title,
          description: values.description || null,
          category: values.category,
          academic_term_id: values.academic_term_id
            ? Number(values.academic_term_id)
            : null,
          visible_roles: visibleRoles.length > 0 ? visibleRoles : undefined,
        } satisfies StoreCurriculumDocumentRequest,
        file,
      );

      if (!result.success) {
        toast.add({
          title: "تعذر رفع الملف",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم رفع الملف إلى المستودع", type: "success" });
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>رفع ملف إلى مستودع المنهجية</DialogTitle>
          <DialogDescription>
            الملفات المرفوعة هنا هي المرجع الرسمي المعتمد لضبط الجودة - يظهر
            التصنيف والفصل الدراسي لمساعدة المشرفين في الوصول للملف المناسب.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="curr-title">العنوان</FieldLabel>
              <Input
                id="curr-title"
                aria-invalid={!!errors.title}
                {...register("title")}
              />
              <FieldError errors={errors.title ? [errors.title] : undefined} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={!!errors.category}>
                <FieldLabel>التصنيف</FieldLabel>
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => (
                    <Select
                      items={categoryLabels}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(categoryLabels).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field>
                <FieldLabel>الفصل الدراسي (اختياري)</FieldLabel>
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
                        <SelectValue placeholder="بدون تحديد" />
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
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="curr-description">وصف (اختياري)</FieldLabel>
              <Textarea
                id="curr-description"
                rows={2}
                {...register("description")}
              />
            </Field>

            <Field>
              <FieldLabel>من يمكنه رؤية هذا الملف (اختياري)</FieldLabel>
              <div className="flex flex-wrap gap-4">
                {AUDIENCE_ROLES.map((role) => (
                  <label
                    key={role}
                    className="flex items-center gap-2 text-sm text-foreground"
                  >
                    <Checkbox
                      checked={visibleRoles.includes(role)}
                      onCheckedChange={(checked) =>
                        setVisibleRoles((prev) =>
                          checked
                            ? [...prev, role]
                            : prev.filter((r) => r !== role),
                        )
                      }
                    />
                    {roleLabels[role] ?? role}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                بلا تحديد = يظهر لكل من يملك صلاحية عرض المستودع.
              </p>
            </Field>

            <Field data-invalid={!!fileError}>
              <FieldLabel htmlFor="curr-file">الملف</FieldLabel>
              <Input
                id="curr-file"
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setFileError(null);
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                PDF، Word، PowerPoint، أو Excel - حتى 20 ميجابايت.
              </p>
              {fileError ? (
                <p className="mt-1 text-xs text-destructive">{fileError}</p>
              ) : null}
            </Field>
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
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UploadCloud className="size-4" />
              )}
              رفع الملف
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
