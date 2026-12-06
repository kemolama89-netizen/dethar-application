// The Qur'an memorization map's model (Phase 3): which verses of a surah or a juz' are registered,
// and with which status — as runs along the verses. A partial surah is drawn partial: only the
// registered verses take a status colour, the rest stay «غير محفوظ».
import { HIFZ_STATUSES, ayahCount, coverage, juzSegments, pagesSegments, rangePlace, surahSegment } from "./hifzMemorized";
import type { HifzStatus, MemorizedRange, Segment } from "./hifzMemorized";

export type Run = { surah: number; from: number; to: number; status: HifzStatus | null };

/** The segments as runs: registered stretches with their status, and the gaps between (status null). */
export function runsFor(ranges: readonly MemorizedRange[], segments: readonly Segment[]): Run[] {
  const out: Run[] = [];
  for (const seg of segments) {
    const inSurah = ranges.filter((r) => r.surah === seg.surah && r.to >= seg.from && r.from <= seg.to).sort((a, b) => a.from - b.from);
    let next = seg.from;
    for (const r of inSurah) {
      const a = Math.max(r.from, seg.from);
      const b = Math.min(r.to, seg.to);
      if (a > next) out.push({ surah: seg.surah, from: next, to: a - 1, status: null });
      out.push({ surah: seg.surah, from: a, to: b, status: r.status });
      next = b + 1;
    }
    if (next <= seg.to) out.push({ surah: seg.surah, from: next, to: seg.to, status: null });
  }
  return out;
}

export type PlaceSummary = { total: number; memorized: number; state: "none" | "partial" | "whole"; byStatus: Record<HifzStatus, number> };

function summarize(ranges: readonly MemorizedRange[], segments: readonly Segment[]): PlaceSummary {
  const c = coverage(ranges, segments);
  return { ...c, state: c.memorized === 0 ? "none" : c.memorized === c.total ? "whole" : "partial" };
}
export const surahSummary = (ranges: readonly MemorizedRange[], surah: number) => summarize(ranges, surahSegment(surah));
export const juzSummary = (ranges: readonly MemorizedRange[], juz: number) => summarize(ranges, juzSegments(juz));

// ——— Pages (Mushaf pages of the app's own edition, lib/quranMeta.ts) ———————————————————

/** A Mushaf page: only its registered verses count; the rest of the page stays «غير محفوظ». */
export const pageSummary = (ranges: readonly MemorizedRange[], page: number) => summarize(ranges, pagesSegments(page, page));
/** A page's verses as runs, in reading order: registered stretches with their status, and the gaps. */
export const pageRuns = (ranges: readonly MemorizedRange[], page: number) => runsFor(ranges, pagesSegments(page, page));

/** The Mushaf pages a juz' touches, first to last (a page shared with the next juz' is included). */
export function juzPages(juz: number): number[] {
  const segs = juzSegments(juz);
  if (!segs.length) return [];
  const first = rangePlace(segs[0].surah, segs[0].from, segs[0].from).pageFrom;
  const last = segs[segs.length - 1];
  const end = rangePlace(last.surah, last.to, last.to).pageTo;
  return Array.from({ length: end - first + 1 }, (_, i) => first + i);
}

/** The status covering most of the registered verses (for one-word summaries). */
export function mainStatus(byStatus: Record<HifzStatus, number>): HifzStatus | null {
  let best: HifzStatus | null = null;
  for (const s of HIFZ_STATUSES) if (byStatus[s] > 0 && (best === null || byStatus[s] > byStatus[best])) best = s;
  return best;
}

/** Status colours, four distinct hues; «جديد» is also striped and «يحتاج مراجعة» hatched,
 *  and every place also says its status in words, so nothing depends on colour alone. */
export const STATUS_COLOR: Record<HifzStatus | "none", string> = {
  new: "#c9a24f",
  consolidating: "#5f86b3",
  good: "#4f8a5e",
  "needs-review": "#b6584b",
  none: "rgba(128, 128, 128, 0.22)",
};

export function statusFill(status: HifzStatus | null): string {
  if (status === "needs-review") return `repeating-linear-gradient(135deg, ${STATUS_COLOR["needs-review"]} 0 5px, #8f3f35 5px 8px)`;
  if (status === "new") return `repeating-linear-gradient(90deg, ${STATUS_COLOR.new} 0 4px, #f3e2b3 4px 6px)`;
  return STATUS_COLOR[status ?? "none"];
}

export const versesIn = (surah: number) => ayahCount(surah);
