"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Mic, Minus, Plus, Square, Trash2 } from "lucide-react";
import {
  createMemorizationRecord,
  type MasteryLevel,
  type RecitationType,
} from "@/lib/api/resources/memorization-records";
import {
  listQuranSurahs,
  type QuranSurah,
} from "@/lib/api/resources/quran-surahs";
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
}

export function MemorizationRecordFormDialog({
  open,
  onOpenChange,
  onSuccess,
  students,
  quranCircleId,
  presetStudentId,
}: MemorizationRecordFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const [surahs, setSurahs] = useState<QuranSurah[]>([]);

  const [studentId, setStudentId] = useState("");
  const [recitationType, setRecitationType] =
    useState<RecitationType>("new_memorization");
  const [surahNumber, setSurahNumber] = useState("");
  const [fromVerse, setFromVerse] = useState("1");
  const [toVerse, setToVerse] = useState("1");
  const [pagesCount, setPagesCount] = useState("");
  const [majorErrors, setMajorErrors] = useState(0);
  const [minorErrors, setMinorErrors] = useState(0);
  const [score, setScore] = useState(10);
  const [masteryLevel, setMasteryLevel] = useState<MasteryLevel>("excellent");
  const [tajweedNotes, setTajweedNotes] = useState<string[]>([]);
  const [teacherGuidance, setTeacherGuidance] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(todayIso());

  // Audio recording — optional, uploaded alongside the record on submit.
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
  // the whole page navigates away) — a closed dialog alone doesn't stop it.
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
    setFromVerse("1");
    setToVerse("1");
    setPagesCount("");
    setMajorErrors(0);
    setMinorErrors(0);
    setScore(10);
    setMasteryLevel("excellent");
    setTajweedNotes([]);
    setTeacherGuidance("");
    setNotes("");
    setDate(todayIso());
    resetRecording();
  }, [open, presetStudentId]);

  const selectedSurah = surahs.find((s) => String(s.number) === surahNumber);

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
    if (!fromVerse || !toVerse) {
      toast.add({ title: "حدد آيات المقطع", type: "error" });
      return;
    }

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
          surah_number: Number(surahNumber),
          from_verse: Number(fromVerse),
          to_verse: Number(toVerse),
          pages_count: pagesCount ? Number(pagesCount) : undefined,
          major_errors: majorErrors,
          minor_errors: minorErrors,
          score,
          mastery_level: masteryLevel,
          tajweed_notes: tajweedNotes,
          teacher_guidance: teacherGuidance || undefined,
          date,
          notes: notes || undefined,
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
      resetRecording();
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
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
                  onValueChange={(v) => setRecitationType(v as RecitationType)}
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

            <Field>
              <FieldLabel>السورة</FieldLabel>
              <Select
                items={Object.fromEntries(
                  surahs.map((s) => [
                    String(s.number),
                    `${s.name_ar} (${s.total_verses} آية)`,
                  ]),
                )}
                value={surahNumber}
                onValueChange={(v) => {
                  setSurahNumber(v ?? "");
                  setFromVerse("1");
                  const s = surahs.find((x) => String(x.number) === v);
                  setToVerse(s ? String(s.total_verses) : "1");
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="اختر السورة" />
                </SelectTrigger>
                <SelectContent>
                  {surahs.map((s) => (
                    <SelectItem key={s.number} value={String(s.number)}>
                      {s.name_ar} ({s.total_verses} آية)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <div className="grid grid-cols-3 gap-3">
              <Field>
                <FieldLabel>من آية</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={fromVerse}
                  onChange={(e) => setFromVerse(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>إلى آية</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  value={toVerse}
                  onChange={(e) => setToVerse(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>عدد الأوجه (تقديري)</FieldLabel>
                <Input
                  type="number"
                  min={0}
                  step={0.5}
                  placeholder="0.5"
                  value={pagesCount}
                  onChange={(e) => setPagesCount(e.target.value)}
                />
              </Field>
            </div>
            {selectedSurah ? (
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
                    جاري التسجيل — {formatDuration(recordingSeconds)}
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
                    onClick={() => setMajorErrors((n) => Math.max(0, n - 1))}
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
                    onClick={() => setMinorErrors((n) => Math.max(0, n - 1))}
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
              <FieldLabel>تقييم الإتقان</FieldLabel>
              <div className="grid grid-cols-2 gap-2">
                {(
                  Object.entries(masteryLevelLabels) as [MasteryLevel, string][]
                ).map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    variant={masteryLevel === value ? "default" : "outline"}
                    onClick={() => setMasteryLevel(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </Field>

            <Field>
              <FieldLabel>ملاحظات التجويد والأداء (انقر للتحديد)</FieldLabel>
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
          </FieldGroup>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
            >
              إلغاء
            </Button>
            <Button type="button" disabled={isPending} onClick={handleSubmit}>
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
