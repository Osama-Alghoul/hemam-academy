import type {
  MasteryLevel,
  RecitationType,
} from "@/lib/api/resources/memorization-records";
import type { NextAssignmentType } from "@/lib/api/resources/next-assignments";
import {
  pagesBetween,
  rangeForPages,
  surahVerseCount,
} from "@/lib/quran-pages";

// Suggests a student's next memorization portion (الورد القادم) from the
// تسميع the teacher just recorded, so the next-assignment step of
// MemorizationRecordFormDialog opens pre-filled. Only a suggestion: every
// field stays editable in the dialog.

export interface RecitedPortion {
  recitationType: RecitationType;
  surah: number;
  fromVerse: number;
  toVerse: number;
  /** What the teacher entered as عدد الأوجه, if anything. */
  pagesCount?: number | null;
  masteryLevel: MasteryLevel;
  /** The تسميع itself ran backwards across surahs (e.g. الناس → النبأ). */
  descending?: boolean;
}

export interface PlanHint {
  weekly_target_pages: number | null;
  start_surah: number | null;
  end_surah: number | null;
}

export interface NextAssignmentSuggestion {
  type: NextAssignmentType;
  surah: number;
  fromVerse: number;
  toVerse: number;
  pages: number;
  /** One line shown to the teacher explaining where the numbers came from. */
  reason: string;
}

function roundToHalf(n: number): number {
  return Math.max(0.5, Math.round(n * 2) / 2);
}

function nextTypeFor(recitationType: RecitationType): NextAssignmentType {
  if (recitationType === "review") {
    return "review";
  }
  if (recitationType === "combined") {
    return "combined";
  }
  return "new_memorization";
}

export function suggestNextAssignment(
  recited: RecitedPortion,
  plan: PlanHint | null,
): NextAssignmentSuggestion | null {
  const type = nextTypeFor(recited.recitationType);

  // Not mastered: the next session repeats the same portion.
  if (recited.masteryLevel === "needs_repeat") {
    return {
      type,
      surah: recited.surah,
      fromVerse: recited.fromVerse,
      toVerse: recited.toVerse,
      pages: roundToHalf(
        recited.pagesCount ||
          pagesBetween(recited.surah, recited.fromVerse, recited.toVerse),
      ),
      reason: "المقطع يحتاج إعادة، فاقتُرح إعادة تسميع نفس المقطع.",
    };
  }

  // Direction through the Mushaf: a plan from a later surah to an earlier
  // one (e.g. starting at جزء عمّ) moves backwards surah by surah. Inside a
  // surah it's always forward. Without a plan, a تسميع that itself ran
  // backwards across surahs keeps going that way.
  const descending =
    (!!plan?.start_surah &&
      !!plan.end_surah &&
      plan.start_surah > plan.end_surah) ||
    (!plan && !!recited.descending);

  let surah = recited.surah;
  let fromVerse = recited.toVerse + 1;
  if (fromVerse > surahVerseCount(surah)) {
    if (plan?.end_surah && surah === plan.end_surah) {
      return null; // finished the plan; nothing sensible to suggest
    }
    surah = descending ? surah - 1 : surah + 1;
    fromVerse = 1;
  }
  if (surah < 1 || surah > 114) {
    return null;
  }

  const planPages =
    plan?.weekly_target_pages && plan.weekly_target_pages > 0
      ? plan.weekly_target_pages
      : null;
  const amount =
    planPages ??
    roundToHalf(
      recited.pagesCount ||
        pagesBetween(recited.surah, recited.fromVerse, recited.toVerse),
    );

  const range = rangeForPages(surah, fromVerse, amount);
  const clipped = range.pages + 0.25 < amount;

  const amountText = `${amount} وجه`;
  let reason = planPages
    ? `حسب خطة الطالب (${amountText} لكل جلسة).`
    : `بنفس مقدار التسميع الحالي (${amountText}).`;
  if (clipped) {
    reason += " توقف الاقتراح عند نهاية السورة.";
  }

  return {
    type,
    surah,
    fromVerse,
    toVerse: range.toVerse,
    pages: roundToHalf(range.pages),
    reason,
  };
}
