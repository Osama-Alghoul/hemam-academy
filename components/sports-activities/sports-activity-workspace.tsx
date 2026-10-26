"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { safeAction } from "@/lib/safe-action";
import { uploadPreparationFiles } from "@/lib/direct-upload";
import { useUser } from "@/components/user-context";
import { PreparationAttachments } from "@/components/shared/preparation-attachments";
import { ExportXlsButton } from "@/components/shared/export-xls-button";

export interface SportsActivityWorkspaceProps {
  activityId: number;
  initialActivity: SportsActivityResource;
  canPrepare: boolean;
  canEvaluate: boolean;
}

export function SportsActivityWorkspace({
  activityId,
  initialActivity,
  canPrepare,
  canEvaluate,
}: SportsActivityWorkspaceProps) {
  const { user } = useUser();
  const canDeleteAttachments = (user?.permissions ?? []).includes(
    "sports.delete",
  );

  const [activity, setActivity] =
    useState<SportsActivityResource>(initialActivity);
  const [students, setStudents] = useState<StudentResource[]>([]);

  const [warmupPlan, setWarmupPlan] = useState("");
  const [mainDrills, setMainDrills] = useState("");
  const [requiredEquipment, setRequiredEquipment] = useState("");
  const [isSavingPrep, startSavingPrep] = useTransition();
  const [isEditingPrep, setIsEditingPrep] = useState(false);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);

  const [evalStudentId, setEvalStudentId] = useState("");
  const [fitnessScore, setFitnessScore] = useState("");
  const [skillScore, setSkillScore] = useState("");
  const [sportsmanshipScore, setSportsmanshipScore] = useState("");
  const [isAddingEval, startAddingEval] = useTransition();

  function reload() {
    getSportsActivity(activityId)
      .then(setActivity)
      .catch(() => {
        // keep showing the last known state if a background refresh fails
      });
  }

  useEffect(() => {
    if (!canEvaluate) {
      return;
    }
    listStudents({ per_page: 200 })
      .then((r) => setStudents(r.items))
      .catch(() => setStudents([]));
  }, [canEvaluate]);

  function startEditingPreparation() {
    const prep = activity.preparation;
    setWarmupPlan(prep?.warmup_plan ?? "");
    setMainDrills(prep?.main_drills ?? "");
    setRequiredEquipment(prep?.required_equipment ?? "");
    setIsEditingPrep(true);
  }

  function handleSavePreparation() {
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
      setIsEditingPrep(false);
      reload();
    });
  }

  async function handleUploadAttachments(files: File[]) {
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
      reload();
      return;
    }
    toast.add({ title: "تم رفع المرفقات بنجاح", type: "success" });
    reload();
  }

  function handleAttachmentDeleted() {
    reload();
  }

  function handleAddEvaluation() {
    if (!evalStudentId) {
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
      reload();
    });
  }

  const evaluatedIds = new Set(
    (activity.evaluations ?? []).map((e) => e.student_id),
  );
  const evaluableStudents = students.filter((s) => !evaluatedIds.has(s.id));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-foreground">التحضير</h3>
          <div className="flex items-center gap-2">
            {activity.preparation && !isEditingPrep ? (
              <ExportXlsButton
                size="sm"
                target="sports_preparation"
                id={activity.id}
                fallbackName={`تحضير - ${activity.title}`}
              />
            ) : null}
            {canPrepare && activity.preparation && !isEditingPrep ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={startEditingPreparation}
              >
                <Pencil className="size-4" />
                تعديل
              </Button>
            ) : null}
          </div>
        </div>
        {isEditingPrep || (!activity.preparation && canPrepare) ? (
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
              <FieldLabel htmlFor="prep-drills">التمارين الأساسية</FieldLabel>
              <Textarea
                id="prep-drills"
                rows={2}
                value={mainDrills}
                onChange={(e) => setMainDrills(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="prep-equipment">المعدات المطلوبة</FieldLabel>
              <Input
                id="prep-equipment"
                value={requiredEquipment}
                onChange={(e) => setRequiredEquipment(e.target.value)}
              />
            </Field>
            <div className="flex gap-2">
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
              {isEditingPrep ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingPrep}
                  onClick={() => setIsEditingPrep(false)}
                >
                  إلغاء
                </Button>
              ) : null}
            </div>
          </div>
        ) : activity.preparation ? (
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-semibold text-foreground">الإحماء: </span>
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
        ) : (
          <p className="text-sm text-muted-foreground">
            لم يتم تحضير هذا النشاط بعد.
          </p>
        )}

        {activity.preparation ? (
          <div className="mt-4">
            <PreparationAttachments
              attachments={activity.preparation.attachments ?? []}
              canUpload={canPrepare}
              canDelete={canDeleteAttachments}
              uploading={uploadingAttachments}
              onUpload={handleUploadAttachments}
              onDeleted={handleAttachmentDeleted}
            />
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-foreground">التقييمات</h3>
        {(activity.evaluations ?? []).length === 0 ? (
          <p className="mb-3 text-sm text-muted-foreground">
            لا توجد تقييمات بعد.
          </p>
        ) : (
          <div className="mb-3 space-y-2">
            {activity.evaluations!.map((evaluation) => (
              <div
                key={evaluation.id}
                className="rounded-lg border border-border p-3 text-sm"
              >
                <p className="font-semibold text-foreground">
                  {evaluation.student?.full_name ?? `#${evaluation.student_id}`}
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

        {canEvaluate && evaluableStudents.length > 0 ? (
          <div className="space-y-2 border-t border-border pt-3">
            <Field>
              <FieldLabel>الطالب</FieldLabel>
              <Select
                items={Object.fromEntries(
                  evaluableStudents.map((s) => [String(s.id), s.full_name]),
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
      </div>
    </div>
  );
}
