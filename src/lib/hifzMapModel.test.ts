// @vitest-environment jsdom
// «محفوظي» map by page (2026-12-05): partial and disconnected ranges, whole and partial surahs, scattered
// memorization, edits and removals, gaps never counted, and registration kept apart from revision
// (coverage) and from the plan's history. The stored format is unchanged and loads as it was.
import { beforeEach, describe, expect, it } from "vitest";
import { HIFZ_MEMORIZED_KEY, addMemorized, ayahCount, loadHifzMemorized, pagesSegments, rangePlace, removeMemorized, surahSegment, updateMemorized } from "./hifzMemorized";
import type { HifzMemorizedState, Segment } from "./hifzMemorized";
import { juzPages, juzSummary, pageRuns, pageSummary, surahSummary } from "./hifzMapModel";
import { coverageProgress, recordRevision, startCoverage } from "./hifzCoverage";
import { HIFZ_PLAN_KEY, emptyPlan, loadHifzPlan, saveHifzPlan, verseOnPage } from "./hifzPlanModel";
import { syncUnits } from "./hifzPlanEngine";
import { HIFZ_ONBOARDING_KEY } from "./hifzOnboarding";
import { HIFZ_METHOD_KEY } from "./hifzMethod";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const add = (mem: HifzMemorizedState, segs: Segment[], status: "new" | "consolidating" | "good" | "needs-review" = "good") => addMemorized(mem, segs, { status, addedAs: { kind: "ayahs" } }).state;
const runsOf = (mem: HifzMemorizedState, p: number) => pageRuns(mem.ranges, p).map((r) => [r.surah, r.from, r.to, r.status]);
const DAY = 20_000;

beforeEach(() => localStorage.clear());

describe("pages of a juz'", () => {
  it("juz' 30 runs over pages 582–604, and juz' 1 starts at the Mushaf's first page", () => {
    expect(juzPages(30)).toEqual(Array.from({ length: 23 }, (_, i) => 582 + i));
    expect(juzPages(1)[0]).toBe(1);
    for (let j = 1; j <= 30; j++) expect(juzPages(j).length).toBeGreaterThan(15);
  });
});

describe("registering", () => {
  it("a complete surah: the surah is whole, and each of its pages is whole only where the page holds nothing else", () => {
    const mem = add(EMPTY, surahSegment(87)); // al-A'la
    expect(surahSummary(mem.ranges, 87)).toMatchObject({ state: "whole", memorized: 19, total: 19 });
    const p = rangePlace(87, 1, 19);
    for (let page = p.pageFrom; page <= p.pageTo; page++) {
      const s = pageSummary(mem.ranges, page);
      const others = pagesSegments(page, page).some((g) => g.surah !== 87);
      expect(s.state).toBe(others ? "partial" : "whole");
    }
  });

  it("part of a surah stays partial on the surah and on its page", () => {
    const mem = add(EMPTY, [{ surah: 78, from: 1, to: 16 }]);
    expect(surahSummary(mem.ranges, 78)).toMatchObject({ state: "partial", memorized: 16, total: 40 });
    const page = verseOnPage(78, 1);
    expect(pageSummary(mem.ranges, page)).toMatchObject({ state: "partial", memorized: 16 });
    expect(runsOf(mem, page)[0]).toEqual([78, 1, 16, "good"]);
  });

  it("two disconnected ranges on one page: the gap between them stays unregistered, never filled", () => {
    const page = verseOnPage(2, 1); // page 2: al-Baqarah 1–5
    const mem = add(add(EMPTY, [{ surah: 2, from: 1, to: 2 }], "good"), [{ surah: 2, from: 4, to: 5 }], "needs-review");
    expect(runsOf(mem, page)).toEqual([
      [2, 1, 2, "good"],
      [2, 3, 3, null],
      [2, 4, 5, "needs-review"],
    ]);
    const s = pageSummary(mem.ranges, page);
    expect(s).toMatchObject({ state: "partial", memorized: 4, total: 5 });
    expect(s.byStatus).toMatchObject({ good: 2, "needs-review": 2 });
    expect(mem.ranges).toHaveLength(2);
  });

  it("several disconnected ranges in one surah, each with its own status", () => {
    let mem = add(EMPTY, [{ surah: 89, from: 1, to: 14 }], "consolidating");
    mem = add(mem, [{ surah: 89, from: 21, to: 30 }], "needs-review");
    expect(surahSummary(mem.ranges, 89)).toMatchObject({ state: "partial", memorized: 24, total: 30 });
    expect(mem.ranges.map((r) => [r.from, r.to, r.status])).toEqual([[1, 14, "consolidating"], [21, 30, "needs-review"]]);
  });

  it("scattered memorization across surahs and juz': each place counts only its own registered verses", () => {
    let mem = add(EMPTY, surahSegment(1));
    mem = add(mem, [{ surah: 18, from: 1, to: 10 }], "consolidating");
    mem = add(mem, surahSegment(112), "new");
    expect(surahSummary(mem.ranges, 1).state).toBe("whole");
    expect(surahSummary(mem.ranges, 18)).toMatchObject({ state: "partial", memorized: 10 });
    expect(juzSummary(mem.ranges, 15)).toMatchObject({ state: "partial", memorized: 10 });
    expect(juzSummary(mem.ranges, 30)).toMatchObject({ memorized: 4 });
    expect(juzSummary(mem.ranges, 2).state).toBe("none");
    expect(pageSummary(mem.ranges, 1).state).toBe("whole");
  });

  it("a range spanning two pages counts on each page only for that page's verses", () => {
    const mem = add(EMPTY, [{ surah: 2, from: 1, to: 8 }]);
    const [p1, p2] = [verseOnPage(2, 1), verseOnPage(2, 8)];
    expect(p2).toBe(p1 + 1);
    expect(pageSummary(mem.ranges, p1)).toMatchObject({ state: "whole" });
    expect(pageSummary(mem.ranges, p2).state).toBe("partial");
    expect(runsOf(mem, p2)[0]).toEqual([2, 6, 8, "good"]);
  });
});

describe("editing and removing", () => {
  it("extending a range updates its page; shrinking it reopens the gap; the status shows on the map", () => {
    const page = verseOnPage(2, 1);
    let mem = add(EMPTY, [{ surah: 2, from: 1, to: 2 }]);
    const id = mem.ranges[0].id;
    let r = updateMemorized(mem, id, { to: 5, status: "consolidating" });
    if (!r.ok) throw new Error(r.reason);
    mem = r.state;
    expect(pageSummary(mem.ranges, page)).toMatchObject({ state: "whole", byStatus: { consolidating: 5 } });
    r = updateMemorized(mem, id, { from: 2, to: 3 });
    if (!r.ok) throw new Error(r.reason);
    mem = r.state;
    expect(runsOf(mem, page)).toEqual([
      [2, 1, 1, null],
      [2, 2, 3, "consolidating"],
      [2, 4, 5, null],
    ]);
  });

  it("removing one range leaves the others, their statuses and their history untouched", () => {
    let mem = add(EMPTY, [{ surah: 2, from: 1, to: 2 }], "good");
    mem = add(mem, [{ surah: 2, from: 4, to: 5 }], "needs-review");
    const keep = mem.ranges[1];
    mem = removeMemorized(mem, mem.ranges[0].id);
    expect(mem.ranges).toEqual([keep]);
    expect(runsOf(mem, verseOnPage(2, 1))).toEqual([
      [2, 1, 3, null],
      [2, 4, 5, "needs-review"],
    ]);
  });
});

describe("registration is not revision", () => {
  it("registering adds nothing to the round's coverage, and the plan's new pages start with no revision history", () => {
    const mem = add(EMPTY, [{ surah: 78, from: 1, to: 40 }]);
    const cov = startCoverage(mem.ranges, DAY);
    expect(coverageProgress(cov, mem.ranges).coveredWeight).toBe(0);
    const plan = syncUnits(emptyPlan(1), mem.ranges, DAY);
    const units = Object.values(plan.units);
    expect(units.length).toBeGreaterThan(0);
    for (const u of units) expect([u.history, u.lastReviewed]).toEqual([[], null]);
  });

  it("removing a range keeps the plan's revision history and the round's coverage records", () => {
    let mem = add(EMPTY, [{ surah: 78, from: 1, to: 16 }]);
    const page = verseOnPage(78, 1);
    let plan = syncUnits(emptyPlan(1), mem.ranges, DAY);
    plan = { ...plan, units: { ...plan.units, [`p${page}`]: { ...plan.units[`p${page}`], history: [{ day: DAY, outcome: "ok", track: "old" }] } } };
    const cov = recordRevision(startCoverage(add(mem, [{ surah: 1, from: 1, to: 7 }]).ranges, DAY), add(mem, [{ surah: 1, from: 1, to: 7 }]).ranges, { activity: "revision", source: "coverage", segments: [{ surah: 78, from: 1, to: 16 }], day: DAY });
    mem = removeMemorized(mem, mem.ranges[0].id);
    expect(mem.ranges).toEqual([]);
    // The plan and coverage are separate records: removing a range does not rewrite them.
    expect(plan.units[`p${page}`].history).toHaveLength(1);
    expect(cov.spans).toEqual([{ surah: 78, from: 1, to: 16, day: DAY, source: "coverage" }]);
    // A page no longer registered is simply not counted.
    expect(coverageProgress(cov, mem.ranges).totalWeight).toBe(0);
  });
});

describe("stored data", () => {
  it("records saved in the existing format load exactly as saved; loading writes nothing and touches no other key", () => {
    const saved = {
      ranges: [
        { id: "a", surah: 78, from: 1, to: 16, status: "good", statusHistory: [{ status: "consolidating", at: 1 }, { status: "good", at: 2 }], memorizedAt: { kind: "approx", year: 2019 }, lastReviewedAt: { kind: "unknown" }, note: "مع الشيخ", addedAs: { kind: "ayahs" }, createdAt: 1, updatedAt: 2 },
        { id: "b", surah: 78, from: 31, to: 40, status: "consolidating", statusHistory: [{ status: "consolidating", at: 3 }], memorizedAt: { kind: "unknown" }, lastReviewedAt: { kind: "exact", date: "2026-11-30" }, addedAs: { kind: "page", page: 583 }, createdAt: 3, updatedAt: 3 },
        { id: "c", surah: 114, from: 1, to: 6, status: "new", statusHistory: [{ status: "new", at: 4 }], memorizedAt: { kind: "unknown" }, lastReviewedAt: { kind: "unknown" }, addedAs: { kind: "surah" }, createdAt: 4, updatedAt: 4 },
      ],
      startingFromZeroAt: null,
    };
    const others = { [HIFZ_ONBOARDING_KEY]: JSON.stringify({ answers: { situation: "scattered" }, completedAt: 5, updatedAt: 5 }), [HIFZ_METHOD_KEY]: JSON.stringify({ current: "balanced-review", history: [] }) };
    localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify(saved));
    for (const [k, v] of Object.entries(others)) localStorage.setItem(k, v);
    saveHifzPlan({ ...emptyPlan(1), coverage: { round: 1, roundStartedDay: DAY, cursorPage: 582, spans: [{ surah: 78, from: 1, to: 5, day: DAY, source: "weak" }], rounds: [] } });
    const before = { ...localStorage };
    const mem = loadHifzMemorized();
    expect(mem).toEqual(saved);
    // The map reads them as they are.
    expect(pageSummary(mem.ranges, 582)).toMatchObject({ state: "partial", memorized: 16 });
    expect(pageSummary(mem.ranges, 604).byStatus.new).toBe(ayahCount(114));
    expect({ ...localStorage }).toEqual(before);
    expect(loadHifzPlan().coverage!.spans).toHaveLength(1);
    expect(localStorage.getItem(HIFZ_PLAN_KEY)).toBe(before[HIFZ_PLAN_KEY]);
  });
});
