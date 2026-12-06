// «الحفظ والمراجعة», daily revision program, Phase 2 (2026-12-05): the coverage engine.
// Pure functions over the coverage state (lib/hifzRevisionSettings.ts `CoverageState`) and the Phase 3
// map (lib/hifzMemorized.ts, the only record of what is memorized). Nothing calls them yet: no day
// plan, screen, storage or notification uses this module in this phase.
//
// A round is one pass through ALL registered memorization, in Mushaf order (D3), starting at the first
// registered page (D4). Coverage is kept per verse, so:
//   · only revision from memory counts (activity "revision"); reading from the Mushaf, listening,
//     recall tests and new memorization never do (D1);
//   · only the registered verses actually revised count; part of a page is never the whole page;
//   · every revision from memory counts toward the current round, whatever its source: the coverage
//     portion, the recent ladder, the weak-passage queue, or Five Fortresses near/far review. The
//     portion then lists only what is still uncovered, so nothing is revised twice for coverage (D2);
//   · a verse is counted once per round; a repeat adds nothing and keeps the first day;
//   · the bookmark moves only forward in Mushaf order. Pages left uncovered behind it (registered after
//     it passed, or revised only in part) form a catch-up pass at the end; the bookmark stays put;
//   · a round closes only when every registered verse is covered; it is logged and the next round
//     starts at the first registered page;
//   · a missed day records nothing, so nothing moves.
// Under Five Fortresses the bookmark only displays progress: callers must not ask it for a portion.
import { memorizedByPage } from "./hifzPlanEngine";
import type { MemorizedRange, Segment } from "./hifzMemorized";
import { juzOfPage, segmentsWeight } from "./hifzPlanModel";
import { SURAH_META } from "./quranMeta";
import type { CoverageSource, CoverageSpan, CoverageState } from "./hifzRevisionSettings";

/** What the user did. Only "revision" (from memory) counts toward coverage. */
export type CoverageActivity = "revision" | "reading" | "listening" | "recall-test" | "new-memorization";

export type RevisionRecord = { activity: CoverageActivity; source: CoverageSource; segments: readonly Segment[]; day: number };

/** One page of a portion: only its registered verses not yet covered this round. */
export type PortionItem = { page: number; segments: Segment[]; weight: number; catchUp: boolean };

export type CoverageProgress = {
  round: number;
  roundStartedDay: number;
  /** In pages; a partial page counts as its fraction. */
  totalWeight: number;
  coveredWeight: number;
  remainingWeight: number;
  totalPages: number;
  fullyCoveredPages: number;
  /** The bookmark, or null when nothing registered remains ahead of it this round. */
  bookmarkPage: number | null;
  bookmarkJuz: number | null;
  /** Uncovered pages behind the bookmark, for the catch-up pass, in Mushaf order. */
  catchUpPages: number[];
  finishedRounds: number;
};

const key = (surah: number, ayah: number) => surah * 1000 + ayah;
const round2 = (x: number) => Math.round(x * 100) / 100;

type Unit = { page: number; segments: Segment[] };

/** Registered verses by page, in Mushaf order. */
function units(ranges: readonly MemorizedRange[]): Unit[] {
  return [...memorizedByPage(ranges)]
    .map(([page, { segments }]) => ({ page, segments: [...segments].sort((a, b) => a.surah - b.surah || a.from - b.from) }))
    .sort((a, b) => a.page - b.page);
}

function coveredSet(spans: readonly CoverageSpan[]): Set<number> {
  const set = new Set<number>();
  for (const s of spans) for (let a = s.from; a <= s.to; a++) set.add(key(s.surah, a));
  return set;
}

/** The verses of `segments` for which `keep` is true, as maximal runs. */
function runs(segments: readonly Segment[], keep: (surah: number, ayah: number) => boolean): Segment[] {
  const out: Segment[] = [];
  for (const s of segments) {
    const last = SURAH_META[s.surah - 1]?.ayahCount ?? 0;
    let start = 0;
    for (let a = Math.max(1, s.from); a <= Math.min(s.to, last) + 1; a++) {
      const k = a <= Math.min(s.to, last) && keep(s.surah, a);
      if (k && !start) start = a;
      if (!k && start) {
        out.push({ surah: s.surah, from: start, to: a - 1 });
        start = 0;
      }
    }
  }
  return out;
}

/** Each registered page with its verses still uncovered this round (pages fully covered omitted). */
function openUnits(ranges: readonly MemorizedRange[], covered: Set<number>): Unit[] {
  return units(ranges)
    .map((u) => ({ page: u.page, segments: runs(u.segments, (s, a) => !covered.has(key(s, a))) }))
    .filter((u) => u.segments.length > 0);
}

/** The first page at or after the stored bookmark that still has uncovered registered verses. */
function bookmarkOf(state: CoverageState, open: readonly Unit[]): number | null {
  const from = state.cursorPage ?? 0;
  return open.find((u) => u.page >= from)?.page ?? null;
}

/** Round 1, the bookmark on the first registered page (D4), or null when nothing is registered yet. */
export function startCoverage(ranges: readonly MemorizedRange[], day: number): CoverageState {
  return { round: 1, roundStartedDay: day, cursorPage: units(ranges)[0]?.page ?? null, spans: [], rounds: [] };
}

/**
 * Brings the state in line with the map: moves the bookmark forward past covered or removed pages,
 * and closes the round when every registered verse is covered. Never moves the bookmark back within
 * a round. Returns the same object when nothing changes.
 */
export function syncCoverage(state: CoverageState, ranges: readonly MemorizedRange[], day: number): CoverageState {
  const all = units(ranges);
  if (!all.length) return state;
  const open = openUnits(ranges, coveredSet(state.spans));
  if (!open.length) {
    const pages = round2(segmentsWeight(all.flatMap((u) => u.segments)));
    return {
      round: state.round + 1,
      roundStartedDay: day,
      cursorPage: all[0].page,
      spans: [],
      rounds: [...state.rounds, { round: state.round, startedDay: state.roundStartedDay, endedDay: day, pages }],
    };
  }
  const page = bookmarkOf(state, open);
  return page !== null && page !== state.cursorPage ? { ...state, cursorPage: page } : state;
}

/**
 * Records a revision the user reported. Anything but revision from memory is ignored. Only the
 * registered verses inside `segments` that are not yet covered this round are added, with the day
 * and the source; the bookmark then moves forward past pages now fully covered, and the round closes
 * if nothing remains. Returns the same object when nothing new was revised.
 */
export function recordRevision(state: CoverageState, ranges: readonly MemorizedRange[], rec: RevisionRecord): CoverageState {
  if (rec.activity !== "revision") return state;
  const registered = new Set<number>();
  for (const u of units(ranges)) for (const s of u.segments) for (let a = s.from; a <= s.to; a++) registered.add(key(s.surah, a));
  const covered = coveredSet(state.spans);
  const fresh = runs(rec.segments, (s, a) => registered.has(key(s, a)) && !covered.has(key(s, a)));
  // A verse listed twice in the same record is still one verse.
  const seen = new Set<number>();
  const spans: CoverageSpan[] = [];
  for (const seg of fresh) {
    for (const r of runs([seg], (s, a) => !seen.has(key(s, a)))) {
      for (let a = r.from; a <= r.to; a++) seen.add(key(r.surah, a));
      spans.push({ ...r, day: rec.day, source: rec.source });
    }
  }
  if (!spans.length) return state;
  return syncCoverage({ ...state, spans: [...state.spans, ...spans] }, ranges, rec.day);
}

/**
 * The next coverage portion: whole pages from the bookmark, in Mushaf order, up to `maxPages` (a
 * partial page counts as its fraction), always at least one page while anything remains. Pages
 * already covered this round are skipped, a partly covered page offers only its uncovered verses,
 * and nothing past the end of the round is offered. When the pages ahead run out, the catch-up pages
 * behind the bookmark follow, flagged `catchUp`. The day's amount is the caller's decision.
 */
export function coveragePortion(state: CoverageState, ranges: readonly MemorizedRange[], maxPages: number): PortionItem[] {
  const open = openUnits(ranges, coveredSet(state.spans));
  const page = bookmarkOf(state, open);
  const ahead = page === null ? [] : open.filter((u) => u.page >= page);
  const behind = open.filter((u) => page === null || u.page < page);
  const ordered = [...ahead.map((u) => ({ u, catchUp: false })), ...behind.map((u) => ({ u, catchUp: true }))];
  const out: PortionItem[] = [];
  let total = 0;
  for (const { u, catchUp } of ordered) {
    const weight = segmentsWeight(u.segments);
    if (out.length && !(total + weight <= maxPages + 1e-9)) break;
    out.push({ page: u.page, segments: u.segments, weight, catchUp });
    total += weight;
  }
  return out;
}

/** Partial completion: the part of a portion done when the user reached `page` (inclusive). */
export function portionThrough(items: readonly PortionItem[], page: number): Segment[] {
  const done: Segment[] = [];
  for (const it of items) {
    if (it.page > page) break;
    done.push(...it.segments);
  }
  return done;
}

/** Progress for display. */
export function coverageProgress(state: CoverageState, ranges: readonly MemorizedRange[]): CoverageProgress {
  const all = units(ranges);
  const covered = coveredSet(state.spans);
  const open = openUnits(ranges, covered);
  const totalWeight = segmentsWeight(all.flatMap((u) => u.segments));
  const remainingWeight = segmentsWeight(open.flatMap((u) => u.segments));
  const bookmarkPage = bookmarkOf(state, open);
  return {
    round: state.round,
    roundStartedDay: state.roundStartedDay,
    totalWeight,
    coveredWeight: totalWeight - remainingWeight,
    remainingWeight,
    totalPages: all.length,
    fullyCoveredPages: all.length - open.length,
    bookmarkPage,
    bookmarkJuz: bookmarkPage === null ? null : juzOfPage(bookmarkPage),
    catchUpPages: open.filter((u) => bookmarkPage === null || u.page < bookmarkPage).map((u) => u.page),
    finishedRounds: state.rounds.length,
  };
}
