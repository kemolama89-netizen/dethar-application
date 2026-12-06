// The optional first estimate's passages (Phase 4): verse references only; the text itself is read
// from lib/quranText.ts at display time. Short, moderate and longer tiers.
import { uncovered } from "./hifzMemorized";
import type { MemorizedRange, Segment } from "./hifzMemorized";

/** Candidates by tier, as verse references only. The first one not already registered is used. */
const TIERS: Segment[][] = [
  [
    { surah: 103, from: 1, to: 3 },
    { surah: 108, from: 1, to: 3 },
    { surah: 97, from: 1, to: 5 },
    { surah: 95, from: 1, to: 8 },
  ],
  [
    { surah: 87, from: 1, to: 9 },
    { surah: 91, from: 1, to: 10 },
    { surah: 67, from: 1, to: 5 },
    { surah: 78, from: 1, to: 11 },
  ],
  [
    { surah: 59, from: 22, to: 24 },
    { surah: 18, from: 1, to: 5 },
    { surah: 36, from: 1, to: 12 },
    { surah: 2, from: 284, to: 286 },
  ],
];

export function assessmentPassages(ranges: readonly MemorizedRange[]): Segment[] {
  return TIERS.map((tier) => tier.find((s) => uncovered(ranges, s).length === 1 && uncovered(ranges, s)[0].to - uncovered(ranges, s)[0].from === s.to - s.from) ?? tier[0]);
}
