"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import {
  addSportsEvaluation,
  addSportsPreparation,
  getSportsActivity,
  type SportsActivityResource,
} from "@/lib/api/resources/sports-activities";
import {
  listStudents,
  type StudentResource,
} from "@/lib/api/resources/students";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useUser } from "@/components/user-context";
import { PreparationAttachments } from "@/components/shared/preparation-attachments";
import { ExportXlsButton } from "@/components/shared/export-xls-button";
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { safeAction } from "@/lib/safe-action";
import { uploadPreparationFiles } from "@/lib/direct-upload";

export interface SportsActivityDetailDialogProps {
  activityId: number | null;
  onOpenChange: (open: boolean) => void;
}

export function SportsActivityDetailDialog({
  activityId,
  onOpenChange,
}: SportsActivityDetailDialogProps) {
  const { user } = useUser();
  const canPrepare = (user?.permissions ?? []).includes("sports.prepare");
  const canDeleteAttachments = (user?.permissions ?? []).includes(
    "sports.delete",
  );

  const [activity, setActivity] = useState<SportsActivityResource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentResource[]>([]);

  const [warmupPlan, setWarmupPlan] = useState("");
  const [mainDrills, setMainDrills] = useState("");
  const [requiredEquipment, setRequiredEquipment] = useState("");
  const [isSavingPrep, startSavingPrep] = useTransition();
  const [uploadingAttachments, setUploadingAttachments] = useState(false);

  const [evalStudentId, setEvalStudentId] = useState("");
  const [fitnessScore, setFitnessScore] = useState("");
  const [skillScore, setSkillScore] = useState("");
  const [sportsmanshipScore, setSportsmanshipScore] = useState("");
  const [isAddingEval, startAddingEval] = useTransition();

  function load() {
    if (activityId === null) {
      return;
    }
    setError(null);
    setActivity(null);
    getSportsActivity(activityId)
      .then(setActivity)
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "تعذر تحميل بيانات النشاط.",
        );
      });
  }

  useEffect(load, [activityId]);

  useEffect(() => {
    if (activityId === null) {
      return;
    }
    listStudents({ per_page: 200 })
      .then((r) => setStudents(r.items))
      .catch(() => setStudents([]));
  }, [activityId]);

  function handleSavePreparation() {
    if (activityId === null) {
      return;
    }
    startSavingPrep(async () => {
      const result = await safeAction(() =>
        addSportsPreparation(activityId, {
          warmup_plan: warmupPlan || null,
          main_drills: mainDrills || null,
          required_equipment: requiredEquipment || null,
        }),
      );
      if (!result.success) {
        toast.add({
          title: "تعذر حفظ التحضير",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تم حفظ تحضير النشاط", type: "success" });
      load();
    });
  }

  async function handleUploadAttachments(files: File[]) {
    if (activityId === null) {
      return;
    }
    setUploadingAttachments(true);
    const result = await uploadPreparationFiles(
      "sports_preparation",
      activityId,
      files,
    );
    setUploadingAttachments(false);
    if (!result.success) {
      toast.add({
        title: "تعذر رفع المرفقات",
        description: result.message,
        type: "error",
      });
      // Some files may have gone up before the failing one.
      load();
      return;
    }
    toast.add({ title: "تم رفع المرفقات بنجاح", type: "success" });
    load();
  }

  function handleAttachmentDeleted() {
    load();
  }

  function handleAddEvaluation() {
    if (activityId === null || !evalStudentId) {
      return;
    }
    startAddingEval(async () => {
      const result = await addSportsEvaluation(activityId, {
        student_id: Number(evalStudentId),
        fitness_score: fitnessScore ? Number(fitnessScore) : null,
        skill_score: skillScore ? Number(skillScore) : null,
        sportsmanship_score: sportsmanshipScore
          ? Number(sportsmanshipScore)
          : null,
      });
      if (!result.success) {
        toast.add({
          title: "تعذر إضافة التقييم",
          description: result.message,
          type: "error",
        });
        return;
      }
      toast.add({ title: "تمت إضافة التقييم", type: "success" });
      setEvalStudentId("");
      setFitnessScore("");
      setSkillScore("");
      setSportsmanshipScore("");
      load();
    });
  }

  const evaluatedIds = new Set(
    (activity?.evaluations ?? []).map((e) => e.student_id),
  );
  const evaluableStudents = students.filter((s) => !evaluatedIds.has(s.id));

  return (
    <Dialog open={activityId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>تفاصيل النشاط</DialogTitle>
          <DialogDescription>{activity?.title}</DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
            {error}
          </div>
        ) : !activity ? (
          <div className="space-y-2">
            <Skeleton className="h-10 rounded-lg" />
            <Skeleton className="h-10 rounded-lg" />
          </div>
        ) : (
          <Tabs defaultValue="preparation">
            <TabsList>
              <TabsTrigger value="preparation">التحضير</TabsTrigger>
              <TabsTrigger value="evaluations">التقييمات</TabsTrigger>
            </TabsList>

            <TabsContent value="preparation" className="mt-4 space-y-3">
              {activity.preparation ? (
                <ExportXlsButton
                  size="sm"
                  target="sports_preparation"
                  id={activity.id}
                  fallbackName={`تحضير - ${activity.title}`}
                />
              ) : null}
              {activity.preparation ? (
                <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                  <p>
                    <span className="font-semibold text-foreground">
                      الإحماء:{" "}
                    </span>
                    {activity.preparation.warmup_plan ?? "-"}
                  </p>
                  <p>
                    <span className="font-semibold text-foreground">
                      التمارين الأساسية:{" "}
                    </span>
                    {activity.preparation.main_drills ?? "-"}
                  </p>
                  <p>
                    <span className="font-semibold text-foreground">
                      المعدات المطلوبة:{" "}
                    </span>
                    {activity.preparation.required_equipment ?? "-"}
                  </p>
                </div>
              ) : null}
              {activity.preparation ? (
                <PreparationAttachments
                  attachments={activity.preparation.attachments ?? []}
                  canUpload={canPrepare}
                  canDelete={canDeleteAttachments}
                  uploading={uploadingAttachments}
                  onUpload={handleUploadAttachments}
                  onDeleted={handleAttachmentDeleted}
                />
              ) : (
                <div className="space-y-3">
                  <Field>
                    <FieldLabel htmlFor="prep-warmup">خطة الإحماء</FieldLabel>
                    <Textarea
                      id="prep-warmup"
                      rows={2}
                      value={warmupPlan}
                      onChange={(e) => setWarmupPlan(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="prep-drills">
                      التمارين الأساسية
                    </FieldLabel>
                    <Textarea
                      id="prep-drills"
                      rows={2}
                      value={mainDrills}
                      onChange={(e) => setMainDrills(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="prep-equipment">
                      المعدات المطلوبة
                    </FieldLabel>
                    <Input
                      id="prep-equipment"
                      value={requiredEquipment}
                      onChange={(e) => setRequiredEquipment(e.target.value)}
                    />
                  </Field>
                  <Button
                    type="button"
                    disabled={isSavingPrep}
                    onClick={handleSavePreparation}
                  >
                    {isSavingPrep ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : null}
                    حفظ التحضير
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="evaluations" className="mt-4 space-y-3">
              {(activity.evaluations ?? []).length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  لا توجد تقييمات بعد.
                </p>
              ) : (
                <div className="space-y-2">
                  {activity.evaluations!.map((evaluation) => (
                    <div
                      key={evaluation.id}
                      className="rounded-lg border border-border p-3 text-sm"
                    >
                      <p className="font-semibold text-foreground">
                        {evaluation.student?.full_name ??
                          `#${evaluation.student_id}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        اللياقة: {evaluation.fitness_score ?? "-"} - المهارة:{" "}
                        {evaluation.skill_score ?? "-"} - الروح الرياضية:{" "}
                        {evaluation.sportsmanship_score ?? "-"} - المتوسط:{" "}
                        {evaluation.average_score}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {evaluableStudents.length > 0 ? (
                <div className="space-y-2 border-t border-border pt-3">
                  <Field>
                    <FieldLabel>الطالب</FieldLabel>
                    <Select
                      items={Object.fromEntries(
                        evaluableStudents.map((s) => [
                          String(s.id),
                          s.full_name,
                        ]),
                      )}
                      value={evalStudentId}
                      onValueChange={(v) => setEvalStudentId(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر طالبًا" />
                      </SelectTrigger>
                      <SelectContent>
                        {evaluableStudents.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="grid grid-cols-3 gap-2">
                    <Field>
                      <FieldLabel htmlFor="eval-fitness">اللياقة</FieldLabel>
                      <Input
                        id="eval-fitness"
                        placeholder="0-100"
                        type="number"
                        min={0}
                        max={100}
                        value={fitnessScore}
                        onChange={(e) => setFitnessScore(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="eval-skill">المهارة</FieldLabel>
                      <Input
                        id="eval-skill"
                        placeholder="0-100"
                        type="number"
                        min={0}
                        max={100}
                        value={skillScore}
                        onChange={(e) => setSkillScore(e.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="eval-sportsmanship">
                        الروح الرياضية
                      </FieldLabel>
                      <Input
                        id="eval-sportsmanship"
                        placeholder="0-100"
                        type="number"
                        min={0}
                        max={100}
                        value={sportsmanshipScore}
                        onChange={(e) => setSportsmanshipScore(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Button
                    type="button"
                    disabled={isAddingEval || !evalStudentId}
                    onClick={handleAddEvaluation}
                  >
                    {isAddingEval ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                    إضافة تقييم
                  </Button>
                </div>
              ) : null}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
