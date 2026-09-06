import { getSurahName, MUSHAF_TOTAL_PAGES } from "@/lib/quran-surahs";

/**
 * Visualizes a memorization plan's start→end range as a segment on the
 * mushaf's 1-604 page scale. The plan has no target completion date to
 * measure real progress against, so this shows the target range itself
 * (not a completion percentage).
 */
export function QuranPlanRangeBar({
  startSurah,
  startPage,
  endSurah,
  endPage,
}: {
  startSurah: number | null;
  startPage: number | null;
  endSurah: number | null;
  endPage: number | null;
}) {
  const startLabel = `من: ${getSurahName(startSurah)}${startPage != null ? ` (ص ${startPage})` : ""}`;
  const endLabel = `إلى: ${getSurahName(endSurah)}${endPage != null ? ` (ص ${endPage})` : ""}`;

  if (startPage == null || endPage == null) {
    return (
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    );
  }

  const lowPage = Math.min(startPage, endPage);
  const highPage = Math.max(startPage, endPage);
  const leftPct = ((lowPage - 1) / MUSHAF_TOTAL_PAGES) * 100;
  const widthPct = ((highPage - lowPage + 1) / MUSHAF_TOTAL_PAGES) * 100;
  const lowLabel = startPage <= endPage ? startLabel : endLabel;
  const highLabel = startPage <= endPage ? endLabel : startLabel;

  return (
    <div className="space-y-2">
      <div dir="ltr" className="relative h-3 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 rounded-full bg-primary"
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </div>
    </div>
  );
}
