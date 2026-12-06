// @vitest-environment jsdom
// The coverage engine (daily revision program, Phase 2): the approved rules, one block each, then a
// check over many random registration and revision histories.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, pagesSegments, removeMemorized } from "./hifzMemorized";
import type { HifzMemorizedState, MemorizedRange, Segment } from "./hifzMemorized";
import { emptyPlan, segmentsWeight, verseOnPage } from "./hifzPlanModel";
import { completeTask, ensureDay, startPlan } from "./hifzPlanEngine";
import { coveragePortion, coverageProgress, portionThrough, recordRevision, startCoverage, syncCoverage } from "./hifzCoverage";
import type { CoverageActivity, RevisionRecord } from "./hifzCoverage";
import type { CoverageSource, CoverageState } from "./hifzRevisionSettings";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const DAY = 20_000;

/** Registers each page as its own record(s), so a page can be removed on its own. */
const withPages = (pages: number[], mem = EMPTY) =>
  pages.reduce((m, p) => addMemorized(m, pagesSegments(p, p), { status: "good", addedAs: { kind: "page", page: p } }).state, mem);
const withSegments = (segs: Segment[], mem = EMPTY) => addMemorized(mem, segs, { status: "good", addedAs: { kind: "ayahs" } }).state;
const page = (p: number) => pagesSegments(p, p);
const rev = (segments: Segment[], day = DAY, source: CoverageSource = "coverage", activity: CoverageActivity = "revision"): RevisionRecord => ({ activity, source, segments, day });
const progress = (s: CoverageState, mem: HifzMemorizedState) => coverageProgress(s, mem.ranges);
const portionPages = (s: CoverageState, mem: HifzMemorizedState, max: number) => coveragePortion(s, mem.ranges, max).map((i) => i.page);
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 9);

beforeEach(() => localStorage.clear());

describe("starting a round", () => {
  it("round 1 starts at the first registered page in Mushaf order (D4), whatever the order of registration", () => {
    const mem = withPages([40, 7, 22]);
    const s = startCoverage(mem.ranges, DAY);
    expect(s).toEqual({ round: 1, roundStartedDay: DAY, cursorPage: 7, spans: [], rounds: [] });
    expect(portionPages(s, mem, 3)).toEqual([7, 22, 40]);
  });

  it("with nothing registered the bookmark is empty and nothing is offered; it lands on the first page once something is", () => {
    const s = startCoverage([], DAY);
    expect(s.cursorPage).toBeNull();
    expect(coveragePortion(s, [], 5)).toEqual([]);
    expect(syncCoverage(s, [], DAY)).toBe(s);
    const mem = withPages([12, 9]);
    expect(syncCoverage(s, mem.ranges, DAY).cursorPage).toBe(9);
  });
});

describe("rule 1: only revision from memory counts", () => {
  const mem = withPages([2, 3]);
  const s = startCoverage(mem.ranges, DAY);

  it("reading from the Mushaf, listening, recall tests and new memorization change nothing", () => {
    for (const activity of ["reading", "listening", "recall-test", "new-memorization"] as CoverageActivity[]) {
      expect(recordRevision(s, mem.ranges, rev(page(2), DAY, "coverage", activity))).toBe(s);
    }
    expect(progress(s, mem).coveredWeight).toBe(0);
  });

  it("revision from memory counts from every source: the portion, the recent ladder, the weak queue, near and far review", () => {
    for (const source of ["coverage", "recent", "weak", "near", "far"] as CoverageSource[]) {
      const after = recordRevision(s, mem.ranges, rev(page(3), DAY, source));
      expect(after.spans).toEqual(page(3).map((g) => ({ ...g, day: DAY, source })));
      close(progress(after, mem).coveredWeight, segmentsWeight(page(3)));
    }
  });
});

describe("rules 2 and 3: only the exact registered verses revised; part of a page is never the whole page", () => {
  it("revising part of a registered page counts that part only; the page stays open and the bookmark stays on it", () => {
    const mem = withPages([2, 3]);
    const [p2] = page(2);
    const part: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 1 };
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([part]));
    const pr = progress(s, mem);
    close(pr.coveredWeight, segmentsWeight([part]));
    expect(pr.coveredWeight).toBeLessThan(segmentsWeight(page(2)));
    expect(pr.fullyCoveredPages).toBe(0);
    expect(pr.bookmarkPage).toBe(2);
    const [first] = coveragePortion(s, mem.ranges, 1);
    expect(first.page).toBe(2);
    expect(first.segments).toEqual([{ surah: p2.surah, from: p2.from + 2, to: p2.to }]);
  });

  it("verses outside the registered memorization are never counted, even inside a revised page", () => {
    const [p2] = page(2);
    const registered: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 2 };
    const mem = withPages([10], withSegments([registered])); // page 10 keeps the round open
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([...page(2), ...page(30)]));
    expect(s.spans).toEqual([{ ...registered, day: DAY, source: "coverage" }]);
    expect(recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(30)))).toEqual(startCoverage(mem.ranges, DAY));
  });

  it("a page holding only part of its verses counts as its fraction, and is whole once those verses are revised", () => {
    const [p2] = page(2);
    const registered: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 2 };
    const mem = withPages([3], withSegments([registered]));
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([registered]));
    const pr = progress(s, mem);
    close(pr.totalWeight, segmentsWeight([registered, ...page(3)]));
    close(pr.coveredWeight, segmentsWeight([registered]));
    expect(pr.fullyCoveredPages).toBe(1);
    expect(pr.bookmarkPage).toBe(3);
  });
});

describe("rule 4: the bookmark moves only forward, in Mushaf order", () => {
  it("moves past pages as they are covered, and never back for a revision behind it", () => {
    const mem = withPages([2, 3, 4, 5, 6]);
    let s = startCoverage(mem.ranges, DAY);
    s = recordRevision(s, mem.ranges, rev([...page(2), ...page(3)]));
    expect(s.cursorPage).toBe(4);
    // A weak-queue revision of part of page 2 (already covered) and of page 6 (ahead) never pulls it back.
    s = recordRevision(s, mem.ranges, rev([...page(2), ...page(6)], DAY + 1, "weak"));
    expect(s.cursorPage).toBe(4);
    s = recordRevision(s, mem.ranges, rev(page(4), DAY + 2));
    expect(s.cursorPage).toBe(5);
  });

  it("pages left open behind the bookmark become a catch-up pass after the pages ahead; the bookmark stays put", () => {
    let mem = withPages([10, 11, 12]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([...page(10), ...page(11)]));
    expect(s.cursorPage).toBe(12);
    mem = withPages([5], mem); // registered mid-round, behind the bookmark
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(s.cursorPage).toBe(12);
    expect(coveragePortion(s, mem.ranges, 1).map((i) => [i.page, i.catchUp])).toEqual([[12, false]]);
    expect(coveragePortion(s, mem.ranges, 5).map((i) => [i.page, i.catchUp])).toEqual([[12, false], [5, true]]);
    s = recordRevision(s, mem.ranges, rev(page(12), DAY + 1));
    expect(s.cursorPage).toBe(12);
    expect(progress(s, mem)).toMatchObject({ bookmarkPage: null, catchUpPages: [5], round: 1 });
    expect(coveragePortion(s, mem.ranges, 5)).toEqual([{ page: 5, segments: page(5), weight: segmentsWeight(page(5)), catchUp: true }]);
  });
});

describe("rule 5: a verse counts once per round", () => {
  const mem = withPages([2, 3, 4]);
  const s0 = startCoverage(mem.ranges, DAY);

  it("recording the same revision again (the same day or later) changes nothing", () => {
    const s1 = recordRevision(s0, mem.ranges, rev(page(3)));
    expect(recordRevision(s1, mem.ranges, rev(page(3)))).toBe(s1);
    expect(recordRevision(s1, mem.ranges, rev(page(3), DAY + 4, "near"))).toBe(s1);
  });

  it("an overlapping revision adds only the new verses; the first day and source are kept", () => {
    const s1 = recordRevision(s0, mem.ranges, rev(page(3), DAY, "weak"));
    const s2 = recordRevision(s1, mem.ranges, rev([...page(3), ...page(4)], DAY + 1, "far"));
    expect(s2.spans).toEqual([...page(3).map((g) => ({ ...g, day: DAY, source: "weak" })), ...page(4).map((g) => ({ ...g, day: DAY + 1, source: "far" }))]);
    close(progress(s2, mem).coveredWeight, segmentsWeight([...page(3), ...page(4)]));
  });

  it("the same verses listed twice in one record count once", () => {
    const s1 = recordRevision(s0, mem.ranges, rev([...page(2), ...page(2)]));
    expect(s1.spans).toEqual(page(2).map((g) => ({ ...g, day: DAY, source: "coverage" })));
  });
});

describe("rule 6: revisions outside the portion count, without duplicate work later", () => {
  it("pages revised ahead of the bookmark (weak, ladder, near, far) are skipped when the bookmark reaches them", () => {
    const mem = withPages([2, 3, 4, 5, 6, 7]);
    let s = startCoverage(mem.ranges, DAY);
    s = recordRevision(s, mem.ranges, rev(page(4), DAY, "weak"));
    s = recordRevision(s, mem.ranges, rev(page(5), DAY, "recent"));
    expect(portionPages(s, mem, 3)).toEqual([2, 3, 6]);
    s = recordRevision(s, mem.ranges, rev([...page(2), ...page(3)], DAY + 1));
    expect(s.cursorPage).toBe(6);
    expect(portionPages(s, mem, 3)).toEqual([6, 7]);
  });

  it("a page revised in part outside the portion offers only its remaining verses", () => {
    const mem = withPages([2, 3]);
    const [p3] = page(3);
    const head: Segment = { surah: p3.surah, from: p3.from, to: p3.from + 3 };
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([head], DAY, "near"));
    s = recordRevision(s, mem.ranges, rev(page(2), DAY + 1));
    expect(coveragePortion(s, mem.ranges, 2)).toEqual([{ page: 3, segments: [{ surah: p3.surah, from: p3.from + 4, to: p3.to }], weight: segmentsWeight([{ surah: p3.surah, from: p3.from + 4, to: p3.to }]), catchUp: false }]);
  });

  it("revisions outside the portion can close the round on their own", () => {
    const mem = withPages([2, 3]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(3), DAY, "far"));
    s = recordRevision(s, mem.ranges, rev(page(2), DAY + 2, "near"));
    expect(s.round).toBe(2);
    expect(s.rounds).toHaveLength(1);
  });
});

describe("rule 7: missed days, partial completion, new and removed pages, round completion", () => {
  it("a missed day records nothing: the bookmark and the next portion stay the same", () => {
    const mem = withPages([2, 3, 4, 5]);
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(2)));
    const before = coveragePortion(s, mem.ranges, 2);
    // Days DAY+1 and DAY+2 missed: no record at all.
    expect(syncCoverage(s, mem.ranges, DAY + 3)).toBe(s);
    expect(coveragePortion(s, mem.ranges, 2)).toEqual(before);
  });

  it("partial completion records only the pages reached; the rest is offered next", () => {
    const mem = withPages([2, 3, 4, 5]);
    let s = startCoverage(mem.ranges, DAY);
    const portion = coveragePortion(s, mem.ranges, 4);
    expect(portion.map((i) => i.page)).toEqual([2, 3, 4, 5]);
    s = recordRevision(s, mem.ranges, rev(portionThrough(portion, 3)));
    expect(s.cursorPage).toBe(4);
    expect(portionPages(s, mem, 4)).toEqual([4, 5]);
    expect(portionThrough(portion, 1)).toEqual([]);
  });

  it("pages registered mid-round ahead of the bookmark join this round in Mushaf order", () => {
    let mem = withPages([2, 3, 9]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(2)));
    mem = withPages([6], mem);
    expect(portionPages(s, mem, 5)).toEqual([3, 6, 9]);
    s = recordRevision(s, mem.ranges, rev([...page(3), ...page(9)], DAY + 1));
    expect(s.round).toBe(1);
    expect(s.cursorPage).toBe(6);
  });

  it("verses newly registered on a page already covered reopen that page for their own verses only", () => {
    const [p2] = page(2);
    const first: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 1 };
    let mem = withPages([3], withSegments([first]));
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([first]));
    expect(s.cursorPage).toBe(3);
    mem = withSegments([{ surah: p2.surah, from: p2.from + 2, to: p2.to }], mem);
    s = recordRevision(s, mem.ranges, rev(page(3), DAY + 1));
    expect(s.round).toBe(1);
    const p = progress(s, mem);
    expect(p.catchUpPages).toEqual([2]);
    expect(coveragePortion(s, mem.ranges, 1)[0].segments).toEqual([{ surah: p2.surah, from: p2.from + 2, to: p2.to }]);
  });

  it("a removed page is no longer counted or offered; a bookmark on it moves to the next registered page", () => {
    let mem = withPages([2, 3, 4]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(2)));
    expect(s.cursorPage).toBe(3);
    const ofPage3 = mem.ranges.filter((r: MemorizedRange) => verseOnPage(r.surah, r.from) === 3);
    for (const r of ofPage3) mem = removeMemorized(mem, r.id);
    expect(portionPages(s, mem, 5)).toEqual([4]);
    expect(progress(s, mem)).toMatchObject({ bookmarkPage: 4, totalPages: 2, fullyCoveredPages: 1 });
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(s.cursorPage).toBe(4);
  });

  it("removing the only uncovered page closes the round at the next sync", () => {
    let mem = withPages([2, 3]);
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(2)));
    for (const r of mem.ranges.filter((x) => verseOnPage(x.surah, x.from) === 3)) mem = removeMemorized(mem, r.id);
    const after = syncCoverage(s, mem.ranges, DAY + 1);
    expect(after.round).toBe(2);
    expect(after.rounds[0]).toMatchObject({ round: 1, endedDay: DAY + 1 });
  });

  it("removing everything leaves the round open (nothing to complete) and offers nothing", () => {
    let mem = withPages([2]);
    const s = startCoverage(mem.ranges, DAY);
    for (const r of mem.ranges) mem = removeMemorized(mem, r.id);
    expect(syncCoverage(s, mem.ranges, DAY + 1)).toBe(s);
    expect(coveragePortion(s, mem.ranges, 3)).toEqual([]);
  });

  it("a round closes only when every registered verse is covered; it is logged and the next starts at the first page", () => {
    const [p2] = page(2);
    const part: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 2 };
    const mem = withPages([3, 4], withSegments([part]));
    let s = startCoverage(mem.ranges, DAY);
    s = recordRevision(s, mem.ranges, rev([part, ...page(3)]));
    expect(s.round).toBe(1);
    s = recordRevision(s, mem.ranges, rev(page(4), DAY + 2));
    expect(s.round).toBe(2);
    expect(s.roundStartedDay).toBe(DAY + 2);
    expect(s.cursorPage).toBe(2);
    expect(s.spans).toEqual([]);
    expect(s.rounds).toEqual([{ round: 1, startedDay: DAY, endedDay: DAY + 2, pages: Math.round(segmentsWeight([part, ...page(3), ...page(4)]) * 100) / 100 }]);
    // The new round counts afresh.
    expect(portionPages(s, mem, 1)).toEqual([2]);
    s = recordRevision(s, mem.ranges, rev(page(3), DAY + 3));
    expect(s.spans).toHaveLength(1);
  });
});

describe("the portion", () => {
  const mem = withPages([2, 3, 4, 5, 6]);
  const s = startCoverage(mem.ranges, DAY);

  it("whole pages from the bookmark up to the given number, never more", () => {
    expect(portionPages(s, mem, 2)).toEqual([2, 3]);
    expect(portionPages(s, mem, 2.9)).toEqual([2, 3]);
    for (const it of coveragePortion(s, mem.ranges, 3)) expect(it.segments).toEqual(page(it.page));
  });

  it("always at least one page while anything remains, even for an invalid amount", () => {
    for (const max of [0, -1, 0.2, NaN]) expect(portionPages(s, mem, max)).toEqual([2]);
  });

  it("never runs past the end of the round", () => {
    expect(portionPages(s, mem, 50)).toEqual([2, 3, 4, 5, 6]);
  });
});

describe("progress for display", () => {
  it("round, totals, covered and remaining, pages, the bookmark's page and Juz", () => {
    const mem = withPages([2, 3, 22, 23]);
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([...page(2), ...page(3)]));
    const p = progress(s, mem);
    expect(p).toMatchObject({ round: 1, roundStartedDay: DAY, totalPages: 4, fullyCoveredPages: 2, bookmarkPage: 22, bookmarkJuz: 2, catchUpPages: [], finishedRounds: 0 });
    close(p.totalWeight, 4);
    close(p.coveredWeight, 2);
    close(p.remainingWeight, 2);
  });
});

describe("review checks (2026-12-05): sources, partial pages, rounds", () => {
  const removePage = (mem: HifzMemorizedState, p: number) => mem.ranges.filter((r) => verseOnPage(r.surah, r.from) === p).reduce((m, r) => removeMemorized(m, r.id), mem);

  it("no verse counts twice, for every pair of sources, with full and partial overlaps", () => {
    const sources: CoverageSource[] = ["coverage", "recent", "weak", "near", "far"];
    const mem = withPages([2, 3, 4, 5]);
    const [p3] = page(3);
    const half: Segment = { surah: p3.surah, from: p3.from, to: p3.from + 4 };
    for (const a of sources) for (const b of sources) {
      let s = startCoverage(mem.ranges, DAY);
      s = recordRevision(s, mem.ranges, rev([half], DAY, a));
      s = recordRevision(s, mem.ranges, rev([...page(3), ...page(4)], DAY + 1, b));
      s = recordRevision(s, mem.ranges, rev(page(3), DAY + 2, a));
      const keys = s.spans.flatMap((g) => Array.from({ length: g.to - g.from + 1 }, (_, k) => `${g.surah}:${g.from + k}`));
      expect(new Set(keys).size).toBe(keys.length);
      close(progress(s, mem).coveredWeight, segmentsWeight([...page(3), ...page(4)]));
      expect(s.spans[0]).toEqual({ ...half, day: DAY, source: a });
    }
  });

  it("a page registered in two pieces with a gap is covered only when both pieces are revised, whatever the sources", () => {
    const [p2] = page(2);
    const a: Segment = { surah: p2.surah, from: p2.from, to: p2.from + 1 };
    const b: Segment = { surah: p2.surah, from: p2.from + 3, to: p2.to };
    const gap: Segment = { surah: p2.surah, from: p2.from + 2, to: p2.from + 2 };
    const mem = withPages([3], withSegments([a, b]));
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([a], DAY, "weak"));
    expect([s.cursorPage, progress(s, mem).fullyCoveredPages]).toEqual([2, 0]);
    s = recordRevision(s, mem.ranges, rev([{ ...b, to: b.from }], DAY, "near"));
    expect([s.cursorPage, progress(s, mem).fullyCoveredPages]).toEqual([2, 0]);
    expect(coveragePortion(s, mem.ranges, 1)[0].segments).toEqual([{ ...b, from: b.from + 1 }]);
    // The unregistered verse in the gap adds nothing.
    expect(recordRevision(s, mem.ranges, rev([gap], DAY, "far"))).toBe(s);
    s = recordRevision(s, mem.ranges, rev([{ ...b, from: b.to }], DAY, "coverage"));
    expect([s.cursorPage, progress(s, mem).fullyCoveredPages]).toEqual([3, 1]);
    close(progress(s, mem).coveredWeight, segmentsWeight([a, b]));
  });

  it("a page added before the first page mid-round is caught up; the next round starts at it", () => {
    let mem = withPages([10, 11]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(10)));
    mem = withPages([4], mem);
    s = recordRevision(s, mem.ranges, rev(page(11), DAY + 1));
    expect(s.round).toBe(1);
    expect(progress(s, mem).catchUpPages).toEqual([4]);
    s = recordRevision(s, mem.ranges, rev(page(4), DAY + 2));
    expect(s).toMatchObject({ round: 2, cursorPage: 4, roundStartedDay: DAY + 2, spans: [] });
    expect(s.rounds).toEqual([{ round: 1, startedDay: DAY, endedDay: DAY + 2, pages: 3 }]);
  });

  it("a page removed ahead mid-round: the round closes without it and logs only what is registered", () => {
    let mem = withPages([10, 11, 12]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev([...page(10), ...page(11)]));
    mem = removePage(mem, 12);
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(s).toMatchObject({ round: 2, cursorPage: 10 });
    expect(s.rounds).toEqual([{ round: 1, startedDay: DAY, endedDay: DAY + 1, pages: 2 }]);
  });

  it("the bookmark's page removed and registered again: the bookmark stays ahead, the page waits in catch-up", () => {
    let mem = withPages([10, 11, 12]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(10)));
    mem = removePage(mem, 11);
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(s.cursorPage).toBe(12);
    mem = withPages([11], mem);
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(s.cursorPage).toBe(12);
    expect(coveragePortion(s, mem.ranges, 5).map((i) => [i.page, i.catchUp])).toEqual([[12, false], [11, true]]);
    s = recordRevision(s, mem.ranges, rev([...page(12), ...page(11)], DAY + 2));
    expect(s).toMatchObject({ round: 2, cursorPage: 10 });
  });

  it("a page revised this round, removed and registered again, stays counted for this round (it was revised)", () => {
    let mem = withPages([10, 11]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(10), DAY, "weak"));
    mem = withPages([10], removePage(mem, 10));
    s = syncCoverage(s, mem.ranges, DAY + 1);
    expect(progress(s, mem).fullyCoveredPages).toBe(1);
  });

  it("pages added after a round closes belong to the next round; rounds are logged in order", () => {
    let mem = withPages([10]);
    let s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(10)));
    mem = withPages([20], mem);
    s = recordRevision(s, mem.ranges, rev([...page(10), ...page(20)], DAY + 3, "far"));
    s = recordRevision(s, mem.ranges, rev(page(10), DAY + 5, "near"));
    expect(s.rounds.map((r) => [r.round, r.startedDay, r.endedDay, r.pages])).toEqual([[1, DAY, DAY, 1], [2, DAY, DAY + 3, 2]]);
    expect(s).toMatchObject({ round: 3, cursorPage: 20 });
  });
});

describe("coverage is separate from mastery", () => {
  const deepFreeze = <T,>(o: T): T => {
    if (o && typeof o === "object") {
      Object.values(o).forEach(deepFreeze);
      Object.freeze(o);
    }
    return o;
  };

  it("recording a revision never touches the memorized map or its statuses", () => {
    const mem = deepFreeze(withPages([2, 3]));
    const before = JSON.stringify(mem);
    recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(page(2), DAY, "weak"));
    expect(JSON.stringify(mem)).toBe(before);
  });

  it("a failed revision counts toward coverage, while the plan keeps the result, raises difficulty, brings the page back sooner, and leaves the status unchanged", () => {
    const NOW = DAY * 86_400_000;
    const mem = withPages([2, 3, 4, 5, 6]);
    let plan = startPlan(emptyPlan(NOW), { dailyMinutes: 60, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, NOW, mem.ranges);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    const task = plan.days[String(DAY)].tasks.find((t) => t.track === "old" || t.track === "recent")!;
    const key = `p${verseOnPage(task.segments[0].surah, task.segments[0].from)}`;
    const before = plan.units[key];
    const r = completeTask(plan, mem, "balanced-review", DAY, task.id, "failed", NOW);
    const after = r.plan.units[key];
    expect(after.history.at(-1)).toEqual({ day: DAY, outcome: "failed", track: task.track });
    expect(after.difficulty).toBeGreaterThan(before.difficulty);
    expect(after.due).toBe(DAY + 1);
    expect(after.streak).toBe(0);
    expect(r.memorized.ranges.map((x) => x.status)).toEqual(mem.ranges.map((x) => x.status));
    // The same attempt in coverage: counted, with nothing about its result.
    const s = recordRevision(startCoverage(mem.ranges, DAY), mem.ranges, rev(task.segments, DAY, task.track === "old" ? "coverage" : "recent"));
    close(progress(s, mem).coveredWeight, segmentsWeight(task.segments));
    // The weak-passage priority queue is NOT implemented yet; nothing here stands in for it.
  });
});

describe("over many random histories", () => {
  /** Small deterministic generator, so a failure can be reproduced. */
  const rng = (seed: number) => () => ((seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff) / 0x80000000);
  const sources: CoverageSource[] = ["coverage", "recent", "weak", "near", "far"];
  const activities: CoverageActivity[] = ["revision", "revision", "revision", "reading", "listening", "recall-test", "new-memorization"];

  it("never counts anything unregistered or twice, never counts non-revision, and the bookmark never goes back within a round", () => {
    for (let seed = 1; seed <= 40; seed++) {
      localStorage.clear();
      const r = rng(seed);
      const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
      const randomPart = (p: number): Segment[] =>
        page(p).map((g) => {
          const a = g.from + Math.floor(r() * (g.to - g.from + 1));
          const b = a + Math.floor(r() * (g.to - a + 1));
          return { surah: g.surah, from: a, to: b };
        });
      let mem = EMPTY;
      for (let i = 0; i < 6; i++) mem = r() < 0.5 ? withPages([2 + Math.floor(r() * 40)], mem) : withSegments(randomPart(2 + Math.floor(r() * 40)), mem);
      let s = startCoverage(mem.ranges, DAY);
      let day = DAY;
      for (let step = 0; step < 60; step++) {
        const before = s;
        const op = r();
        if (op < 0.08) mem = withPages([2 + Math.floor(r() * 40)], mem);
        else if (op < 0.14 && mem.ranges.length > 1) mem = removeMemorized(mem, pick(mem.ranges).id);
        else if (op < 0.2) day += 1; // a day with nothing done
        else {
          const portion = coveragePortion(s, mem.ranges, 1 + Math.floor(r() * 3));
          const segs = r() < 0.6 && portion.length ? portionThrough(portion, pick(portion).page) : randomPart(2 + Math.floor(r() * 40));
          const activity = pick(activities);
          s = recordRevision(s, mem.ranges, rev(segs, day, pick(sources), activity));
          if (activity !== "revision") expect(s).toBe(before);
        }
        s = syncCoverage(s, mem.ranges, day);

        // The registered verses right now.
        const reg = new Set(mem.ranges.flatMap((g) => Array.from({ length: g.to - g.from + 1 }, (_, k) => g.surah * 1000 + g.from + k)));
        // Never twice in a round.
        const keys = s.spans.flatMap((g) => Array.from({ length: g.to - g.from + 1 }, (_, k) => g.surah * 1000 + g.from + k));
        expect(new Set(keys).size).toBe(keys.length);
        // Only spans added by this step can be checked against today's map (earlier pages may have been removed since).
        if (s.round === before.round) {
          const added = s.spans.slice(before.spans.length);
          for (const g of added) for (let a = g.from; a <= g.to; a++) expect(reg.has(g.surah * 1000 + a)).toBe(true);
          // Forward only.
          if (before.cursorPage !== null && s.cursorPage !== null) expect(s.cursorPage).toBeGreaterThanOrEqual(before.cursorPage);
          expect(s.spans.slice(0, before.spans.length)).toEqual(before.spans);
        } else {
          expect(s.round).toBe(before.round + 1);
          expect(s.spans).toEqual([]);
          expect(s.rounds.at(-1)!.round).toBe(before.round);
        }
        const p = progress(s, mem);
        expect(p.coveredWeight).toBeGreaterThanOrEqual(-1e-9);
        expect(p.coveredWeight).toBeLessThanOrEqual(p.totalWeight + 1e-9);
        // The portion never offers a covered or unregistered verse.
        const covered = new Set(keys);
        for (const it of coveragePortion(s, mem.ranges, 3)) for (const g of it.segments) for (let a = g.from; a <= g.to; a++) {
          expect(covered.has(g.surah * 1000 + a)).toBe(false);
          expect(reg.has(g.surah * 1000 + a)).toBe(true);
        }
      }
    }
  });
});
