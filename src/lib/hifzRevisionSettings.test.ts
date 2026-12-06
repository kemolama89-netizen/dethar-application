// @vitest-environment jsdom
// The daily revision program's groundwork: settings defaults and limits, the coverage state, and the
// plan's loader keeping both optional — old stored plans load exactly as before, invalid values are
// dropped (never guessed), and changing them never touches the plan's history.
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_REVISION, REVISION_LIMITS, revisionSettings, validCoverage, validRevision } from "./hifzRevisionSettings";
import { HIFZ_PLAN_KEY, emptyPlan, loadHifzPlan, saveHifzPlan } from "./hifzPlanModel";
import type { HifzPlanState } from "./hifzPlanModel";
import { addMemorized, juzSegments } from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { completeTask, ensureDay, startPlan } from "./hifzPlanEngine";

beforeEach(() => localStorage.clear());

describe("revision settings", () => {
  it("defaults: 3 Juz, a 3-day shortest round, 15% for weak passages, 3 recall tests, the author's Five Fortresses week", () => {
    expect(DEFAULT_REVISION).toEqual({ targetJuz: 3, minRoundDays: 3, weakShareMax: 0.15, checksPerDay: 3, ffEvenSpread: false });
    expect(revisionSettings(undefined)).toEqual(DEFAULT_REVISION);
    expect(revisionSettings(null)).toEqual(DEFAULT_REVISION);
    expect(Object.isFrozen(DEFAULT_REVISION)).toBe(true);
  });

  it("the target is 2 or 3 Juz, nothing else", () => {
    expect(revisionSettings({ targetJuz: 2 }).targetJuz).toBe(2);
    expect(revisionSettings({ targetJuz: 3 }).targetJuz).toBe(3);
    for (const bad of [1, 2.5, 4, 0, -3, "3", null, NaN]) expect(revisionSettings({ targetJuz: bad }).targetJuz).toBe(3);
    expect(REVISION_LIMITS.targetJuz).toEqual([2, 3]);
  });

  it("each field is kept only when valid; an invalid one falls back to its default alone", () => {
    expect(validRevision({ targetJuz: 2, minRoundDays: 5, weakShareMax: 0.1, checksPerDay: 2, ffEvenSpread: true })).toEqual({ targetJuz: 2, minRoundDays: 5, weakShareMax: 0.1, checksPerDay: 2, ffEvenSpread: true });
    expect(validRevision({ targetJuz: 2, minRoundDays: 0, weakShareMax: 0.9, checksPerDay: 7, ffEvenSpread: "yes" })).toEqual({ targetJuz: 2 });
    expect(revisionSettings({ minRoundDays: 2.5, checksPerDay: -1 })).toEqual(DEFAULT_REVISION);
    expect(revisionSettings({ minRoundDays: 60, weakShareMax: 0, checksPerDay: 0 })).toEqual({ ...DEFAULT_REVISION, minRoundDays: 60, weakShareMax: 0, checksPerDay: 0 });
    expect(validRevision({ minRoundDays: 61, weakShareMax: 0.31 })).toBeUndefined();
    expect(validRevision("3 Juz")).toBeUndefined();
    expect(validRevision([3])).toBeUndefined();
  });
});

describe("coverage state", () => {
  const good = { round: 2, roundStartedDay: 20_000, cursorPage: 62, spans: [{ surah: 1, from: 1, to: 7, day: 20_000, source: "coverage" }, { surah: 67, from: 1, to: 4, day: 20_001, source: "weak" }], rounds: [{ round: 1, startedDay: 19_990, endedDay: 19_999, pages: 201.5 }] };

  it("a valid state is kept as it is", () => {
    expect(validCoverage(good)).toEqual(good);
  });

  it("without a readable round it is dropped whole (it cannot be rebuilt by guessing)", () => {
    for (const bad of [{ ...good, round: 0 }, { ...good, round: 1.5 }, { ...good, roundStartedDay: "x" }, { cursorPage: 5 }, null, "round 2", []]) expect(validCoverage(bad)).toBeUndefined();
  });

  it("bad entries are dropped one by one; the rest is kept", () => {
    const c = validCoverage({
      ...good,
      cursorPage: 605,
      spans: [
        good.spans[0],
        { surah: 0, from: 1, to: 1, day: 1, source: "coverage" },
        { surah: 1, from: 1, to: 8, day: 1, source: "coverage" },
        { surah: 2, from: 5, to: 4, day: 1, source: "coverage" },
        { surah: 2, from: 1, to: 5, day: "today", source: "coverage" },
        { surah: 2, from: 1, to: 5, day: 1, source: "listening" },
        { ...good.spans[1], note: "x" },
        "s",
      ],
      rounds: [good.rounds[0], { round: 0, startedDay: 1, endedDay: 2, pages: 3 }, { round: 3, startedDay: 5, endedDay: 4, pages: 1 }, { round: 4, startedDay: 1, endedDay: 2, pages: -1 }, "r"],
    })!;
    expect(c.cursorPage).toBeNull();
    expect(c.spans).toEqual(good.spans);
    expect(c.rounds).toEqual(good.rounds);
  });

  it("partial pages keep their fractional page count in a finished round", () => {
    expect(validCoverage(good)!.rounds[0].pages).toBe(201.5);
  });

  it("extra keys in a stored round are not carried along", () => {
    expect(validCoverage({ ...good, rounds: [{ ...good.rounds[0], note: "x" }] })!.rounds[0]).toEqual(good.rounds[0]);
  });
});

describe("the plan's loader", () => {
  const stored = (p: object) => localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(p));

  it("an old stored plan (before these fields) loads exactly as before, without them", () => {
    const old = { ...emptyPlan(1_700_000_000_000), newAmount: 0.5, units: { p582: { page: 582, phase: "stable", stage: 5, interval: 30, due: 20_010, lastReviewed: 19_980, difficulty: 0, streak: 2, enteredAt: 19_900, history: [{ day: 19_980, outcome: "ok", track: "old" }] } } };
    stored(old);
    const p = loadHifzPlan();
    expect(p).toEqual(old);
    expect("revision" in p).toBe(false);
    expect("coverage" in p).toBe(false);
  });

  it("a realistic plan saved with the OLD coverage format (one date per page): what is kept and what is dropped", () => {
    // Built by the real engine: 14 days of balanced review over 2 Juz, with results, then the Phase 1 coverage shape.
    const DAY = 20_000;
    const NOW = DAY * 86_400_000;
    let mem: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
    for (const j of [29, 30]) mem = addMemorized(mem, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }).state;
    let plan = startPlan(emptyPlan(NOW), { dailyMinutes: 45, newDaysPerWeek: 3, targetMonths: null, order: { kind: "backward" } }, "balanced-review", {}, null, NOW, mem.ranges);
    for (let d = DAY; d < DAY + 14; d++) {
      const now = NOW + (d - DAY) * 86_400_000;
      plan = ensureDay(plan, mem.ranges, "balanced-review", d, now);
      for (const t of plan.days[String(d)].tasks.filter((x) => x.status === "pending")) {
        const outcome = ["new", "recent", "old", "near", "far"].includes(t.track) ? (d % 3 === 0 ? "looked" : "ok") : null;
        const r = completeTask(plan, mem, "balanced-review", d, t.id, outcome, now);
        plan = r.plan;
        mem = r.memorized;
      }
    }
    const oldCoverage = { round: 2, roundStartedDay: DAY + 9, cursorPage: 589, coveredDay: { p582: DAY + 9, p583: DAY + 10, p584: DAY + 12 }, rounds: [{ round: 1, startedDay: DAY, endedDay: DAY + 8, pages: 39.5 }] };
    const saved = { ...plan, revision: { targetJuz: 2 }, coverage: oldCoverage };
    stored(saved);
    const raw = localStorage.getItem(HIFZ_PLAN_KEY);
    const p = loadHifzPlan();

    // The fixture is realistic: day plans, per-page histories with results, new-memorization sessions.
    expect(Object.keys(p.days)).toHaveLength(14);
    expect(Object.values(p.units).some((u) => u.history.some((h) => h.outcome === "looked"))).toBe(true);
    expect(p.newSessions.length).toBeGreaterThan(0);
    // Kept: every field of the plan other than coverage, exactly.
    const { coverage: _old, ...restSaved } = JSON.parse(raw!) as HifzPlanState;
    const { coverage: _new, ...restLoaded } = p;
    expect(restLoaded).toEqual(restSaved);
    // Kept in coverage: the round, its start day, the bookmark and the finished rounds.
    expect(p.coverage).toEqual({ round: 2, roundStartedDay: DAY + 9, cursorPage: 589, spans: [], rounds: oldCoverage.rounds });
    // Dropped on purpose: the per-page dates of the current round. A page date cannot say which verses
    // were revised, so they are not converted; the current round's progress starts empty.
    expect("coveredDay" in p.coverage!).toBe(false);
    // Loading alone does not rewrite storage; the old dates are lost only when the plan is next saved.
    expect(localStorage.getItem(HIFZ_PLAN_KEY)).toBe(raw);
  });

  it("valid new fields load; invalid ones are dropped without touching anything else", () => {
    const base = { ...emptyPlan(1_700_000_000_000), newAmount: 0.5 };
    stored({ ...base, revision: { targetJuz: 2, checksPerDay: 9 }, coverage: { round: 1, roundStartedDay: 20_000, cursorPage: 3, spans: [], rounds: [] } });
    const p = loadHifzPlan();
    expect(p.revision).toEqual({ targetJuz: 2 });
    expect(p.coverage).toEqual({ round: 1, roundStartedDay: 20_000, cursorPage: 3, spans: [], rounds: [] });
    expect(p.newAmount).toBe(0.5);

    stored({ ...base, revision: { targetJuz: 7 }, coverage: { round: -1 } });
    const q = loadHifzPlan();
    expect("revision" in q).toBe(false);
    expect("coverage" in q).toBe(false);
    expect(q.newAmount).toBe(0.5);
  });

  it("a change of target round-trips through storage and keeps the plan's history", () => {
    const plan: HifzPlanState = { ...emptyPlan(1_700_000_000_000), reschedules: [{ day: 20_000, page: 590, to: 20_001, reason: "postponed" }] };
    saveHifzPlan({ ...plan, revision: { targetJuz: 2 } });
    const loaded = loadHifzPlan();
    expect(revisionSettings(loaded.revision).targetJuz).toBe(2);
    expect(loaded.reschedules).toEqual(plan.reschedules);
    saveHifzPlan({ ...loaded, revision: { ...loaded.revision, targetJuz: 3 } });
    expect(loadHifzPlan().reschedules).toEqual(plan.reschedules);
    expect(loadHifzPlan().revision).toEqual({ targetJuz: 3 });
  });
});
