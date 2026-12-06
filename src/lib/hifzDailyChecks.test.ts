// @vitest-environment jsdom
// D11 (2026-12-06): the day's optional short recall checks in «خطتي». 0–3 a day, the user's choice;
// each one passage on its own page; never more than the chosen number in a day; never a plan task, so
// they never touch the day's tasks, its completion or the reminder; their results are ordinary test
// results (signals only, decision 8).
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, juzSegments, loadHifzMemorized } from "./hifzMemorized";
import type { MemorizedRange } from "./hifzMemorized";
import { emptyPlan } from "./hifzPlanModel";
import type { HifzPlanState } from "./hifzPlanModel";
import { ensureDay, setRevision, startPlan } from "./hifzPlanEngine";
import { answerItem, checksPerDayOf, dailyChecks, emptyTests, endSession, isRegistered, placeKey, revealItem, selectPassages, startDailyCheck, startSession } from "./hifzTests";
import type { HifzTestsState } from "./hifzTests";
import { buildHifzNotices } from "./hifzNotify";

const TODAY = 20_000;
let now = 1_700_000_000_000;
const tick = () => (now += 60_000);

const registerJuz = (...js: number[]): MemorizedRange[] => {
  let s = loadHifzMemorized();
  for (const j of js) s = addMemorized(s, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }).state;
  return s.ranges;
};
const planFor = (ranges: readonly MemorizedRange[]): HifzPlanState => ensureDay(startPlan(emptyPlan(now), { dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" } }, "balanced-review", { situation: "scattered", wish: "both" }, null, now, ranges), ranges, "balanced-review", TODAY, now);

/** Does one check from the list: start it, reveal, answer. */
function doCheck(tests: HifzTestsState, place: string, ranges: readonly MemorizedRange[], plan: HifzPlanState, day = TODAY): HifzTestsState {
  const r = startDailyCheck(tests, place, { ranges, plan, today: day }, tick());
  expect(r.session).not.toBeNull();
  const item = r.session!.items[0];
  let t = revealItem(r.tests, r.session!.id, item.id);
  t = answerItem(t, r.session!.id, item.id, "recalled", tick());
  return endSession(t, r.session!.id, tick());
}

beforeEach(() => localStorage.clear());

describe("D11: the day's optional short recall checks", () => {
  it("3 by default (D11), each one registered passage on a different page", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    expect(checksPerDayOf(plan)).toBe(3);
    const checks = dailyChecks({ ranges, plan, today: TODAY, tests: emptyTests() }, 3);
    expect(checks).toHaveLength(3);
    expect(new Set(checks.map((c) => c.passage.page)).size).toBe(3);
    for (const c of checks) {
      expect(c.done).toBe(false);
      expect(isRegistered(ranges, c.passage)).toBe(true);
    }
  });

  it("the user controls the number: 0 turns them off", () => {
    const ranges = registerJuz(30);
    const plan = setRevision(planFor(ranges), { checksPerDay: 0 }, TODAY, now);
    expect(checksPerDayOf(plan)).toBe(0);
    expect(dailyChecks({ ranges, plan, today: TODAY, tests: emptyTests() }, checksPerDayOf(plan))).toEqual([]);
    expect(selectPassages("daily-check", { ranges, plan, today: TODAY, tests: emptyTests() })).toEqual([]);
    const one = setRevision(planFor(ranges), { checksPerDay: 1 }, TODAY, now);
    expect(dailyChecks({ ranges, plan: one, today: TODAY, tests: emptyTests() }, checksPerDayOf(one))).toHaveLength(1);
  });

  it("stable through the day, never more than the chosen number: done ones stay counted", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    let tests = emptyTests();
    const first = dailyChecks({ ranges, plan, today: TODAY, tests }, 3);
    tests = doCheck(tests, placeKey(first[0].passage), ranges, plan);
    const after = dailyChecks({ ranges, plan, today: TODAY, tests }, 3);
    expect(after).toHaveLength(3);
    expect(after.filter((c) => c.done).map((c) => placeKey(c.passage))).toEqual([placeKey(first[0].passage)]);
    for (const c of after.filter((x) => !x.done)) tests = doCheck(tests, placeKey(c.passage), ranges, plan);
    const end = dailyChecks({ ranges, plan, today: TODAY, tests }, 3);
    expect(end.every((c) => c.done)).toBe(true);
    // Nothing more today: a fourth is not offered, and starting one is refused.
    expect(startDailyCheck(tests, placeKey(first[0].passage), { ranges, plan, today: TODAY }, tick()).session).toBeNull();
    expect(selectPassages("daily-check", { ranges, plan, today: TODAY, tests })).toEqual([]);
    // A new day offers new ones.
    expect(dailyChecks({ ranges, plan, today: TODAY + 1, tests }, 3).every((c) => !c.done)).toBe(true);
  });

  it("only a passage from today's list can be started", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    expect(startDailyCheck(emptyTests(), "p1s1", { ranges, plan, today: TODAY }, tick()).session).toBeNull();
    const [c] = dailyChecks({ ranges, plan, today: TODAY, tests: emptyTests() }, 3);
    const r = startDailyCheck(emptyTests(), placeKey(c.passage), { ranges, plan, today: TODAY }, tick());
    expect(r.session?.kind).toBe("daily-check");
    expect(r.session?.items.map((i) => [i.surah, i.from, i.to])).toEqual([[c.passage.surah, c.passage.from, c.passage.to]]);
  });

  it("never a plan task: the day's tasks and the reminder are the same with or without checks", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    let tests = emptyTests();
    const before = JSON.stringify(plan.days[String(TODAY)]);
    const noticesBefore = buildHifzNotices("ar", { plan, ranges, method: "balanced-review", tests }, TODAY, now);
    for (const c of dailyChecks({ ranges, plan, today: TODAY, tests }, 3)) tests = doCheck(tests, placeKey(c.passage), ranges, plan);
    expect(JSON.stringify(plan.days[String(TODAY)])).toBe(before);
    // All recalled well: no signal moves a page, so the reminder's text stays the same.
    expect(buildHifzNotices("ar", { plan, ranges, method: "balanced-review", tests }, TODAY, now)).toEqual(noticesBefore);
  });

  it("other tests are unchanged and never pick the daily-check kind by themselves", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    expect(startSession(emptyTests(), "weekly", { ranges, plan, today: TODAY }, tick()).session?.items.length).toBe(5);
  });

  it("nothing registered: no checks", () => {
    expect(dailyChecks({ ranges: [], plan: null, today: TODAY, tests: emptyTests() }, 3)).toEqual([]);
  });
});
