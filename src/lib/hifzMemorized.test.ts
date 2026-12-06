// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 3: registering what is memorized (lib/hifzMemorized.ts), the map model, the add draft and the Phase 1 suggestions.
import { beforeEach, describe, expect, it } from "vitest";
import {
  HIFZ_MEMORIZED_KEY,
  TOTAL_VERSES,
  addMemorized,
  confirmStartingFromZero,
  coverage,
  juzSegments,
  loadHifzMemorized,
  pagesSegments,
  rangePlace,
  removeMemorized,
  surahSegment,
  updateMemorized,
} from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { juzSummary, runsFor, surahSummary } from "./hifzMapModel";
import { draftGroups, emptyDraft, previewGroups } from "./hifzAddDraft";
import { suggestFromAnswers } from "./hifzMemorizedSuggest";
import { HIFZ_ONBOARDING_KEY } from "./hifzOnboarding";
import { HIFZ_METHOD_KEY } from "./hifzMethod";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const verses = (s: HifzMemorizedState) => s.ranges.reduce((n, r) => n + r.to - r.from + 1, 0);

beforeEach(() => localStorage.clear());

describe("Qur'an positions (from the app's own metadata)", () => {
  it("covers all 6236 verses and splits juz' and pages by surah", () => {
    expect(TOTAL_VERSES).toBe(6236);
    const all = Array.from({ length: 30 }, (_, i) => juzSegments(i + 1)).flat();
    expect(all.reduce((n, s) => n + s.to - s.from + 1, 0)).toBe(6236);
    expect(juzSegments(1)).toEqual([
      { surah: 1, from: 1, to: 7 },
      { surah: 2, from: 1, to: 141 },
    ]);
    expect(juzSegments(30)[0]).toEqual({ surah: 78, from: 1, to: 40 });
    expect(juzSegments(30)).toHaveLength(37);
    expect(pagesSegments(604, 604).map((s) => s.surah)).toEqual([112, 113, 114]);
    expect(pagesSegments(0, 1)).toEqual([]);
    expect(pagesSegments(5, 4)).toEqual([]);
    expect(juzSegments(31)).toEqual([]);
  });

  it("derives pages and juz' instead of storing them", () => {
    expect(rangePlace(18, 1, 10)).toEqual({ pageFrom: 293, pageTo: 294, juzFrom: 15, juzTo: 15 });
  });
});

describe("registering what is memorized", () => {
  it("starting from zero: confirmed, nothing registered, and kept after a restart", () => {
    confirmStartingFromZero(EMPTY, 5);
    const again = loadHifzMemorized();
    expect(again.ranges).toEqual([]);
    expect(again.startingFromZeroAt).toBe(5);
  });

  it("a whole surah", () => {
    const { state, added } = addMemorized(EMPTY, surahSegment(36), { status: "good", addedAs: { kind: "surah" } }, 10);
    expect(added).toBe(83);
    expect(surahSummary(state.ranges, 36).state).toBe("whole");
    expect(state.ranges[0]).toMatchObject({ surah: 36, from: 1, to: 83, status: "good", memorizedAt: { kind: "unknown" }, statusHistory: [{ status: "good", at: 10 }] });
  });

  it("a partial surah stays partial", () => {
    const { state } = addMemorized(EMPTY, [{ surah: 2, from: 1, to: 20 }], { status: "needs-review", addedAs: { kind: "ayahs" } });
    const s = surahSummary(state.ranges, 2);
    expect(s).toMatchObject({ state: "partial", memorized: 20, total: 286 });
    expect(runsFor(state.ranges, surahSegment(2))).toEqual([
      { surah: 2, from: 1, to: 20, status: "needs-review" },
      { surah: 2, from: 21, to: 286, status: null },
    ]);
    expect(juzSummary(state.ranges, 1)).toMatchObject({ state: "partial", memorized: 20, total: 148 });
    expect(juzSummary(state.ranges, 2).state).toBe("none");
  });

  it("scattered passages, each with its own status", () => {
    let s = addMemorized(EMPTY, [{ surah: 18, from: 1, to: 10 }], { status: "good", addedAs: { kind: "ayahs" } }).state;
    s = addMemorized(s, [{ surah: 18, from: 101, to: 110 }], { status: "new", addedAs: { kind: "ayahs" } }).state;
    s = addMemorized(s, [{ surah: 67, from: 1, to: 30 }], { status: "consolidating", addedAs: { kind: "surah" } }).state;
    expect(s.ranges.map((r) => [r.surah, r.from, r.to, r.status])).toEqual([
      [18, 1, 10, "good"],
      [18, 101, 110, "new"],
      [67, 1, 30, "consolidating"],
    ]);
    expect(runsFor(s.ranges, surahSegment(18)).map((r) => r.status)).toEqual(["good", null, "new"]);
  });

  it("a juz' becomes one record per surah, remembering it was entered as a juz'", () => {
    const { state, added } = addMemorized(EMPTY, juzSegments(30), { status: "good", addedAs: { kind: "juz", juz: 30 } });
    expect(state.ranges).toHaveLength(37);
    expect(added).toBe(564);
    expect(state.ranges.every((r) => r.addedAs.kind === "juz")).toBe(true);
    expect(juzSummary(state.ranges, 30).state).toBe("whole");
  });

  it("overlaps are never double-counted; what is already there is reported, not repeated", () => {
    let s = addMemorized(EMPTY, [{ surah: 2, from: 1, to: 20 }], { status: "good", addedAs: { kind: "ayahs" } }).state;
    const r = addMemorized(s, [{ surah: 2, from: 10, to: 30 }], { status: "new", addedAs: { kind: "ayahs" } });
    s = r.state;
    expect(r.added).toBe(10);
    expect(r.alreadyVerses).toBe(11);
    expect(verses(s)).toBe(30);
    // the earlier record keeps its own status
    expect(s.ranges.map((x) => [x.from, x.to, x.status])).toEqual([
      [1, 20, "good"],
      [21, 30, "new"],
    ]);
    // exactly the same again: nothing added
    const dup = addMemorized(s, [{ surah: 2, from: 1, to: 30 }], { status: "good", addedAs: { kind: "ayahs" } });
    expect(dup.added).toBe(0);
    expect(dup.state.ranges).toHaveLength(2);
    // a gap filled from the middle of a surah
    const mid = addMemorized(s, [{ surah: 2, from: 1, to: 40 }], { status: "good", addedAs: { kind: "ayahs" } });
    expect(mid.added).toBe(10);
    expect(coverage(mid.state.ranges, surahSegment(2)).memorized).toBe(40);
  });

  it("a batch that overlaps itself (juz' 30 and a surah inside it) counts each verse once", () => {
    const groups = draftGroups(emptyDraft({ unit: "suggested", juz: [30], surahs: [78, 18] }))!;
    const p = previewGroups(EMPTY, groups);
    expect(p.already).toBe(40);
    expect(p.add.reduce((n, s) => n + s.to - s.from + 1, 0)).toBe(564 + 110);
  });

  it("rejects invalid ranges and statuses", () => {
    expect(addMemorized(EMPTY, [{ surah: 1, from: 1, to: 8 }], { status: "good", addedAs: { kind: "ayahs" } }).added).toBe(0);
    expect(addMemorized(EMPTY, [{ surah: 115, from: 1, to: 1 }], { status: "good", addedAs: { kind: "ayahs" } }).added).toBe(0);
    expect(addMemorized(EMPTY, [{ surah: 2, from: 5, to: 4 }], { status: "good", addedAs: { kind: "ayahs" } }).added).toBe(0);
    expect(addMemorized(EMPTY, [{ surah: 2, from: 1, to: 4 }], { status: "mastered" as never, addedAs: { kind: "ayahs" } }).added).toBe(0);
    expect(draftGroups(emptyDraft({ unit: "ayahs", surah: 2, from: "1", to: "300" }))).toBeNull();
    expect(draftGroups(emptyDraft({ unit: "pages", pageFrom: "605" }))).toBeNull();
    expect(draftGroups(emptyDraft({ unit: "ayahs", surah: 2, from: "5" }))).toEqual([{ segments: [{ surah: 2, from: 5, to: 5 }], addedAs: { kind: "ayahs" } }]);
  });
});

describe("editing and removing", () => {
  it("edits verses, status (with history), dates and note; never onto another record", () => {
    let s = addMemorized(EMPTY, [{ surah: 2, from: 1, to: 20 }], { status: "new", addedAs: { kind: "ayahs" } }, 1).state;
    s = addMemorized(s, [{ surah: 2, from: 30, to: 40 }], { status: "good", addedAs: { kind: "ayahs" } }, 1).state;
    const id = s.ranges[0].id;
    const ok = updateMemorized(s, id, { to: 25, status: "consolidating", memorizedAt: { kind: "approx", year: 2019 }, lastReviewedAt: { kind: "exact", date: "2026-11-30" }, note: " مع الشيخ " }, 2);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.state.ranges[0]).toMatchObject({ from: 1, to: 25, status: "consolidating", memorizedAt: { kind: "approx", year: 2019 }, lastReviewedAt: { kind: "exact", date: "2026-11-30" }, note: "مع الشيخ", updatedAt: 2 });
    expect(ok.state.ranges[0].statusHistory).toEqual([
      { status: "new", at: 1 },
      { status: "consolidating", at: 2 },
    ]);
    expect(updateMemorized(ok.state, id, { to: 35 })).toEqual({ ok: false, reason: "overlap" });
    expect(updateMemorized(ok.state, id, { to: 287 })).toEqual({ ok: false, reason: "invalid" });
    expect(updateMemorized(ok.state, "nope", { to: 3 })).toEqual({ ok: false, reason: "missing" });
    const removed = removeMemorized(ok.state, id);
    expect(removed.ranges.map((r) => r.from)).toEqual([30]);
    expect(loadHifzMemorized().ranges.map((r) => r.from)).toEqual([30]);
  });
});

describe("persistence", () => {
  it("restores after a restart, and leaves the Phase 1 answers and the Phase 2 method untouched", () => {
    localStorage.setItem(HIFZ_ONBOARDING_KEY, '{"answers":{"situation":"new"},"completedAt":null,"updatedAt":1}');
    localStorage.setItem(HIFZ_METHOD_KEY, '{"current":"balanced-review","history":[{"method":"balanced-review","at":1}]}');
    addMemorized(EMPTY, juzSegments(30), { status: "good", addedAs: { kind: "juz", juz: 30 } });
    const restored = loadHifzMemorized();
    expect(restored.ranges).toHaveLength(37);
    expect(juzSummary(restored.ranges, 30).state).toBe("whole");
    expect(localStorage.getItem(HIFZ_ONBOARDING_KEY)).toBe('{"answers":{"situation":"new"},"completedAt":null,"updatedAt":1}');
    expect(localStorage.getItem(HIFZ_METHOD_KEY)).toContain("balanced-review");
  });

  it("drops invalid or overlapping stored records instead of guessing", () => {
    localStorage.setItem(
      HIFZ_MEMORIZED_KEY,
      JSON.stringify({
        ranges: [
          { id: "a", surah: 2, from: 1, to: 10, status: "good", createdAt: 1 },
          { id: "b", surah: 2, from: 5, to: 12, status: "good", createdAt: 1 },
          { id: "c", surah: 1, from: 1, to: 9, status: "good" },
          { id: "d", surah: 3, from: 1, to: 2, status: "mastered" },
        ],
        startingFromZeroAt: "x",
      }),
    );
    const s = loadHifzMemorized();
    expect(s.ranges.map((r) => r.id)).toEqual(["a"]);
    expect(s.ranges[0].memorizedAt).toEqual({ kind: "unknown" });
    expect(s.startingFromZeroAt).toBeNull();
    localStorage.setItem(HIFZ_MEMORIZED_KEY, "{not json");
    expect(loadHifzMemorized()).toEqual(EMPTY);
  });
});

describe("suggestions from the Phase 1 answers", () => {
  it("uses only what was answered", () => {
    expect(suggestFromAnswers({ situation: "new" })).toBeNull();
    expect(suggestFromAnswers({ situation: "whole" })?.juz).toHaveLength(30);
    expect(suggestFromAnswers({ situation: "scattered", holdings: { juz: [30, 29], surahs: [36, 18] } })).toEqual({ juz: [29, 30], surahs: [18, 36] });
    expect(suggestFromAnswers({ situation: "scattered", holdings: "later" })).toBeNull();
    expect(suggestFromAnswers({ situation: "several", connected: "from-start", reach: 3 })).toEqual({ juz: [1, 2, 3], surahs: [] });
    expect(suggestFromAnswers({ situation: "several", connected: "from-end", reach: 28 })).toEqual({ juz: [28, 29, 30], surahs: [] });
    expect(suggestFromAnswers({ situation: "several", connected: "from-start", reach: "unsure" })).toBeNull();
  });
});
