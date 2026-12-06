// @vitest-environment jsdom
// «صلاتك من محفوظك» (Phase 6, 2026-12-06): passages only from registered memorization (whole surahs when
// fully registered, exact ranges otherwise), the three modes, recording only what the user confirms, and
// that a recitation is never a revision — only a difficulty signal reaches the plan.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, HIFZ_MEMORIZED_KEY } from "./hifzMemorized";
import type { HifzMemorizedState, HifzStatus, MemorizedRange } from "./hifzMemorized";
import { emptyPlan } from "./hifzPlanModel";
import type { HifzPlanState } from "./hifzPlanModel";
import { startPlan, syncUnits, weakReason } from "./hifzPlanEngine";
import { subscribeHifzChanges } from "./hifzChanges";
import {
  DEFAULT_PRAYER,
  HIFZ_PRAYER_KEY,
  applyPrayerResults,
  loadHifzPrayer,
  passagePagesOf,
  prayerKey,
  prayerPassages,
  recordRecitation,
  saveHifzPrayer,
  suggestionOrder,
} from "./hifzPrayer";
import type { HifzPrayerState, PrayerPassage } from "./hifzPrayer";

const TODAY = 20_000;
const NOW = TODAY * 86_400_000;
const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const reg = (...parts: [number, number, number, HifzStatus?][]) => parts.reduce((m, [surah, from, to, status]) => addMemorized(m, [{ surah, from, to }], { status: status ?? "good", addedAs: { kind: "ayahs" } }, NOW).state, EMPTY).ranges;
// As the app does: the plan, then its page records for what is registered.
const planFor = (ranges: readonly MemorizedRange[]): HifzPlanState => syncUnits(startPlan(emptyPlan(NOW), { dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, NOW, ranges), ranges, TODAY, "balanced-review");
const fresh = (over: Partial<HifzPrayerState> = {}): HifzPrayerState => ({ ...DEFAULT_PRAYER, events: [], ...over });
const keys = (ps: PrayerPassage[]) => ps.map(prayerKey);

beforeEach(() => localStorage.clear());

describe("passages come only from registered memorization", () => {
  it("a fully registered surah is one whole passage; a partial one keeps its exact ranges", () => {
    const ps = prayerPassages(reg([112, 1, 4], [36, 1, 40], [36, 60, 83], [2, 255, 257]));
    expect(keys(ps)).toEqual(["2:255-257", "36:1-40", "36:60-83", "112:1-4"]); // Mushaf order
    expect(ps.find((p) => p.surah === 112)!.whole).toBe(true);
    expect(ps.filter((p) => p.surah === 36).every((p) => !p.whole)).toBe(true);
  });

  it("adjacent or overlapping registered ranges form one passage, keeping the most cautious status", () => {
    const ps = prayerPassages(reg([67, 1, 15, "good"], [67, 16, 30, "needs-review"]));
    expect(keys(ps)).toEqual(["67:1-30"]);
    expect(ps[0].whole).toBe(true);
    expect(ps[0].status).toBe("needs-review");
  });

  it("never an unregistered verse, and nothing when nothing is registered", () => {
    const ranges = reg([36, 1, 12], [36, 20, 25]);
    for (const p of prayerPassages(ranges)) for (let a = p.from; a <= p.to; a++) expect(ranges.some((r) => r.surah === p.surah && r.from <= a && r.to >= a)).toBe(true);
    expect(prayerPassages([])).toEqual([]);
    expect(suggestionOrder(fresh(), { ranges: [], plan: null, today: TODAY })).toEqual([]);
  });
});

describe("the three modes", () => {
  const ranges = reg([2, 255, 257], [36, 1, 40], [67, 1, 30], [112, 1, 4]);

  it("in order: continues after the last passage recited, wrapping round", () => {
    expect(keys(suggestionOrder(fresh(), { ranges, plan: null, today: TODAY }))[0]).toBe("2:255-257");
    expect(keys(suggestionOrder(fresh({ lastKey: "36:1-40" }), { ranges, plan: null, today: TODAY }))).toEqual(["67:1-30", "112:1-4", "2:255-257", "36:1-40"]);
    expect(keys(suggestionOrder(fresh({ lastKey: "112:1-4" }), { ranges, plan: null, today: TODAY }))[0]).toBe("2:255-257");
  });

  it("random: every registered passage, the last one recited offered last", () => {
    const order = suggestionOrder(fresh({ mode: "random", lastKey: "67:1-30" }), { ranges, plan: null, today: TODAY, rng: () => 0.5 });
    expect(new Set(keys(order))).toEqual(new Set(keys(prayerPassages(ranges))));
    expect(prayerKey(order[order.length - 1])).toBe("67:1-30");
  });

  it("what needs care: «يحتاج مراجعة», harder pages and recent hesitation come first", () => {
    const marked = reg([2, 255, 257], [36, 1, 40, "needs-review"], [67, 1, 30], [112, 1, 4]);
    expect(prayerKey(suggestionOrder(fresh({ mode: "care" }), { ranges: marked, plan: null, today: TODAY })[0])).toBe("36:1-40");
    const plan = planFor(ranges);
    const hard = { ...plan, units: { ...plan.units } };
    for (const pg of passagePagesOf({ surah: 112, from: 1, to: 4 })) hard.units[`p${pg}`] = { ...hard.units[`p${pg}`], difficulty: 4, lastReviewed: TODAY };
    for (const k of Object.keys(hard.units)) if (!passagePagesOf({ surah: 112, from: 1, to: 4 }).includes(hard.units[k].page)) hard.units[k] = { ...hard.units[k], lastReviewed: TODAY };
    expect(prayerKey(suggestionOrder(fresh({ mode: "care" }), { ranges, plan: hard, today: TODAY })[0])).toBe("112:1-4");
    const hesitant = fresh({ mode: "care", events: [{ id: "x", at: NOW, day: TODAY - 1, surah: 2, from: 255, to: 257, result: "hesitated" }] });
    expect(prayerKey(suggestionOrder(hesitant, { ranges, plan: { ...plan, units: Object.fromEntries(Object.entries(plan.units).map(([k, u]) => [k, { ...u, lastReviewed: TODAY }])) }, today: TODAY })[0])).toBe("2:255-257");
  });
});

describe("recording only what the user confirms", () => {
  const ranges = reg([67, 1, 30], [112, 1, 4]);
  const mulk = prayerPassages(ranges)[0];

  it("«لم أقرأه» records nothing at all", () => {
    const s = fresh();
    expect(recordRecitation(s, mulk, null, ranges, TODAY, NOW)).toBe(s);
  });

  it("recited easily, or with hesitation: one event each, and «in order» moves on", () => {
    let s = recordRecitation(fresh(), mulk, "easy", ranges, TODAY, NOW);
    s = recordRecitation(s, mulk, "hesitated", ranges, TODAY, NOW + 1);
    expect(s.events.map((e) => [e.surah, e.from, e.to, e.result])).toEqual([[67, 1, 30, "easy"], [67, 1, 30, "hesitated"]]);
    expect(s.lastKey).toBe("67:1-30");
    expect(prayerKey(suggestionOrder(s, { ranges, plan: null, today: TODAY })[0])).toBe("112:1-4");
  });

  it("a passage that is no longer registered is not recorded", () => {
    const s = fresh();
    expect(recordRecitation(s, { surah: 36, from: 1, to: 10, whole: false, status: "good" }, "easy", ranges, TODAY, NOW)).toBe(s);
  });
});

describe("a recitation is not a revision: only a signal reaches the plan", () => {
  const ranges = reg([67, 1, 30]);
  const mulk = prayerPassages(ranges)[0];

  it("easy changes nothing in the plan; hesitation raises priority a little and leaves a signal", () => {
    const plan = planFor(ranges);
    const easy = applyPrayerResults(plan, recordRecitation(fresh(), mulk, "easy", ranges, TODAY, NOW + 1));
    expect(easy.units).toEqual(plan.units);
    expect(easy.coverage).toEqual(plan.coverage);
    const s = recordRecitation(fresh(), mulk, "hesitated", ranges, TODAY, NOW + 2);
    const after = applyPrayerResults(plan, s);
    for (const pg of passagePagesOf(mulk)) {
      const u0 = plan.units[`p${pg}`];
      const u = after.units[`p${pg}`];
      expect(u.difficulty).toBe(u0.difficulty + 0.5);
      expect(u.recallDifficulties).toEqual([{ day: TODAY, source: "prayer" }]);
      // Never a revision, never a date change, never mastery.
      expect(u.due).toBe(u0.due);
      expect(u.interval).toBe(u0.interval);
      expect(u.history).toEqual(u0.history);
      expect(u.phase).toBe(u0.phase);
      expect(u.lastReviewed).toBe(u0.lastReviewed);
      // One hesitation alone does not bring the page into the weak queue.
      expect(weakReason(u, "good", TODAY)).toBeNull();
    }
    expect(after.coverage).toEqual(plan.coverage);
    expect(after.reschedules).toEqual(plan.reschedules);
    expect(after.days).toEqual(plan.days);
    // Applied once.
    expect(applyPrayerResults(after, s)).toEqual(after);
  });

  it("two hesitations within 14 days bring the page into the weak queue — the gradual route", () => {
    let s = recordRecitation(fresh(), mulk, "hesitated", ranges, TODAY, NOW + 1);
    s = recordRecitation(s, mulk, "hesitated", ranges, TODAY + 3, NOW + 3 * 86_400_000);
    const after = applyPrayerResults(planFor(ranges), s);
    const pg = passagePagesOf(mulk)[0];
    expect(weakReason(after.units[`p${pg}`], "good", TODAY + 3)).toBe("weak-results");
  });
});

describe("storage", () => {
  it("defaults: the card shown, «in order», nothing recorded", () => {
    expect(loadHifzPrayer()).toEqual(DEFAULT_PRAYER);
  });

  it("keeps verse references only, never Qur'an text; invalid entries are dropped; «محفوظي» is untouched", () => {
    const ranges = reg([112, 1, 4]);
    localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify({ ranges, startingFromZeroAt: null }));
    const before = localStorage.getItem(HIFZ_MEMORIZED_KEY);
    const s = recordRecitation(fresh({ mode: "care", enabled: false }), prayerPassages(ranges)[0], "easy", ranges, TODAY, NOW);
    saveHifzPrayer(s);
    expect(localStorage.getItem(HIFZ_PRAYER_KEY)!).not.toMatch(/[ء-ي]/);
    expect(loadHifzPrayer()).toEqual(s);
    expect(localStorage.getItem(HIFZ_MEMORIZED_KEY)).toBe(before);
    localStorage.setItem(HIFZ_PRAYER_KEY, JSON.stringify({ enabled: "yes", mode: "loud", lastKey: "x", events: [{ id: 1 }, s.events[0]] }));
    expect(loadHifzPrayer()).toEqual({ enabled: true, mode: "sequential", lastKey: null, shown: null, events: [s.events[0]] });
  });

  it("saving tells the plan's listeners (the reminder re-prepares)", () => {
    let n = 0;
    const off = subscribeHifzChanges(() => n++);
    saveHifzPrayer(fresh());
    off();
    expect(n).toBe(1);
  });
});
