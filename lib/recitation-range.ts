import type { MemorizationSegment } from "@/lib/api/resources/memorization-records";
import { pagesBetween, surahVerseCount } from "@/lib/quran-pages";
import { getSurahName } from "@/lib/quran-surahs";

// A تسميع can span several surahs ("من سورة النبأ آية 1 إلى سورة الأعلى آية
// 19"). The BE stores that as `segments` - one {surah, from, to} entry per
// surah - so this expands a from/to pair into those segments. Both
// directions work: a start surah after the end surah (e.g. reciting جزء عمّ
// from الناس back toward النبأ) walks the Mushaf backwards surah by surah.
// The first segment runs from `fromVerse` to its surah's end, the last from
// verse 1 to `toVerse`, everything between is whole.

export function expandRecitationRange(
  fromSurah: number,
  fromVerse: number,
  toSurah: number,
  toVerse: number,
): MemorizationSegment[] {
  if (fromSurah === toSurah) {
    return [
      {
        surah_number: fromSurah,
        surah_name: getSurahName(fromSurah),
        from_verse: fromVerse,
        to_verse: toVerse,
      },
    ];
  }

  const step = fromSurah < toSurah ? 1 : -1;
  const segments: MemorizationSegment[] = [];
  for (let surah = fromSurah; ; surah += step) {
    const isFirst = surah === fromSurah;
    const isLast = surah === toSurah;
    segments.push({
      surah_number: surah,
      surah_name: getSurahName(surah),
      from_verse: isFirst ? fromVerse : 1,
      to_verse: isLast ? toVerse : surahVerseCount(surah),
    });
    if (isLast) {
      break;
    }
  }
  return segments;
}

/** Approximate Mushaf pages covered by all segments together. */
export function segmentsPages(segments: MemorizationSegment[]): number {
  return segments.reduce(
    (sum, s) => sum + pagesBetween(s.surah_number, s.from_verse, s.to_verse),
    0,
  );
}

/** "النبأ (1-40) + النازعات (1-46)" - one line for a table cell. */
export function formatSegments(segments: MemorizationSegment[]): string {
  return segments
    .map(
      (s) =>
        `${getSurahName(s.surah_number)} (${s.from_verse}-${s.to_verse})`,
    )
    .join(" + ");
}

/** A record's recited portion, preferring its segments over the single-surah fields. */
export function formatRecordPortion(record: {
  segments?: MemorizationSegment[] | null;
  surah_number: number | null;
  from_verse: number | null;
  to_verse: number | null;
}): string {
  if (record.segments && record.segments.length > 0) {
    return formatSegments(record.segments);
  }
  return `${getSurahName(record.surah_number)} (${record.from_verse ?? "-"}-${record.to_verse ?? "-"})`;
}
