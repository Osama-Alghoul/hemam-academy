"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { PaginationMeta } from "@/lib/api/types";
import { pastLastPage } from "@/lib/pagination";
import { useUser } from "@/components/user-context";
import {
  deleteBehaviorIncident,
  listBehaviorIncidents,
  type BehaviorIncidentResource,
  type BehaviorSeverity,
  type BehaviorStatus,
  type BehaviorType,
} from "@/lib/api/resources/behavior-incidents";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import {
  listTerms,
  type AcademicTermResource,
} from "@/lib/api/resources/terms";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/toast";
import { BehaviorIncidentFormDialog } from "./behavior-incident-form-dialog";
import { BehaviorActionsDialog } from "./behavior-actions-dialog";
import { isManager } from "@/lib/roles";

const PER_PAGE = 10;

const typeLabels: Record<string, string> = {
  positive: "إيجابي",
  negative: "سلبي",
};
const severityLabels: Record<string, string> = {
  minor: "بسيط",
  moderate: "متوسط",
  severe: "شديد",
};
const statusLabels: Record<string, string> = {
  pending: "قيد الانتظار",
  in_progress: "قيد المعالجة",
  resolved: "تم الحل",
};

type DialogState = {
  mode: "create" | "edit";
  incident?: BehaviorIncidentResource;
} | null;

export function BehaviorTab() {
  const { user } = useUser();
  // GET /terms needs terms.view, which group_guide/quran_teacher (this
  // tab's main audience) don't hold - skip the fetch instead of 403ing on
  // page load. The incident form's term selector will simply have no
  // options for them (a separate, deeper BE permission-matrix gap: creating
  // an incident requires academic_term_id, but they hold behavior.create
  // without terms.view).
  const canListTerms = (user?.permissions ?? []).includes("terms.view");
  const permissions = user?.permissions ?? [];
  // The incident form needs a term (terms.view) to be submittable.
  const canCreate = canListTerms && permissions.includes("behavior.create");
  // Only incidents the viewer reported, or of students in an area they
  // oversee (AccessScope::ownsBehaviorIncident()). The BE sends the answer
  // as can_manage; the fallback covers an API without that field yet.
  const isManagerRole = isManager(user?.roles);
  const ownsIncident = (incident: BehaviorIncidentResource) =>
    incident.can_manage ??
    (isManagerRole || incident.reported_by === user?.id);
  const canEdit = (incident: BehaviorIncidentResource) =>
    permissions.includes("behavior.edit") && ownsIncident(incident);
  const canDelete = (incident: BehaviorIncidentResource) =>
    permissions.includes("behavior.delete") && ownsIncident(incident);

  const [incidents, setIncidents] = useState<BehaviorIncidentResource[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [students, setStudents] = useState<StudentResource[]>([]);
  const [terms, setTerms] = useState<AcademicTermResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [studentFilter, setStudentFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogState, setDialogState] = useState<DialogState>(null);
  const [actionsIncidentId, setActionsIncidentId] = useState<number | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    useState<BehaviorIncidentResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    listStudents({ per_page: 100 }).then((r) => setStudents(r.items));
    if (canListTerms) {
      listTerms({ per_page: 50 }).then((r) => setTerms(r.items));
    }
  }, [canListTerms]);

  const fetchIncidents = useCallback(() => {
    setLoading(true);
    setError(null);
    listBehaviorIncidents({
      student_id: studentFilter !== "all" ? Number(studentFilter) : undefined,
      type: typeFilter !== "all" ? (typeFilter as BehaviorType) : undefined,
      severity:
        severityFilter !== "all"
          ? (severityFilter as BehaviorSeverity)
          : undefined,
      status:
        statusFilter !== "all" ? (statusFilter as BehaviorStatus) : undefined,
      page,
      per_page: PER_PAGE,
    })
      .then((result) => {
        const stepBackTo = pastLastPage(result.meta, page);
        if (stepBackTo !== null) {
          setPage(stepBackTo);
          return;
        }
        setIncidents(result.items);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل الملاحظات السلوكية.",
        );
      })
      .finally(() => setLoading(false));
  }, [studentFilter, typeFilter, severityFilter, statusFilter, page]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setIsDeleting(true);
    const result = await deleteBehaviorIncident(deleteTarget.id);
    setIsDeleting(false);
    if (!result.success) {
      toast.add({
        title: "تعذر حذف الملاحظة",
        description: result.message,
        type: "error",
      });
      return;
    }
    toast.add({ title: "تم حذف الملاحظة السلوكية", type: "success" });
    setDeleteTarget(null);
    fetchIncidents();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            items={{
              all: "كل الطلاب",
              ...Object.fromEntries(
                students.map((s) => [String(s.id), s.full_name]),
              ),
            }}
            value={studentFilter}
            onValueChange={(v) => {
              setStudentFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="كل الطلاب" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الطلاب</SelectItem>
              {students.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={{ all: "كل الأنواع", ...typeLabels }}
            value={typeFilter}
            onValueChange={(v) => {
              setTypeFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-28">
              <SelectValue placeholder="النوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              {Object.entries(typeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={{ all: "كل المستويات", ...severityLabels }}
            value={severityFilter}
            onValueChange={(v) => {
              setSeverityFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-28">
              <SelectValue placeholder="الخطورة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المستويات</SelectItem>
              {Object.entries(severityLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={{ all: "كل الحالات", ...statusLabels }}
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as string);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {Object.entries(statusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {canCreate ? (
          <Button onClick={() => setDialogState({ mode: "create" })}>
            <Plus className="size-4" />
            إضافة ملاحظة
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الطالب</TableHead>
              <TableHead>العنوان</TableHead>
              <TableHead>النوع</TableHead>
              <TableHead>الخطورة</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>التاريخ</TableHead>
              <TableHead className="text-right">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full max-w-28" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                    <AlertCircle className="size-6 text-destructive" />
                    {error}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchIncidents}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : incidents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center">
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <ClipboardList className="size-6" />
                    لا توجد ملاحظات سلوكية مطابقة.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              incidents.map((incident) => (
                <TableRow key={incident.id}>
                  <TableCell className="font-semibold text-foreground">
                    {incident.student?.full_name ?? `#${incident.student_id}`}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {incident.title}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        incident.type === "positive" ? "default" : "outline"
                      }
                    >
                      {typeLabels[incident.type] ?? incident.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {severityLabels[incident.severity] ?? incident.severity}
                  </TableCell>
                  <TableCell>
                    {statusLabels[incident.status] ?? incident.status}
                  </TableCell>
                  <TableCell>{incident.incident_date}</TableCell>
                  <TableCell className="text-left">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" />}
                      >
                        <MoreVertical className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {canEdit(incident) ? (
                          <DropdownMenuItem
                            onClick={() =>
                              setDialogState({ mode: "edit", incident })
                            }
                          >
                            <Pencil className="size-4" />
                            تعديل
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          onClick={() => setActionsIncidentId(incident.id)}
                        >
                          <ClipboardList className="size-4" />
                          الإجراءات المتخذة
                        </DropdownMenuItem>
                        {canDelete(incident) ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(incident)}
                            >
                              <Trash2 className="size-4" />
                              حذف
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta && meta.lastPage > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            {meta.total} ملاحظة - صفحة {meta.currentPage} من {meta.lastPage}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={meta.currentPage >= meta.lastPage}
              onClick={() => setPage((p) => p + 1)}
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <BehaviorIncidentFormDialog
        key={
          dialogState?.mode === "edit"
            ? `edit-${dialogState.incident?.id}`
            : "create"
        }
        mode={dialogState?.mode ?? "create"}
        incident={dialogState?.incident}
        students={students}
        terms={terms}
        open={dialogState !== null}
        onOpenChange={(open) => !open && setDialogState(null)}
        onSuccess={fetchIncidents}
      />

      <BehaviorActionsDialog
        incidentId={actionsIncidentId}
        onOpenChange={(open) => !open && setActionsIncidentId(null)}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الملاحظة السلوكية</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف &quot;{deleteTarget?.title}&quot;؟ لا يمكن
              التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" /> : null}
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
