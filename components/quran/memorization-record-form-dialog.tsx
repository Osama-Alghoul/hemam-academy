"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  Loader2,
  Mic,
  Minus,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import {
  createMemorizationRecord,
  type MasteryLevel,
  type RecitationType,
} from "@/lib/api/resources/memorization-records";
import {
  listQuranSurahs,
  type QuranSurah,
} from "@/lib/api/resources/quran-surahs";
import { getStudentMemorizationPlan } from "@/lib/api/resources/memorization-plans";
import { addPointAdjustment } from "@/lib/api/resources/student-progression";
import { useUser } from "@/components/user-context";
import {
  createNextAssignment,
  type NextAssignmentType,
} from "@/lib/api/resources/next-assignments";
import { nextMeetingDate, type WeeklyMeeting } from "@/lib/schedule";
import { suggestNextAssignment } from "@/lib/next-assignment-suggestion";
import {
  expandRecitationRange,
  formatSegments,
  segmentsPages,
} from "@/lib/recitation-range";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const recitationTypeLabels: Record<RecitationType, string> = {
  new_memorization: "حفظ جديد",
  review: "مراجعة",
  exam: "تثبيت واختبار",
  recitation: "تسميع مقطع",
  combined: "حفظ ومراجعة",
};

const masteryLevelLabels: Record<MasteryLevel, string> = {
  excellent: "ممتاز",
  very_good: "جيد جداً",
  good: "جيد",
  needs_repeat: "يحتاج إعادة",
};

const scoreOptions = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** Quick picks for the optional points given with a تسميع (0 = none). */
const recitationPointOptions = [0, 5, 10, 20];

/** The mastery level follows the score, so the two can't disagree. */
function masteryLevelForScore(score: number): MasteryLevel {
  if (score >= 9) {
    return "excellent";
  }
  if (score >= 7.5) {
    return "very_good";
  }
  if (score >= 7) {
    return "good";
  }
  return "needs_repeat";
}

const tajweedNoteOptions = [
  "إتقان تام للأحكام",
  "مخارج الحروف",
  "تفخيم وترقيق الراءات",
  "أحكام النون والميم",
  "ترتيل وخشوع متميز",
  "عدم الإسراع في القراءة",
  "تثبيت المتشابهات",
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const nextAssignmentTypeLabels: Record<NextAssignmentType, string> = {
  new_memorization: "حفظ جديد",
  review: "مراجعة",
  combined: "حفظ ومراجعة",
};

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export interface MemorizationStudentOption {
  id: number;
  full_name: string;
}

export interface MemorizationRecordFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  students: MemorizationStudentOption[];
  quranCircleId?: number;
  /** Preselects the student and hides the picker, e.g. when opened from a student's own profile. */
  presetStudentId?: number;
  /** The circle's weekly meetings - the nearest one defaults the next assignment's due date. Omit to skip that default (falls back to the BE's own "+1 day"). */
  circleMeetings?: WeeklyMeeting[];
}

export function MemorizationRecordFormDialog({
  open,
  onOpenChange,
  onSuccess,
  students,
  quranCircleId,
  presetStudentId,
  circleMeetings,
}: MemorizationRecordFormDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { user } = useUser();
  // Points straight from the تسميع (one form instead of a trip to /points).
  // Learner axis; same add-only endpoint and permissions as /points.
  const canAddPoints =
    (user?.permissions.includes("student_points.add") ?? false) ||
    (user?.permissions.includes("student_points.adjust") ?? false);
  const [recitationPoints, setRecitationPoints] = useState("0");
  // After a successful تسميع, the dialog switches to a second step asking
  // for the student's next-session goal (الورد القادم) instead of closing -
  // pre-filled by suggestNextAssignment() (continues right after what was
  // just recited, sized by the student's MemorizationPlan or else by this
  // تسميع), editable, skippable.
  const [step, setStep] = useState<"record" | "next-assignment">("record");
  const [savedStudentId, setSavedStudentId] = useState<number | null>(null);
  const [naType, setNaType] = useState<NextAssignmentType>("new_memorization");
  const [naSurahNumber, setNaSurahNumber] = useState("");
  const [naFromVerse, setNaFromVerse] = useState("");
  const [naToVerse, setNaToVerse] = useState("");
  const [naPagesCount, setNaPagesCount] = useState("");
  const [naSuggestionReason, setNaSuggestionReason] = useState<string | null>(
    null,
  );
  const [naDueDate, setNaDueDate] = useState("");
  const [naNotes, setNaNotes] = useState("");
  const [isSavingNa, startSavingNa] = useTransition();

  const [surahs, setSurahs] = useState<QuranSurah[]>([]);

  const [studentId, setStudentId] = useState("");
  const [recitationType, setRecitationType] =
    useState<RecitationType>("new_memorization");
  // A تسميع may span several surahs: من سورة/آية إلى سورة/آية. When both
  // surahs are the same it's the single-surah case.
  const [surahNumber, setSurahNumber] = useState("");
  const [toSurahNumber, setToSurahNumber] = useState("");
  const [fromVerse, setFromVerse] = useState("1");
  const [toVerse, setToVerse] = useState("1");
  const [pagesCount, setPagesCount] = useState("");
  const [majorErrors, setMajorErrors] = useState(0);
  const [minorErrors, setMinorErrors] = useState(0);
  const [score, setScore] = useState(10);
  const masteryLevel = masteryLevelForScore(score);
  const [tajweedNotes, setTajweedNotes] = useState<string[]>([]);
  const [teacherGuidance, setTeacherGuidance] = useState("");
  const [notes, setNotes] = useState("");
  const [supervisorNote, setSupervisorNote] = useState("");
  const [date, setDate] = useState(todayIso());

  // Audio recording - optional, uploaded alongside the record on submit.
  const [recordingState, setRecordingState] = useState<
    "idle" | "recording" | "recorded"
  >("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function releaseMicrophone() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function resetRecording() {
    releaseMicrophone();
    mediaRecorderRef.current = null;
    if (audioPreviewUrl) {
      URL.revokeObjectURL(audioPreviewUrl);
    }
    setAudioBlob(null);
    setAudioPreviewUrl(null);
    setRecordingState("idle");
    setRecordingSeconds(0);
  }

  // Always release the mic if the component unmounts mid-recording (e.g.
  // the whole page navigates away) - a closed dialog alone doesn't stop it.
  useEffect(() => releaseMicrophone, []);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        setRecordingState("recorded");
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecordingState("recording");
      setRecordingSeconds(0);
      timerRef.current = setInterval(
        () => setRecordingSeconds((s) => s + 1),
        1000,
      );
    } catch {
      toast.add({
        title: "تعذر الوصول للميكروفون",
        description: "تحقق من إذن الميكروفون في المتصفح ثم حاول مرة أخرى.",
        type: "error",
      });
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    releaseMicrophone();
  }

  /** Intercepts every dialog close (button, backdrop, Escape) to warn only while actively recording. */
  function handleDialogOpenChange(next: boolean) {
    if (!next && recordingState === "recording") {
      setConfirmStopOpen(true);
      return;
    }
    if (!next) {
      resetRecording();
    }
    onOpenChange(next);
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    listQuranSurahs().then(setSurahs);
    setStudentId(presetStudentId ? String(presetStudentId) : "");
    setRecitationType("new_memorization");
    setSurahNumber("");
    setToSurahNumber("");
    setFromVerse("1");
    setToVerse("1");
    setPagesCount("");
    setMajorErrors(0);
    setMinorErrors(0);
    setScore(10);
    setTajweedNotes([]);
    setTeacherGuidance("");
    setNotes("");
    setSupervisorNote("");
    setRecitationPoints("0");
    setDate(todayIso());
    resetRecording();
    setStep("record");
    setSavedStudentId(null);
    setNaType("new_memorization");
    setNaSurahNumber("");
    setNaFromVerse("");
    setNaToVerse("");
    setNaPagesCount("");
    setNaSuggestionReason(null);
    setNaDueDate("");
    setNaNotes("");
  }, [open, presetStudentId]);

  const selectedSurah = surahs.find((s) => String(s.number) === surahNumber);
  const selectedToSurah = surahs.find(
    (s) => String(s.number) === toSurahNumber,
  );
  const isMultiSurah =
    !!surahNumber && !!toSurahNumber && surahNumber !== toSurahNumber;
  const rangeSegments =
    surahNumber && toSurahNumber && Number(fromVerse) > 0 && Number(toVerse) > 0
      ? expandRecitationRange(
          Number(surahNumber),
          Number(fromVerse),
          Number(toSurahNumber),
          Number(toVerse),
        )
      : [];
  const estimatedPages =
    rangeSegments.length > 0
      ? Math.max(0.5, Math.round(segmentsPages(rangeSegments) * 2) / 2)
      : null;
  const surahItems = Object.fromEntries(
    surahs.map((s) => [
      String(s.number),
      `${s.name_ar} (${s.total_verses} آية)`,
    ]),
  );
  const surahOptions = surahs.map((s) => (
    <SelectItem key={s.number} value={String(s.number)}>
      {s.name_ar} ({s.total_verses} آية)
    </SelectItem>
  ));
  const naSelectedSurah = surahs.find(
    (s) => String(s.number) === naSurahNumber,
  );

  function toggleTajweedNote(note: string) {
    setTajweedNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note],
    );
  }

  function handleSubmit() {
    if (!studentId) {
      toast.add({ title: "اختر الطالب", type: "error" });
      return;
    }
    if (!surahNumber) {
      toast.add({ title: "اختر السورة", type: "error" });
      return;
    }
    if (!toSurahNumber) {
      toast.add({ title: "اختر سورة النهاية", type: "error" });
      return;
    }
    if (!fromVerse || !toVerse) {
      toast.add({ title: "حدد آيات المقطع", type: "error" });
      return;
    }
    if (
      (selectedSurah && Number(fromVerse) > selectedSurah.total_verses) ||
      (selectedToSurah && Number(toVerse) > selectedToSurah.total_verses)
    ) {
      toast.add({ title: "رقم الآية أكبر من عدد آيات السورة", type: "error" });
      return;
    }
    if (!isMultiSurah && Number(fromVerse) > Number(toVerse)) {
      toast.add({ title: "آية البداية بعد آية النهاية", type: "error" });
      return;
    }
    const segments = rangeSegments;
    if (segments.length === 0) {
      toast.add({ title: "حدد آيات المقطع", type: "error" });
      return;
    }
    const lastSegment = segments[segments.length - 1];
    const totalPages = pagesCount ? Number(pagesCount) : estimatedPages;
    const pointsTrimmed = recitationPoints.trim();
    if (
      canAddPoints &&
      pointsTrimmed !== "" &&
      pointsTrimmed !== "0" &&
      !/^\d+$/.test(pointsTrimmed)
    ) {
      toast.add({ title: "عدد النقاط يجب أن يكون رقمًا صحيحًا", type: "error" });
      return;
    }
    const pointsToAdd = canAddPoints ? Number(pointsTrimmed || 0) : 0;

    startTransition(async () => {
      const audioFile = audioBlob
        ? new File(
            [audioBlob],
            `recitation.${audioBlob.type.includes("mp4") ? "m4a" : "webm"}`,
            {
              type: audioBlob.type,
            },
          )
        : undefined;

      const result = await createMemorizationRecord(
        {
          student_id: Number(studentId),
          quran_circle_id: quranCircleId,
          recitation_type: recitationType,
          // Multi-surah: the BE fills surah_number/from/to from the first
          // segment, so the record still lists under its starting surah.
          ...(isMultiSurah
            ? { segments }
            : {
                surah_number: Number(surahNumber),
                from_verse: Number(fromVerse),
                to_verse: Number(toVerse),
              }),
          pages_count: totalPages ?? undefined,
          major_errors: majorErrors,
          minor_errors: minorErrors,
          score,
          mastery_level: masteryLevel,
          tajweed_notes: tajweedNotes,
          teacher_guidance: teacherGuidance || undefined,
          date,
          notes: notes || undefined,
          supervisor_note: supervisorNote || undefined,
        },
        audioFile,
      );

      if (!result.success) {
        toast.add({
          title: "تعذر تسجيل التسميع",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: "تم رصد وتثبيت التسميع",
        description: result.message,
        type: "success",
      });

      // The تسميع is saved either way; a failed points call only warns,
      // the teacher can add them from /points.
      if (pointsToAdd > 0) {
        const fromName = selectedSurah?.name_ar ?? "";
        const toName = isMultiSurah ? (selectedToSurah?.name_ar ?? "") : "";
        const pointsResult = await addPointAdjustment(Number(studentId), {
          axis: "learner",
          points: pointsToAdd,
          reason: `تسميع ${fromName}${toName ? ` - ${toName}` : ""}`.trim(),
        });
        toast.add(
          pointsResult.success
            ? {
                title: `تمت إضافة ${pointsToAdd} نقطة (محور المتعلم)`,
                type: "success",
              }
            : {
                title: "حُفظ التسميع لكن تعذرت إضافة النقاط",
                description: `${pointsResult.message} - يمكنك إضافتها من صفحة النقاط.`,
                type: "error",
              },
        );
      }
      resetRecording();
      onSuccess();

      // Move to step 2 instead of closing, pre-filled with a suggested next
      // portion. The plan is best-effort: a 404 just means no plan is set up
      // yet, and the suggestion then sizes itself from this تسميع instead.
      const savedId = Number(studentId);
      // The next portion continues after where this تسميع ended (its last
      // segment); its size comes from the whole تسميع.
      const recited = {
        recitationType,
        surah: lastSegment.surah_number,
        fromVerse: lastSegment.from_verse,
        toVerse: lastSegment.to_verse,
        pagesCount: totalPages,
        masteryLevel,
        descending:
          isMultiSurah && Number(surahNumber) > Number(toSurahNumber),
      };
      setSavedStudentId(savedId);
      setNaDueDate(circleMeetings ? (nextMeetingDate(circleMeetings) ?? "") : "");
      getStudentMemorizationPlan(savedId)
        .catch(() => null)
        .then((plan) => {
          const suggestion = suggestNextAssignment(recited, plan);
          if (!suggestion) {
            return;
          }
          setNaType(suggestion.type);
          setNaSurahNumber(String(suggestion.surah));
          setNaFromVerse(String(suggestion.fromVerse));
          setNaToVerse(String(suggestion.toVerse));
          setNaPagesCount(String(suggestion.pages));
          setNaSuggestionReason(suggestion.reason);
        });
      setStep("next-assignment");
    });
  }

  function handleSkipNextAssignment() {
    onOpenChange(false);
  }

  function handleSaveNextAssignment() {
    if (savedStudentId === null) {
      return;
    }
    if (naFromVerse && naToVerse && Number(naFromVerse) > Number(naToVerse)) {
      toast.add({ title: "آية البداية بعد آية النهاية", type: "error" });
      return;
    }
    startSavingNa(async () => {
      const result = await createNextAssignment({
        student_id: savedStudentId,
        quran_circle_id: quranCircleId,
        assignment_type: naType,
        surah_number: naSurahNumber ? Number(naSurahNumber) : null,
        from_verse: naFromVerse ? Number(naFromVerse) : null,
        to_verse: naToVerse ? Number(naToVerse) : null,
        pages_count: naPagesCount ? Number(naPagesCount) : null,
        due_date: naDueDate || null,
        notes: naNotes || null,
      });

      if (!result.success) {
        toast.add({
          title: "تعذر تسجيل الورد القادم",
          description: result.message,
          type: "error",
        });
        return;
      }

      toast.add({ title: "تم تحديد الورد القادم للطالب", type: "success" });
      onOpenChange(false);
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {step === "next-assignment" ? (
            <>
              <DialogHeader>
                <DialogTitle>الورد القادم للطالب</DialogTitle>
                <DialogDescription>
                  حدّد هدف الجلسة القادمة - مُعبَّأ تلقائيًا بما يلي التسميع
                  الحالي، يمكنك تعديله أو تخطيه.
                </DialogDescription>
              </DialogHeader>

              <FieldGroup className="gap-4">
                {naSuggestionReason ? (
                  <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-foreground">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
                    <p>اقتراح تلقائي: {naSuggestionReason}</p>
                  </div>
                ) : null}

                <Field>
                  <FieldLabel>نوع الورد</FieldLabel>
                  <Select
                    items={nextAssignmentTypeLabels}
                    value={naType}
                    onValueChange={(v) => setNaType(v as NextAssignmentType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(nextAssignmentTypeLabels).map(
                        ([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>السورة</FieldLabel>
                    <Select
                      items={Object.fromEntries(
                        surahs.map((s) => [String(s.number), s.name_ar]),
                      )}
                      value={naSurahNumber}
                      onValueChange={(v) => {
                        // Picking a different surah by hand: default to the
                        // whole surah, the teacher narrows it from there.
                        const picked = surahs.find(
                          (s) => String(s.number) === v,
                        );
                        setNaSurahNumber(v ?? "");
                        setNaFromVerse(picked ? "1" : "");
                        setNaToVerse(picked ? String(picked.total_verses) : "");
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر السورة" />
                      </SelectTrigger>
                      <SelectContent>
                        {surahs.map((s) => (
                          <SelectItem key={s.number} value={String(s.number)}>
                            {s.name_ar}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>عدد الأوجه (تقديري)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      step={0.5}
                      value={naPagesCount}
                      onChange={(e) => setNaPagesCount(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>من آية</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={naSelectedSurah?.total_verses}
                      value={naFromVerse}
                      onChange={(e) => setNaFromVerse(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>إلى آية</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={naSelectedSurah?.total_verses}
                      value={naToVerse}
                      onChange={(e) => setNaToVerse(e.target.value)}
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel>تاريخ الاستحقاق</FieldLabel>
                  <Input
                    type="date"
                    value={naDueDate}
                    onChange={(e) => setNaDueDate(e.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel>ملاحظات وتوجيهات (اختياري)</FieldLabel>
                  <Textarea
                    rows={2}
                    value={naNotes}
                    onChange={(e) => setNaNotes(e.target.value)}
                  />
                </Field>
              </FieldGroup>

              <DialogFooter className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingNa}
                  onClick={handleSkipNextAssignment}
                >
                  تخطي
                </Button>
                <Button
                  type="button"
                  disabled={isSavingNa}
                  onClick={handleSaveNextAssignment}
                >
                  {isSavingNa ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : null}
                  حفظ الورد القادم
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>تسجيل تسميع</DialogTitle>
                <DialogDescription>
                  رصد تسميع جديد للطالب مع تقييم الإتقان وملاحظات التجويد.
                </DialogDescription>
              </DialogHeader>

              <FieldGroup>
                <div className="grid grid-cols-2 gap-3">
                  {presetStudentId ? null : (
                    <Field>
                      <FieldLabel>الطالب</FieldLabel>
                      <Select
                        items={Object.fromEntries(
                          students.map((s) => [String(s.id), s.full_name]),
                        )}
                        value={studentId}
                        onValueChange={(v) => setStudentId(v ?? "")}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="اختر الطالب" />
                        </SelectTrigger>
                        <SelectContent>
                          {students.map((s) => (
                            <SelectItem key={s.id} value={String(s.id)}>
                              {s.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}
                  <Field>
                    <FieldLabel>نوع التسميع</FieldLabel>
                    <Select
                      items={recitationTypeLabels}
                      value={recitationType}
                      onValueChange={(v) =>
                        setRecitationType(v as RecitationType)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(recitationTypeLabels).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className="grid grid-cols-[1fr_7rem] gap-3">
                  <Field>
                    <FieldLabel>من سورة</FieldLabel>
                    <Select
                      items={surahItems}
                      value={surahNumber}
                      onValueChange={(v) => {
                        const s = surahs.find((x) => String(x.number) === v);
                        setSurahNumber(v ?? "");
                        setFromVerse("1");
                        // Defaults to a single-surah تسميع; the teacher widens
                        // it by picking a different end surah.
                        setToSurahNumber(v ?? "");
                        setToVerse(s ? String(s.total_verses) : "1");
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="اختر السورة" />
                      </SelectTrigger>
                      <SelectContent>{surahOptions}</SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>من آية</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={selectedSurah?.total_verses}
                      value={fromVerse}
                      onChange={(e) => setFromVerse(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-[1fr_7rem] gap-3">
                  <Field>
                    <FieldLabel>إلى سورة</FieldLabel>
                    <Select
                      items={surahItems}
                      value={toSurahNumber}
                      disabled={!surahNumber}
                      onValueChange={(v) => {
                        const s = surahs.find((x) => String(x.number) === v);
                        setToSurahNumber(v ?? "");
                        setToVerse(s ? String(s.total_verses) : "1");
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="نفس السورة" />
                      </SelectTrigger>
                      <SelectContent>{surahOptions}</SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>إلى آية</FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={selectedToSurah?.total_verses}
                      value={toVerse}
                      onChange={(e) => setToVerse(e.target.value)}
                    />
                  </Field>
                </div>

                {selectedSurah && !isMultiSurah ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="-mt-2 w-fit"
                    onClick={() => {
                      setFromVerse("1");
                      setToVerse(String(selectedSurah.total_verses));
                    }}
                  >
                    السورة كاملة ({selectedSurah.total_verses} آية)
                  </Button>
                ) : null}
                {isMultiSurah && rangeSegments.length > 0 ? (
                  <div className="-mt-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-foreground">
                    <p className="mb-1 font-semibold text-primary">
                      يشمل التسميع {rangeSegments.length} سور:
                    </p>
                    <p className="leading-relaxed">
                      {formatSegments(rangeSegments)}
                    </p>
                  </div>
                ) : null}

                <Field>
                  <FieldLabel>عدد الأوجه (تقديري)</FieldLabel>
                  <Input
                    type="number"
                    min={0}
                    step={0.5}
                    className="w-40"
                    placeholder={
                      estimatedPages !== null
                        ? `تلقائي: ${estimatedPages}`
                        : "0.5"
                    }
                    value={pagesCount}
                    onChange={(e) => setPagesCount(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>تسجيل صوتي لتلاوة الطالب (اختياري)</FieldLabel>
                  {recordingState === "idle" ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-fit"
                      onClick={startRecording}
                    >
                      <Mic className="size-4" />
                      ابدأ تسجيل التسميع بصوتك
                    </Button>
                  ) : recordingState === "recording" ? (
                    <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
                      <span className="relative flex size-2.5">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-75" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-destructive" />
                      </span>
                      <span className="text-sm font-semibold text-destructive">
                        جاري التسجيل - {formatDuration(recordingSeconds)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mr-auto"
                        onClick={stopRecording}
                      >
                        <Square className="size-4" />
                        إيقاف التسجيل
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                      {audioPreviewUrl ? (
                        <audio
                          controls
                          src={audioPreviewUrl}
                          className="h-9 flex-1"
                        />
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetRecording}
                      >
                        <Trash2 className="size-4" />
                        حذف التسجيل
                      </Button>
                    </div>
                  )}
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>أخطاء التوقف واللحن الجلي</FieldLabel>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() =>
                          setMajorErrors((n) => Math.max(0, n - 1))
                        }
                      >
                        <Minus className="size-4" />
                      </Button>
                      <span className="w-8 text-center text-base font-bold text-destructive">
                        {majorErrors}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => setMajorErrors((n) => n + 1)}
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                  </Field>
                  <Field>
                    <FieldLabel>التنبيهات والتردد واللحن الخفي</FieldLabel>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() =>
                          setMinorErrors((n) => Math.max(0, n - 1))
                        }
                      >
                        <Minus className="size-4" />
                      </Button>
                      <span className="w-8 text-center text-base font-bold text-foreground">
                        {minorErrors}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={() => setMinorErrors((n) => n + 1)}
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                  </Field>
                </div>

                <Field>
                  <FieldLabel>الدرجة المستحقة (من 10)</FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {scoreOptions.map((value) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={score === value ? "default" : "outline"}
                        onClick={() => setScore(value)}
                      >
                        {value}
                      </Button>
                    ))}
                  </div>
                </Field>

                <Field>
                  <FieldLabel>تقييم الإتقان (حسب الدرجة)</FieldLabel>
                  {/* Display only: follows the score above. */}
                  <div className="grid grid-cols-2 gap-2" aria-live="polite">
                    {(
                      Object.entries(masteryLevelLabels) as [
                        MasteryLevel,
                        string,
                      ][]
                    ).map(([value, label]) => (
                      <div
                        key={value}
                        aria-current={masteryLevel === value ? "true" : undefined}
                        className={cn(
                          "flex h-8 items-center justify-center rounded-lg border text-sm font-medium transition-colors",
                          masteryLevel === value
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground opacity-60",
                        )}
                      >
                        {label}
                      </div>
                    ))}
                  </div>
                </Field>

                {canAddPoints ? (
                  <Field>
                    <FieldLabel htmlFor="recitation-points">
                      نقاط التسميع (اختياري - محور المتعلم)
                    </FieldLabel>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {recitationPointOptions.map((value) => (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={
                            recitationPoints === String(value)
                              ? "default"
                              : "outline"
                          }
                          onClick={() => setRecitationPoints(String(value))}
                        >
                          {value === 0 ? "بدون نقاط" : `+${value}`}
                        </Button>
                      ))}
                      <Input
                        id="recitation-points"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={recitationPoints}
                        onChange={(e) => setRecitationPoints(e.target.value)}
                        className="w-20"
                      />
                    </div>
                  </Field>
                ) : null}

                <Field>
                  <FieldLabel>
                    ملاحظات التجويد والأداء (انقر للتحديد)
                  </FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {tajweedNoteOptions.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() => toggleTajweedNote(note)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                          tajweedNotes.includes(note)
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {note}
                      </button>
                    ))}
                  </div>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>تاريخ التسميع</FieldLabel>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel>توجيه الشيخ أو الواجب القادم للطالب</FieldLabel>
                  <Textarea
                    rows={2}
                    placeholder="مثال: بارك الله فيه، يُطلب منه إعادة تثبيت الربع الثاني غداً."
                    value={teacherGuidance}
                    onChange={(e) => setTeacherGuidance(e.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel>ملاحظات إضافية</FieldLabel>
                  <Textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel>ملاحظة للمشرف القرآني (اختياري)</FieldLabel>
                  <Textarea
                    rows={2}
                    placeholder="ملاحظة موجّهة تحديدًا لانتباه المشرف القرآني، مثال: طالب يحتاج متابعة خاصة."
                    value={supervisorNote}
                    onChange={(e) => setSupervisorNote(e.target.value)}
                  />
                </Field>
              </FieldGroup>

              <DialogFooter className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDialogOpenChange(false)}
                >
                  إلغاء
                </Button>
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={handleSubmit}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      جاري الحفظ...
                    </>
                  ) : (
                    "حفظ وتثبيت التسميع"
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmStopOpen} onOpenChange={setConfirmStopOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>إيقاف التسجيل الصوتي؟</AlertDialogTitle>
            <AlertDialogDescription>
              التسجيل الصوتي لا يزال قيد التشغيل. إغلاق النافذة الآن سيوقفه
              ويتجاهله، ولن يُحفظ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>متابعة التسجيل</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmStopOpen(false);
                resetRecording();
                onOpenChange(false);
              }}
            >
              إيقاف وإغلاق
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
