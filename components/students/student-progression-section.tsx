"use client";

import { useState, useTransition } from "react";
import {
  BookOpen,
  History,
  Loader2,
  Medal,
  Pencil,
  PlusCircle,
  Rocket,
  Trophy,
} from "lucide-react";
import {
  getStudentProgression,
  logStudentInitiative,
  type InitiativeType,
  type ProgressionAxis,
  type StudentProgressionSummary,
} from "@/lib/api/resources/student-progression";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { PointAdjustmentDialog } from "./point-adjustment-dialog";
import { OverrideAxisDialog } from "./override-axis-dialog";
import { PointHistoryDialog } from "@/components/points/point-history-dialog";

function ProgressBar({ percentage }: { percentage: number }) {
  const pct = Math.min(100, Math.max(0, percentage));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-primary transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

interface AxisCardProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  points: number;
  maxStagePoints: number;
  levelLabel: string;
  level: string;
  nextThresholdPoints: number;
  progressPercentage: number;
  breakdown: { label: string; value: number }[];
  isOverridden?: boolean;
  onEditOverride?: () => void;
  children?: React.ReactNode;
}

function AxisCard({
  icon: Icon,
  title,
  points,
  maxStagePoints,
  levelLabel,
  level,
  nextThresholdPoints,
  progressPercentage,
  breakdown,
  isOverridden,
  onEditOverride,
  children,
}: AxisCardProps) {
  const isAmbassador = level === "ambassador";
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-primary" />
          <p className="text-sm font-bold text-foreground">{title}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={isAmbassador ? "default" : "outline"}>
            {levelLabel}
          </Badge>
          {onEditOverride ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`تعديل نقاط ${title} مباشرة`}
              onClick={onEditOverride}
            >
              <Pencil className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold text-primary">
        {points}{" "}
        <span className="text-sm font-normal text-muted-foreground">
          / {maxStagePoints} نقطة
        </span>
        {isOverridden ? (
          <Badge variant="outline" className="mr-2 align-middle text-[0.65rem]">
            معدّلة يدويًا
          </Badge>
        ) : null}
      </p>
      <div className="mt-3">
        <ProgressBar percentage={progressPercentage} />
        <p className="mt-1.5 text-xs text-muted-foreground">
          {isAmbassador
            ? "وصل لأعلى مستوى - مستوى السفير 🏆"
            : `${points} من ${nextThresholdPoints} نقطة للمستوى التالي (${progressPercentage}%)`}
        </p>
      </div>
      {breakdown.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {breakdown.map((b) => (
            <span
              key={b.label}
              className="rounded-lg bg-muted px-2 py-1 text-[0.7rem] text-muted-foreground"
            >
              {b.label}: {b.value}
            </span>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export interface StudentProgressionSectionProps {
  studentId: number;
  initialSummary: StudentProgressionSummary;
  /** behavior.create - gates the two "تسجيل مبادرة" buttons on the initiator axis. */
  canLogInitiative: boolean;
  /** student_points.adjust (super_admin only) - gates the manual points button. */
  canAdjustPoints: boolean;
  /** student_points.manage (admins, supervisors) - gates the points history (edit/delete entries). */
  canManagePoints?: boolean;
  studentName?: string;
}

export function StudentProgressionSection({
  studentId,
  initialSummary,
  canLogInitiative,
  canAdjustPoints,
  canManagePoints = false,
  studentName = "",
}: StudentProgressionSectionProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [pendingType, setPendingType] = useState<InitiativeType | null>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<{
    axis: ProgressionAxis;
    label: string;
    points: number;
    isOverridden: boolean;
  } | null>(null);

  function handleLogInitiative(type: InitiativeType) {
    setPendingType(type);
    startTransition(async () => {
      const result = await logStudentInitiative(studentId, { type });
      setPendingType(null);

      if (!result.success) {
        toast.add({
          title: "تعذر تسجيل المبادرة",
          description: result.message,
          type: "error",
        });
        return;
      }

      if (result.data) {
        setSummary(result.data);
      }
      toast.add({
        title:
          type === "major"
            ? "تم تسجيل المبادرة الكبرى"
            : "تم تسجيل موقف المبادرة",
        type: "success",
      });
    });
  }

  const {
    learner_axis: learner,
    maher_axis: maher,
    initiator_axis: initiator,
  } = summary;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-foreground">
          نظام النقاط والترقية
        </h3>
        <div className="flex gap-2">
          {canManagePoints ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="size-4" />
              سجل النقاط
            </Button>
          ) : null}
          {canAdjustPoints ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAdjustOpen(true)}
            >
              <PlusCircle className="size-4" />
              نقاط يدوية
            </Button>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <AxisCard
          icon={BookOpen}
          title="محور المتعلم"
          points={learner.points}
          maxStagePoints={learner.max_stage_points}
          levelLabel={learner.level_label}
          level={learner.level}
          nextThresholdPoints={learner.next_threshold_points}
          progressPercentage={learner.progress_percentage}
          breakdown={
            learner.manual_adjustment_points !== 0
              ? [
                  {
                    label: "تعديل يدوي",
                    value: learner.manual_adjustment_points,
                  },
                ]
              : []
          }
          isOverridden={learner.is_overridden}
          onEditOverride={
            canAdjustPoints
              ? () =>
                  setOverrideTarget({
                    axis: "learner",
                    label: "محور المتعلم",
                    points: learner.points,
                    isOverridden: learner.is_overridden,
                  })
              : undefined
          }
        />
        <AxisCard
          icon={Medal}
          title="محور الماهر"
          points={maher.points}
          maxStagePoints={maher.max_stage_points}
          levelLabel={maher.level_label}
          level={maher.level}
          nextThresholdPoints={maher.next_threshold_points}
          progressPercentage={maher.progress_percentage}
          breakdown={
            maher.manual_adjustment_points !== 0
              ? [{ label: "تعديل يدوي", value: maher.manual_adjustment_points }]
              : []
          }
          isOverridden={maher.is_overridden}
          onEditOverride={
            canAdjustPoints
              ? () =>
                  setOverrideTarget({
                    axis: "maher",
                    label: "محور الماهر",
                    points: maher.points,
                    isOverridden: maher.is_overridden,
                  })
              : undefined
          }
        />
        <AxisCard
          icon={Rocket}
          title="محور المبادِر"
          points={initiator.points}
          maxStagePoints={initiator.max_stage_points}
          levelLabel={initiator.level_label}
          level={initiator.level}
          nextThresholdPoints={initiator.next_threshold_points}
          progressPercentage={initiator.progress_percentage}
          breakdown={[
            {
              label: "مبادرات كبرى",
              value: initiator.major_initiatives_count ?? 0,
            },
            {
              label: "مواقف مبادرة",
              value: initiator.initiative_positions_count ?? 0,
            },
            ...(initiator.manual_adjustment_points !== 0
              ? [
                  {
                    label: "تعديل يدوي",
                    value: initiator.manual_adjustment_points,
                  },
                ]
              : []),
          ]}
          isOverridden={initiator.is_overridden}
          onEditOverride={
            canAdjustPoints
              ? () =>
                  setOverrideTarget({
                    axis: "initiator",
                    label: "محور المبادِر",
                    points: initiator.points,
                    isOverridden: initiator.is_overridden,
                  })
              : undefined
          }
        >
          {canLogInitiative ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => handleLogInitiative("major")}
              >
                {isPending && pendingType === "major" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trophy className="size-4" />
                )}
                تسجيل مبادرة كبرى (+100)
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => handleLogInitiative("position")}
              >
                {isPending && pendingType === "position" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Rocket className="size-4" />
                )}
                تسجيل موقف مبادرة (+10)
              </Button>
            </div>
          ) : null}
        </AxisCard>
      </div>

      {canManagePoints ? (
        <PointHistoryDialog
          student={historyOpen ? { id: studentId, full_name: studentName } : null}
          onOpenChange={setHistoryOpen}
          onChanged={() => {
            getStudentProgression(studentId)
              .then(setSummary)
              .catch(() => {});
          }}
        />
      ) : null}

      {canAdjustPoints ? (
        <PointAdjustmentDialog
          studentId={studentId}
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
          onSuccess={setSummary}
        />
      ) : null}

      {canAdjustPoints && overrideTarget ? (
        <OverrideAxisDialog
          studentId={studentId}
          axis={overrideTarget.axis}
          axisLabel={overrideTarget.label}
          currentPoints={overrideTarget.points}
          isOverridden={overrideTarget.isOverridden}
          open={overrideTarget !== null}
          onOpenChange={(open) => !open && setOverrideTarget(null)}
          onSuccess={setSummary}
        />
      ) : null}
    </div>
  );
}
