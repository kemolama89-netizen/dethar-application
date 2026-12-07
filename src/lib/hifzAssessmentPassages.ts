// The optional first estimate in «خطتي» (Phase 4; redesigned 2026-12-07): an adaptive, self-assessed
// estimate. Verse references only — the text itself is read from lib/quranText.ts at display time and
// never typed, changed or stored here.
//
// What changed on 2026-12-07 (user's brief):
//  - Never Juz Amma, never short surahs: passages come only from the six long surahs below.
//  - Each passage begins at a quarter-hizb start (the Mushaf's own division points, from the app's
//    Tanzil metadata, lib/quranMeta.ts QUARTER_STARTS), so they are spread through each surah, not only
//    its beginning, and extends verse by verse to its difficulty's length in Mushaf pages — never past
//    the next quarter or the surah's end.
//  - Never a passage the user registered as memorized («محفوظي»), and never one already offered (in
//    this estimate or an earlier one); «أعرف هذا المقطع» simply offers another.
//  - Adaptive: it starts short and grows while recall stays comfortable, and ends when it doesn't.
//  - The strength of what the user already memorized is a separate answer, from their own self-assessment
//    (two questions and the statuses they set themselves) — never inferred from how much is registered.
// No microphone, recording or recitation checking anywhere.
import { QUARTER_STARTS } from "./quranMeta";
import { ayahCount, uncovered } from "./hifzMemorized";
import type { HifzStatus, MemorizedRange, Segment } from "./hifzMemorized";
import { segmentsWeight } from "./hifzPlanModel";
import type { Outcome } from "./hifzPlanModel";

/** Al-Baqarah, Aal-Imran, An-Nisa, Al-Ma'idah, Al-An'am, Al-A'raf. */
export const ASSESSMENT_SURAHS: readonly number[] = [2, 3, 4, 5, 6, 7];

/** The difficulty steps, as a passage's length in Mushaf pages: about ¼, ½, ¾ and a whole page. */
export const ASSESSMENT_TIERS: readonly number[] = [0.25, 0.5, 0.75, 1];

/** At most this many passages in one estimate (passages replaced by «أعرف هذا المقطع» don't count). */
export const MAX_ASSESSMENT_PASSAGES = 6;

const same = (a: Segment, b: Segment) => a.surah === b.surah && a.from === b.from && a.to === b.to;
const overlaps = (a: Segment, b: Segment) => a.surah === b.surah && a.from <= b.to && b.from <= a.to;

/** The quarter-hizb starts inside the six surahs, with where each quarter's room ends (the next quarter or the surah's end). */
function quarterRooms(): { surah: number; from: number; last: number }[] {
  const out: { surah: number; from: number; last: number }[] = [];
  QUARTER_STARTS.forEach(([surah, ayah], i) => {
    if (!ASSESSMENT_SURAHS.includes(surah)) return;
    const next = QUARTER_STARTS[i + 1];
    const last = next && next[0] === surah ? next[1] - 1 : ayahCount(surah);
    if (last >= ayah) out.push({ surah, from: ayah, last });
  });
  return out;
}

/**
 * The passage of about `pages` Mushaf pages that begins at a quarter's start: whole verses, the fewest
 * that reach the length, and never past the quarter's room. Null where the room is too short.
 */
export function passageFrom(surah: number, from: number, last: number, pages: number): Segment | null {
  let to = from;
  while (segmentsWeight([{ surah, from, to }]) < pages - 1e-9) {
    if (to >= last) return null;
    to++;
  }
  return { surah, from, to };
}

/**
 * Every candidate at a difficulty step: from the six surahs only, at quarter starts, none touching a
 * registered range or a passage in `avoid` (already offered). Interleaved by surah, so consecutive
 * picks come from different surahs and different places.
 */
export function assessmentCandidates(tier: number, ranges: readonly Segment[], avoid: readonly Segment[] = []): Segment[] {
  const pages = ASSESSMENT_TIERS[tier];
  if (pages === undefined) return [];
  const bySurah = new Map<number, Segment[]>();
  for (const room of quarterRooms()) {
    const p = passageFrom(room.surah, room.from, room.last, pages);
    if (!p) continue;
    // Wholly unregistered: not one of its verses is in «محفوظي».
    const free = uncovered(ranges, p);
    if (free.length !== 1 || !same(free[0], p)) continue;
    if (avoid.some((a) => overlaps(a, p))) continue;
    bySurah.set(p.surah, [...(bySurah.get(p.surah) ?? []), p]);
  }
  const lists = ASSESSMENT_SURAHS.map((s) => bySurah.get(s) ?? []);
  const out: Segment[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

/**
 * The next passage at a step: a random candidate, preferring a surah other than the last one shown.
 * `random` returns [0, 1) (Math.random; a fixed one in tests). Null when no candidate is left.
 */
export function pickAssessmentPassage(tier: number, ranges: readonly Segment[], avoid: readonly Segment[], random: () => number = Math.random): Segment | null {
  const all = assessmentCandidates(tier, ranges, avoid);
  if (!all.length) return null;
  const lastSurah = avoid.length ? avoid[avoid.length - 1].surah : null;
  const fresh = all.filter((s) => s.surah !== lastSurah);
  const pool = fresh.length ? fresh : all;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

export type AssessmentStep = { tier: number; outcome: Outcome };

/**
 * After each rated passage: the next step, or "done". Comfortable recall (easy, ok) moves one step up;
 * a first hesitation at a step tries that step once more with another passage; a second hesitation, or
 * needing to look, or not managing it, ends the estimate. Never more than MAX_ASSESSMENT_PASSAGES.
 */
export function nextAssessmentTier(steps: readonly AssessmentStep[]): number | "done" {
  const last = steps[steps.length - 1];
  if (!last) return 0;
  if (steps.length >= MAX_ASSESSMENT_PASSAGES) return "done";
  if (last.outcome === "looked" || last.outcome === "failed") return "done";
  if (last.outcome === "hesitated") {
    const hesitatedHere = steps.filter((s) => s.tier === last.tier && s.outcome === "hesitated").length;
    return hesitatedHere >= 2 ? "done" : last.tier;
  }
  return last.tier + 1 < ASSESSMENT_TIERS.length ? last.tier + 1 : "done";
}

/** The longest step recalled comfortably (easy or ok), as its length in pages; null when none was. */
export function comfortableAmount(steps: readonly AssessmentStep[]): number | null {
  const ok = steps.filter((s) => s.outcome === "easy" || s.outcome === "ok").map((s) => s.tier);
  return ok.length ? ASSESSMENT_TIERS[Math.max(...ok)] : null;
}

// ——— Strength of what is already memorized (self-assessment only) ——————————————————————————

/** «عند مراجعة محفوظك، كم تحتاج إلى النظر في المصحف؟» */
export type LookAnswer = "rarely" | "sometimes" | "often";
/** «متى راجعت أغلب محفوظك آخر مرة؟» */
export type LastRevisionAnswer = "week" | "month" | "longer";
export type Strength = "steady" | "needs-review" | "needs-much-review";

export type StrengthAnswers = { look: LookAnswer; lastRevision: LastRevisionAnswer };

/**
 * The strength of the registered memorization, from the user's two answers and the statuses they set
 * on their own ranges (a large share marked «يحتاج مراجعة» counts). Coverage — how much is
 * registered — plays no part: a large memorization can still need revision. Null with nothing registered.
 */
export function memorizationStrength(answers: StrengthAnswers, ranges: readonly MemorizedRange[]): Strength | null {
  const verses = (status?: HifzStatus) => ranges.filter((r) => !status || r.status === status).reduce((n, r) => n + r.to - r.from + 1, 0);
  const total = verses();
  if (total === 0) return null;
  const score =
    { rarely: 0, sometimes: 1, often: 2 }[answers.look] +
    { week: 0, month: 1, longer: 2 }[answers.lastRevision] +
    (verses("needs-review") / total > 0.3 ? 1 : 0);
  return score <= 1 ? "steady" : score <= 3 ? "needs-review" : "needs-much-review";
}
