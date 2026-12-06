// @vitest-environment jsdom
// Daily revision program, Phase 4A (2026-12-05): the older-revision portion (decision A), coverage
// recording, the weak-passage queue (decision E), skip / add for today, the gentle-return offer
// (decision F), the revision settings, and that each method keeps its own scheduling.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, juzSegments, surahSegment } from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { HIFZ_PLAN_KEY, emptyPlan, loadHifzPlan } from "./hifzPlanModel";
import type { HifzPlanState, Outcome, PlanSettings, Task, UnitState } from "./hifzPlanModel";
import {
  addToToday,
  answerReturnOffer,
  completeTask,
  ensureDay,
  generateDay,
  portionSize,
  replanToday,
  setRevision,
  skipTask,
  startPlan,
  syncUnits,
  undoSkip,
  weakReason,
} from "./hifzPlanEngine";
import { coverageProgress } from "./hifzCoverage";
import { DEFAULT_REVISION } from "./hifzRevisionSettings";
import type { HifzMethodId } from "../data/hifzMethods";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const DAY = 20_000;
const NOW = DAY * 86_400_000;
const at = (d: number) => NOW + (d - DAY) * 86_400_000;
const REVISION = ["recent", "old", "near", "far", "weak"];
const settings = (over: Partial<PlanSettings> = {}): PlanSettings => ({ dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null, ...over });
const withJuz = (status: "good" | "new" | "needs-review", ...js: number[]) => js.reduce((m, j) => addMemorized(m, juzSegments(j), { status, addedAs: { kind: "juz", juz: j } }).state, EMPTY);
const start = (method: HifzMethodId, over: Partial<PlanSettings> = {}) => startPlan(emptyPlan(NOW), settings(over), method, {}, null, NOW);
const dayOf = (p: HifzPlanState, d = DAY) => p.days[String(d)];
const tasksOf = (p: HifzPlanState, track: string, d = DAY) => dayOf(p, d).tasks.filter((t) => t.track === track);
const pagesOf = (ts: Task[]) => ts.flatMap((t) => t.pages);
const unit = (p: HifzPlanState, page: number) => p.units[`p${page}`];

/** Does every pending revision task of day `d` (the others are left alone). */
function reviseDay(plan: HifzPlanState, mem: HifzMemorizedState, method: HifzMethodId, d: number, outcome: Outcome = "ok") {
  plan = ensureDay(plan, mem.ranges, method, d, at(d));
  for (const t of dayOf(plan, d).tasks.filter((x) => x.status === "pending" && REVISION.includes(x.track))) plan = completeTask(plan, mem, method, d, t.id, outcome, at(d)).plan;
  return plan;
}

const strip = (ts: Task[]) => ts.map(({ id: _id, ...rest }) => rest);

beforeEach(() => localStorage.clear());

describe("decision A: Balanced's older-revision portion from the coverage bookmark", () => {
  it("portion size: at least the cycle's share, at most the Juz target and the shortest round", () => {
    expect(portionSize(600, 600, 30, DEFAULT_REVISION)).toEqual({ min: 20, max: 60 });
    expect(portionSize(43, 43, 30, DEFAULT_REVISION)).toEqual({ min: 2, max: 15 });
    expect(portionSize(600, 600, 30, { ...DEFAULT_REVISION, targetJuz: 2 }).max).toBe(40);
    expect(portionSize(90, 90, 30, { ...DEFAULT_REVISION, minRoundDays: 10 }).max).toBe(9);
    expect(portionSize(0, 0, 30, DEFAULT_REVISION)).toEqual({ min: 0, max: 0 });
  });

  it("takes stable pages in Mushaf order from the bookmark, within the time; the round closes and restarts", () => {
    const mem = withJuz("good", 29, 30); // pages 562–604
    let plan = reviseDay(start("balanced-review"), mem, "balanced-review", DAY);
    const day1 = pagesOf(tasksOf(plan, "old"));
    // 43 pages ÷ 3-day shortest round = 15; 30 minutes hold 15 pages.
    expect(day1).toEqual(Array.from({ length: 15 }, (_, i) => 562 + i));
    expect(tasksOf(plan, "old").every((t) => t.reason === "old-coverage")).toBe(true);
    expect(coverageProgress(plan.coverage!, mem.ranges).bookmarkPage).toBe(577);
    plan = reviseDay(plan, mem, "balanced-review", DAY + 1);
    expect(pagesOf(tasksOf(plan, "old", DAY + 1))[0]).toBe(577);
    plan = reviseDay(plan, mem, "balanced-review", DAY + 2);
    expect(plan.coverage!.round).toBe(2);
    expect(plan.coverage!.rounds).toHaveLength(1);
    // The next round starts again at the first registered page.
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY + 3, at(DAY + 3));
    expect(pagesOf(tasksOf(plan, "old", DAY + 3))[0]).toBe(562);
  });

  it("less time: fewer pages, the rest waits; nothing piles up", () => {
    const mem = withJuz("good", 29, 30);
    const plan = ensureDay(start("balanced-review", { dailyMinutes: 10 }), mem.ranges, "balanced-review", DAY, NOW);
    expect(pagesOf(tasksOf(plan, "old"))).toEqual([562, 563, 564, 565, 566]);
  });

  it("never takes a page that is still on the retention ladder (two schedules, not merged)", () => {
    let mem = withJuz("good", 30);
    mem = addMemorized(mem, surahSegment(1), { status: "consolidating", addedAs: { kind: "surah" } }).state;
    let plan = syncUnits(start("balanced-review"), mem.ranges, DAY, "balanced-review");
    plan = { ...plan, units: { ...plan.units, p1: { ...unit(plan, 1), due: DAY + 100 } } };
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    expect(pagesOf(tasksOf(plan, "old"))).not.toContain(1);
    expect(pagesOf(tasksOf(plan, "recent"))).not.toContain(1);
    // The bookmark itself waits at page 1 (the first registered page) until it is revised.
    expect(coverageProgress(plan.coverage!, mem.ranges).bookmarkPage).toBe(1);
  });

  it("the older cycle ends while a page is still consolidating: that page is left to its ladder, the next older pass begins, nothing counts twice", () => {
    let mem = withJuz("good", 30); // 23 stable pages, 582–604
    mem = addMemorized(mem, surahSegment(1), { status: "consolidating", addedAs: { kind: "surah" } }).state;
    let plan = syncUnits(start("balanced-review"), mem.ranges, DAY, "balanced-review");
    plan = { ...plan, units: { ...plan.units, p1: { ...unit(plan, 1), due: DAY + 10 } } };
    const before: UnitState = unit(plan, 1);
    const verses = (p: HifzPlanState) => p.coverage!.spans.reduce((n, s) => n + s.to - s.from + 1, 0);
    let nextPassDay: number | null = null;
    for (let d = DAY; d < DAY + 10; d++) {
      plan = reviseDay(plan, mem, "balanced-review", d);
      const ts = dayOf(plan, d).tasks;
      // Never revised early, by any track, to close the cycle.
      expect(pagesOf(ts)).not.toContain(1);
      if (nextPassDay === null && ts.some((t) => t.reason === "old-next-pass")) nextPassDay = d;
    }
    // 24 pages ÷ 3-day shortest round = 8 a day: the stable pages are covered in 3 days, then the next pass begins.
    expect(nextPassDay).toBe(DAY + 3);
    const pass = tasksOf(plan, "old", DAY + 3);
    expect(pass.every((t) => t.reason === "old-next-pass")).toBe(true);
    expect(pagesOf(pass)).toEqual([582, 583, 584, 585, 586, 587, 588, 589]);
    expect(pagesOf(tasksOf(plan, "old", DAY + 4))[0]).toBe(590);
    // The consolidating page: schedule and history untouched; the round waits for it, and nothing was counted twice.
    const after = unit(plan, 1);
    expect(after).toEqual(before);
    expect(plan.coverage!.round).toBe(1);
    const covered = verses(plan);
    expect(new Set(plan.coverage!.spans.flatMap((s) => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.surah * 1000 + s.from + i))).size).toBe(covered);
    // Its own ladder review, when due, covers it and the round closes by the existing rule.
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY + 10, at(DAY + 10));
    expect(pagesOf(tasksOf(plan, "recent", DAY + 10))).toEqual([1]);
    plan = reviseDay(plan, mem, "balanced-review", DAY + 10);
    expect(plan.coverage!.round).toBe(2);
    expect(plan.coverage!.rounds).toHaveLength(1);
    // The ladder advanced by its own review only.
    expect(unit(plan, 1).stage).toBe(before.stage + 1);
  });

  it("the Juz target and shortest round are the user's settings, each change logged", () => {
    const mem = withJuz("good", 1, 2, 3, 4, 5, 6);
    let plan = start("balanced-review", { dailyMinutes: 180 });
    plan = setRevision(plan, { minRoundDays: 14 }, DAY, NOW);
    expect(plan.revision).toEqual({ minRoundDays: 14 });
    expect(plan.adjustments.at(-1)).toMatchObject({ kind: "revision", from: 3, to: 14, by: "user", reason: "user-minRoundDays" });
    expect(setRevision(plan, { minRoundDays: 14 }, DAY, NOW)).toBe(plan);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    // ~121 pages ÷ 14 days → 9 pages (time would allow 90).
    expect(pagesOf(tasksOf(plan, "old")).length).toBe(9);
  });
});

describe("coverage recording", () => {
  it("every rated revision counts per verse, whatever the result; the «محفوظي» status never changes", () => {
    const mem = withJuz("good", 30);
    let plan = ensureDay(start("balanced-review"), mem.ranges, "balanced-review", DAY, NOW);
    const [first] = tasksOf(plan, "old");
    const r = completeTask(plan, mem, "balanced-review", DAY, first.id, "failed", NOW);
    plan = r.plan;
    expect(r.memorized).toBe(mem);
    const spans = plan.coverage!.spans;
    expect(spans.length).toBeGreaterThan(0);
    expect(spans.every((s) => s.source === "coverage" && s.day === DAY)).toBe(true);
    expect(spans.map((s) => [s.surah, s.from, s.to])).toEqual(first.segments.map((s) => [s.surah, s.from, s.to]));
  });

  it("new memorization, reading and listening are not revision and record nothing", () => {
    const mem = withJuz("good", 30);
    let plan = ensureDay(start("five-fortresses", { newDaysPerWeek: 5, order: { kind: "forward", surah: 2, ayah: 1 } }), mem.ranges, "five-fortresses", DAY, NOW);
    let m = mem;
    for (const t of dayOf(plan).tasks.filter((x) => ["new", "reading", "listening", "prep-weekly", "prep-nightly"].includes(x.track))) {
      const r = completeTask(plan, m, "five-fortresses", DAY, t.id, t.track === "new" ? "ok" : null, NOW);
      plan = r.plan;
      m = r.memorized;
    }
    expect(plan.coverage!.spans).toEqual([]);
  });

  it("Five Fortresses: near and far review are recorded with their source; no portion of its own", () => {
    const mem = withJuz("good", 29, 30);
    // A week: the far pages come in their weekly pipe (the author's «طريقة الأنابيب»: here all of them
    // fit Saturday's). Near and far together then cover every page, so the round can close mid-week:
    // the sources are read after each task, before a new round starts.
    let plan = start("five-fortresses", { dailyMinutes: 90 });
    const sources = new Set<string>();
    for (let d = DAY; d < DAY + 7; d++) {
      plan = ensureDay(plan, mem.ranges, "five-fortresses", d, at(d));
      for (const t of dayOf(plan, d).tasks.filter((x) => x.status === "pending" && REVISION.includes(x.track))) {
        plan = completeTask(plan, mem, "five-fortresses", d, t.id, "ok", at(d)).plan;
        for (const s of plan.coverage!.spans) sources.add(s.source);
      }
      expect(tasksOf(plan, "old", d)).toHaveLength(0);
    }
    expect(sources.has("near")).toBe(true);
    expect(sources.has("far")).toBe(true);
    expect([...sources].every((s) => s === "near" || s === "far")).toBe(true);
  });

  it("Adaptive: older revision keeps its intervals and is recorded; no page before it is due", () => {
    const mem = withJuz("good", 29, 30);
    const plan0 = syncUnits(start("dithar-adaptive", { dailyMinutes: 180 }), mem.ranges, DAY, "dithar-adaptive");
    const due = Object.values(plan0.units).filter((u) => u.due <= DAY).map((u) => u.page).sort((a, b) => a - b);
    const plan = reviseDay(plan0, mem, "dithar-adaptive", DAY);
    expect(pagesOf(tasksOf(plan, "old")).sort((a, b) => a - b)).toEqual(due);
    expect(plan.coverage!.spans.every((s) => s.source === "coverage")).toBe(true);
  });
});

describe("decision E: the weak-passage queue", () => {
  const base: UnitState = { page: 600, phase: "stable", stage: 5, interval: 30, due: DAY + 20, lastReviewed: null, difficulty: 0, streak: 0, enteredAt: DAY - 60, history: [] };

  it("enters with «يحتاج مراجعة» or 2 difficult results in 14 days; leaves after 2 successes in a row", () => {
    expect(weakReason(base, "good", DAY)).toBeNull();
    expect(weakReason(base, "needs-review", DAY)).toBe("weak-status");
    const hard = { ...base, history: [{ day: DAY - 13, outcome: "looked" as const, track: "old" as const }, { day: DAY - 2, outcome: "failed" as const, track: "old" as const }] };
    expect(weakReason(hard, "good", DAY)).toBe("weak-results");
    // One of them is now older than 14 days.
    expect(weakReason(hard, "good", DAY + 1)).toBeNull();
    // Hesitating is not a difficult result.
    expect(weakReason({ ...base, history: [{ day: DAY - 1, outcome: "hesitated", track: "old" }, { day: DAY - 2, outcome: "hesitated", track: "old" }] }, "good", DAY)).toBeNull();
    expect(weakReason({ ...hard, streak: 1 }, "good", DAY)).toBe("weak-results");
    expect(weakReason({ ...hard, streak: 2 }, "good", DAY)).toBeNull();
    expect(weakReason({ ...base, streak: 2 }, "needs-review", DAY)).toBeNull();
  });

  it("at most the weak share of the day; the user can change it, including none", () => {
    const mem = withJuz("needs-review", 30);
    let plan = ensureDay(start("balanced-review", { dailyMinutes: 20 }), mem.ranges, "balanced-review", DAY, NOW);
    // 15% of 20 minutes = 3 minutes → one page.
    expect(pagesOf(tasksOf(plan, "weak"))).toHaveLength(1);
    expect(tasksOf(plan, "weak")[0].reason).toBe("weak-status");
    plan = replanToday(setRevision(plan, { weakShareMax: 0.3 }, DAY, NOW), mem.ranges, "balanced-review", DAY, NOW);
    expect(pagesOf(tasksOf(plan, "weak"))).toHaveLength(3);
    plan = replanToday(setRevision(plan, { weakShareMax: 0 }, DAY, NOW), mem.ranges, "balanced-review", DAY, NOW);
    expect(tasksOf(plan, "weak")).toHaveLength(0);
  });

  it("a weak page is never also in the portion; its rating never moves its schedule or its status", () => {
    const mem = withJuz("needs-review", 30);
    let plan = ensureDay(start("balanced-review", { dailyMinutes: 20 }), mem.ranges, "balanced-review", DAY, NOW);
    const [w] = tasksOf(plan, "weak");
    expect(pagesOf(tasksOf(plan, "old"))).not.toContain(w.pages[0]);
    const before = unit(plan, w.pages[0]);
    const r = completeTask(plan, mem, "balanced-review", DAY, w.id, "easy", NOW);
    plan = r.plan;
    const after = unit(plan, w.pages[0]);
    expect([after.due, after.interval, after.phase]).toEqual([before.due, before.interval, before.phase]);
    expect(after.streak).toBe(1);
    expect(r.memorized.ranges.every((x) => x.status === "needs-review")).toBe(true);
    expect(plan.coverage!.spans.some((s) => s.source === "weak")).toBe(true);
  });

  it("two successes in a row and the page leaves the queue", () => {
    let mem = withJuz("good", 29);
    mem = addMemorized(mem, surahSegment(112), { status: "needs-review", addedAs: { kind: "surah" } }).state;
    let plan = start("balanced-review", { dailyMinutes: 20 });
    plan = reviseDay(plan, mem, "balanced-review", DAY, "ok");
    const page = pagesOf(tasksOf(plan, "weak"))[0];
    expect(page).toBe(604);
    plan = reviseDay(plan, mem, "balanced-review", DAY + 1, "ok");
    expect(unit(plan, page).streak).toBeGreaterThanOrEqual(2);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY + 2, at(DAY + 2));
    expect(pagesOf(tasksOf(plan, "weak", DAY + 2))).not.toContain(page);
  });

  it("Five Fortresses: only beyond the near window, and after the author's near, far and preparation", () => {
    const mem = withJuz("good", 28, 29, 30);
    let plan = syncUnits(start("five-fortresses", { dailyMinutes: 90 }), mem.ranges, DAY, "five-fortresses");
    const hard = [{ day: DAY - 1, outcome: "failed" as const, track: "far" as const }, { day: DAY - 3, outcome: "looked" as const, track: "far" as const }];
    const units = { ...plan.units };
    for (const k of Object.keys(units)) units[k] = { ...units[k], history: hard, due: DAY + 5 };
    plan = ensureDay({ ...plan, units }, mem.ranges, "five-fortresses", DAY, NOW);
    const tracks = dayOf(plan).tasks.map((t) => t.track);
    const weak = tasksOf(plan, "weak");
    expect(weak.length).toBeGreaterThan(0);
    const near = new Set(pagesOf(tasksOf(plan, "near")));
    expect(pagesOf(weak).some((p) => near.has(p))).toBe(false);
    const firstWeak = tracks.indexOf("weak");
    for (const tr of ["near", "far", "prep-weekly"] as const) if (tracks.includes(tr)) expect(tracks.lastIndexOf(tr)).toBeLessThan(firstWeak);
    // The author's near review is not shortened for it.
    expect(near.size).toBe(20);
  });
});

describe("skip and add for today", () => {
  it("skip: nothing recorded or moved, it stays skipped through a re-plan, and can be undone", () => {
    const mem = withJuz("good", 30);
    let plan = ensureDay(start("balanced-review"), mem.ranges, "balanced-review", DAY, NOW);
    const [t] = tasksOf(plan, "old");
    const units = plan.units;
    plan = skipTask(plan, DAY, t.id, NOW);
    expect(tasksOf(plan, "old")[0].status).toBe("skipped");
    expect(plan.units).toBe(units);
    expect(plan.coverage!.spans).toEqual([]);
    expect(plan.adjustments.at(-1)).toMatchObject({ kind: "skip", to: t.id, by: "user" });
    plan = replanToday(plan, mem.ranges, "balanced-review", DAY, NOW);
    const again = dayOf(plan).tasks.filter((x) => x.status === "pending").flatMap((x) => x.pages);
    for (const p of t.pages) expect(again).not.toContain(p);
    plan = undoSkip(plan, DAY, t.id);
    expect(dayOf(plan).tasks.find((x) => x.id === t.id)?.status).toBe("pending");
    expect(plan.adjustments.some((a) => a.kind === "skip")).toBe(false);
    // The next day the skipped pages are still the next in the round.
    const skipped = skipTask(plan, DAY, t.id, NOW);
    const next = ensureDay(skipped, mem.ranges, "balanced-review", DAY + 1, at(DAY + 1));
    expect(pagesOf(tasksOf(next, "old", DAY + 1))[0]).toBe(t.pages[0]);
  });

  it("add: counts only when rated, never moves the page's schedule, survives a re-plan, never twice", () => {
    const mem = withJuz("good", 29, 30);
    let plan = ensureDay(start("balanced-review", { dailyMinutes: 10 }), mem.ranges, "balanced-review", DAY, NOW);
    plan = addToToday(plan, mem.ranges, DAY, 600, NOW);
    const added = dayOf(plan).tasks.filter((t) => t.extra === "added");
    expect(pagesOf(added)).toEqual([600]);
    expect(added[0].reason).toBe("added-by-user");
    expect(addToToday(plan, mem.ranges, DAY, 600, NOW)).toBe(plan);
    expect(addToToday(plan, mem.ranges, DAY, 2, NOW)).toBe(plan); // not registered
    // A page already revised today is not added again.
    const [old] = dayOf(plan).tasks.filter((t) => t.track === "old" && !t.extra);
    const doneOld = completeTask(plan, mem, "balanced-review", DAY, old.id, "ok", NOW).plan;
    expect(addToToday(doneOld, mem.ranges, DAY, old.pages[0], NOW)).toBe(doneOld);
    expect(plan.coverage!.spans).toEqual([]);
    plan = replanToday(plan, mem.ranges, "balanced-review", DAY, NOW);
    expect(dayOf(plan).tasks.filter((t) => t.extra === "added")).toHaveLength(1);
    const before = unit(plan, 600);
    plan = completeTask(plan, mem, "balanced-review", DAY, added[0].id, "hesitated", NOW).plan;
    const after = unit(plan, 600);
    expect([after.due, after.interval]).toEqual([before.due, before.interval]);
    expect(after.history.at(-1)).toEqual({ day: DAY, outcome: "hesitated", track: "old" });
    expect(plan.coverage!.spans.some((s) => s.surah === 98 || s.surah === 99 || s.surah === 100 || s.surah === 101)).toBe(true);
  });
});

describe("decision F: the gentle return after 14 days, offered only", () => {
  it("offered at 14 days away, not at 13; accepting pauses new memorization, declining changes nothing", () => {
    const mem = withJuz("good", 30);
    const base = start("balanced-review", { newDaysPerWeek: 5, order: { kind: "backward" } });
    const p13 = ensureDay({ ...base, lastActiveDay: DAY - 13 }, mem.ranges, "balanced-review", DAY, NOW);
    expect(dayOf(p13).notes).not.toContain("long-away");
    const p14 = ensureDay({ ...base, lastActiveDay: DAY - 14 }, mem.ranges, "balanced-review", DAY, NOW);
    expect(dayOf(p14).notes).toContain("long-away");
    expect(dayOf(p14).notes).toContain("welcome-back");
    expect(p14.newPaused).toBe(false); // not imposed
    const yes = answerReturnOffer(p14, true, DAY, NOW);
    expect(yes.newPaused).toBe(true);
    expect(yes.returnOfferDay).toBe(DAY);
    const no = answerReturnOffer(p14, false, DAY, NOW);
    expect(no.newPaused).toBe(false);
    expect(no.returnOfferDay).toBe(DAY);
    expect(no.adjustments.at(-1)).toMatchObject({ kind: "return-offer", to: "declined" });
  });
});

describe("data integrity", () => {
  it("a plan stored before Phase 4A loads unchanged and plans; its done tasks are kept", () => {
    const mem = withJuz("good", 30);
    const old = ensureDay(start("balanced-review"), mem.ranges, "balanced-review", DAY, NOW);
    const t = tasksOf(old, "old")[0];
    const done = { ...old, days: { [String(DAY)]: { ...dayOf(old), tasks: [{ ...t, reason: "old-cycle" as const, status: "done" as const, outcome: "ok" as const, doneAt: NOW }] } } };
    const { coverage: _c, revision: _r, ...legacy } = done;
    localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(legacy));
    const loaded = loadHifzPlan();
    expect(loaded.coverage).toBeUndefined();
    expect(loaded.returnOfferDay).toBeUndefined();
    expect(loaded.units).toEqual(legacy.units);
    const next = replanToday(loaded, mem.ranges, "balanced-review", DAY, NOW);
    expect(dayOf(next).tasks[0]).toEqual(legacy.days[String(DAY)].tasks[0]);
    expect(next.coverage?.round).toBe(1);
  });

  it("the day's plan depends only on the saved state and the day (needed for 4B's prepared notices)", () => {
    const mem = withJuz("needs-review", 29, 30);
    const plan = syncUnits(start("balanced-review"), mem.ranges, DAY, "balanced-review");
    const a = generateDay(plan, mem.ranges, "balanced-review", DAY + 3, NOW);
    const b = generateDay(plan, mem.ranges, "balanced-review", DAY + 3, NOW + 99_999);
    expect(strip(a.tasks)).toEqual(strip(b.tasks));
    expect(a.notes).toEqual(b.notes);
  });
});
