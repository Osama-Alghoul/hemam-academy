"use client";

import { useEffect, useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import {
  listQuranCircles,
  type QuranCircleResource,
} from "@/lib/api/resources/quran-circles";
import { listGroups, type GroupResource } from "@/lib/api/resources/groups";
import type { EducationalStageResource } from "@/lib/api/resources/educational-stages";
import type { ExportParams } from "@/lib/api/resources/exports";
import { downloadExport } from "@/lib/download-export";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";

// The file is built by the BE (GET /exports/students, students.export).
type StudentExportType = "stage" | "circle" | "group" | "custom";

const typeLabels: Record<StudentExportType, string> = {
  stage: "حسب الفئة",
  circle: "حسب الحلقات",
  group: "حسب المجموعات",
  custom: "مخصص",
};

const typeHints: Record<StudentExportType, string> = {
  stage: "ورقة لكل فئة عمرية.",
  circle: "ورقة لكل حلقة قرآنية مع اسم المعلم، وورقة للطلاب بدون حلقة.",
  group: "ورقة لكل مجموعة تربوية مع أسماء الموجهين، وورقة للطلاب بدون مجموعة.",
  custom: "ورقة واحدة بالطلاب الذين تختارهم.",
};

// Same keys as StudentsExport::columnLabels() on the BE. A column the
// viewer may not see (phones, money) is dropped there.
const studentExportColumns = [
  { key: "full_name", label: "الاسم" },
  { key: "national_id", label: "رقم الهوية" },
  { key: "birth_date", label: "تاريخ الميلاد" },
  { key: "age", label: "العمر" },
  { key: "gender", label: "الجنس" },
  { key: "stage", label: "الفئة" },
  { key: "quran_path", label: "المسار القرآني" },
  { key: "circle", label: "الحلقة القرآنية" },
  { key: "group", label: "المجموعة التربوية" },
  { key: "school", label: "المدرسة" },
  { key: "address", label: "العنوان" },
  { key: "parent", label: "ولي الأمر" },
  { key: "parent_phone", label: "هاتف ولي الأمر" },
  { key: "father_phone", label: "هاتف الأب" },
  { key: "mother_phone", label: "هاتف الأم" },
  { key: "health_insurance", label: "التأمين الصحي" },
  { key: "medical_notes", label: "ملاحظات طبية" },
  { key: "is_active", label: "الحالة" },
  { key: "account", label: "الحساب" },
  { key: "is_paid", label: "الحالة المالية" },
  { key: "amount_paid", label: "المبلغ المدفوع" },
  { key: "discount_name", label: "اسم الخصم" },
  { key: "discount_value", label: "قيمة الخصم" },
  { key: "net_due", label: "صافي المستحق" },
  { key: "created_at", label: "تاريخ الإضافة" },
];

type CustomSource = "current" | "selected" | "filter";

const genderLabels: Record<string, string> = {
  all: "الكل",
  male: "ذكر",
  female: "أنثى",
};

const activeLabels: Record<string, string> = {
  all: "الكل",
  active: "نشط",
  inactive: "موقوف",
};

export interface ExportStudentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // What the list currently shows (all pages).
  currentFilters: { search?: string; educational_stage?: string };
  // The students ticked on the current page.
  selectedIds: number[];
  // Opened from the selection bar: start on مخصص with the ticked students.
  startWithSelected?: boolean;
  stages: EducationalStageResource[];
  quranPathLabels: Record<string, string>;
}

export function ExportStudentsDialog({
  open,
  onOpenChange,
  currentFilters,
  selectedIds,
  startWithSelected = false,
  stages,
  quranPathLabels,
}: ExportStudentsDialogProps) {
  const [type, setType] = useState<StudentExportType>("stage");
  const [includeAllSheet, setIncludeAllSheet] = useState(true);
  const [columnKeys, setColumnKeys] = useState<string[]>(
    studentExportColumns.map((column) => column.key),
  );
  const [source, setSource] = useState<CustomSource>(
    selectedIds.length > 0 ? "selected" : "current",
  );
  const [stageFilter, setStageFilter] = useState("all");
  const [circleFilter, setCircleFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [pathFilter, setPathFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");

  const [circles, setCircles] = useState<QuranCircleResource[]>([]);
  const [groups, setGroups] = useState<GroupResource[]>([]);
  const [exporting, setExporting] = useState(false);

  // Circles/groups feed the custom filter pickers. Only fetched once the
  // dialog is opened.
  useEffect(() => {
    if (!open) {
      return;
    }
    fetchAllPages((page, perPage) =>
      listQuranCircles({ page, per_page: perPage }),
    )
      .then(setCircles)
      .catch(() => setCircles([]));
    fetchAllPages((page, perPage) => listGroups({ page, per_page: perPage }))
      .then(setGroups)
      .catch(() => setGroups([]));
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (startWithSelected) {
      setType("custom");
    }
    setSource(selectedIds.length > 0 ? "selected" : "current");
    // Only re-pick the defaults when the dialog opens.
  }, [open]);

  function toggleColumn(key: string, checked: boolean) {
    setColumnKeys((prev) =>
      checked ? [...prev, key] : prev.filter((k) => k !== key),
    );
  }

  // The students part of the request: which students go into the file.
  function studentParams(): ExportParams {
    if (type !== "custom") {
      return {};
    }
    if (source === "selected") {
      return { ids: selectedIds.join(",") };
    }
    if (source === "current") {
      return currentFilters;
    }
    return {
      educational_stage: stageFilter !== "all" ? stageFilter : undefined,
      quran_circle_id: circleFilter !== "all" ? circleFilter : undefined,
      group_id: groupFilter !== "all" ? groupFilter : undefined,
      quran_path: pathFilter !== "all" ? pathFilter : undefined,
      gender: genderFilter !== "all" ? genderFilter : undefined,
      is_active: activeFilter !== "all" ? activeFilter === "active" : undefined,
    };
  }

  async function handleExport() {
    setExporting(true);
    const result = await downloadExport("students", {
      params: {
        type,
        columns: columnKeys.join(","),
        include_all_sheet: includeAllSheet,
        ...studentParams(),
      },
      fallbackName: `الطلاب - ${typeLabels[type]}`,
    });
    setExporting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر تصدير الطلاب",
        description: result.message,
        type: "error",
      });
      return;
    }
    onOpenChange(false);
  }

  const stageItems = {
    all: "كل الفئات",
    ...Object.fromEntries(stages.map((s) => [s.code ?? String(s.id), s.name])),
  };
  const circleItems = {
    all: "كل الحلقات",
    ...Object.fromEntries(circles.map((c) => [String(c.id), c.name])),
  };
  const groupItems = {
    all: "كل المجموعات",
    ...Object.fromEntries(groups.map((g) => [String(g.id), g.name])),
  };
  const pathItems = { all: "كل المسارات", ...quranPathLabels };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>تصدير الطلاب إلى Excel</DialogTitle>
          <DialogDescription>
            يشمل التصدير الطلاب النشطين والموقوفين، مع عمود للحالة.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <div className="space-y-2">
            <p className="font-medium">نوع التصدير</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(typeLabels) as StudentExportType[]).map((key) => (
                <Chip
                  key={key}
                  active={type === key}
                  onClick={() => setType(key)}
                >
                  {typeLabels[key]}
                </Chip>
              ))}
            </div>
            <p className="text-muted-foreground">{typeHints[type]}</p>
          </div>

          {type === "custom" ? (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <p className="font-medium">الطلاب</p>
              <div className="flex flex-wrap gap-2">
                <Chip
                  active={source === "current"}
                  onClick={() => setSource("current")}
                >
                  القائمة الحالية (كل الصفحات)
                </Chip>
                <Chip
                  active={source === "selected"}
                  disabled={selectedIds.length === 0}
                  onClick={() => setSource("selected")}
                >
                  المحددون ({selectedIds.length})
                </Chip>
                <Chip
                  active={source === "filter"}
                  onClick={() => setSource("filter")}
                >
                  تصفية مخصصة
                </Chip>
              </div>
              {source === "current" ? (
                <p className="text-muted-foreground">
                  نفس البحث وفلتر الفئة المطبقين على القائمة.
                </p>
              ) : null}
              {source === "selected" && selectedIds.length === 0 ? (
                <p className="text-muted-foreground">
                  حدد طلاباً من القائمة أولاً.
                </p>
              ) : null}
              {source === "filter" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <FilterSelect
                    label="الفئة"
                    items={stageItems}
                    value={stageFilter}
                    onChange={setStageFilter}
                  />
                  <FilterSelect
                    label="الحلقة القرآنية"
                    items={circleItems}
                    value={circleFilter}
                    onChange={setCircleFilter}
                  />
                  <FilterSelect
                    label="المجموعة التربوية"
                    items={groupItems}
                    value={groupFilter}
                    onChange={setGroupFilter}
                  />
                  <FilterSelect
                    label="الجنس"
                    items={genderLabels}
                    value={genderFilter}
                    onChange={setGenderFilter}
                  />
                  <FilterSelect
                    label="المسار القرآني"
                    items={pathItems}
                    value={pathFilter}
                    onChange={setPathFilter}
                  />
                  <FilterSelect
                    label="الحالة"
                    items={activeLabels}
                    value={activeFilter}
                    onChange={setActiveFilter}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <label className="flex items-center gap-2">
              <Checkbox
                checked={includeAllSheet}
                onCheckedChange={(checked) =>
                  setIncludeAllSheet(checked === true)
                }
              />
              إضافة ورقة «الكل» في البداية
            </label>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">الأعمدة</p>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setColumnKeys(studentExportColumns.map((c) => c.key))
                  }
                >
                  تحديد الكل
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setColumnKeys(["full_name"])}
                >
                  الاسم فقط
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {studentExportColumns.map((column) => (
                <label key={column.key} className="flex items-center gap-2">
                  <Checkbox
                    checked={columnKeys.includes(column.key)}
                    onCheckedChange={(checked) =>
                      toggleColumn(column.key, checked === true)
                    }
                  />
                  {column.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            disabled={
              exporting ||
              columnKeys.length === 0 ||
              (type === "custom" &&
                source === "selected" &&
                selectedIds.length === 0)
            }
            onClick={handleExport}
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileDown className="size-4" />
            )}
            تصدير
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function FilterSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => onChange(next as string)}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([key, itemLabel]) => (
            <SelectItem key={key} value={key}>
              {itemLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
