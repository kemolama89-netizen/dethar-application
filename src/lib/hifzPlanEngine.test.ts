// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 4: the planning engine, across the scenarios the phase asks for.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, juzSegments, loadHifzMemorized, surahSegment } from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { HIFZ_PLAN_KEY, emptyPlan, loadHifzPlan, saveHifzPlan, segmentsWeight } from "./hifzPlanModel";
import type { HifzPlanState, Outcome, PlanSettings, Task } from "./hifzPlanModel";
import {
  capacityFromAssessment,
  completeTask,
  ensureDay,
  initialAmount,
  memorizedByPage,
  nextNewSegments,
  orderFromAnswers,
  planNumbers,
  postponeTask,
  replanToday,
  setPaused,
  startPlan,
} from "./hifzPlanEngine";
import type { HifzMethodId } from "../data/hifzMethods";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const DAY = 20_000;
const NOW = DAY * 86_400_000;
const settings = (over: Partial<PlanSettings> = {}): PlanSettings => ({ dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" }, ...over });
const withJuz = (...js: number[]) => js.reduce((m, j) => addMemorized(m, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }).state, EMPTY);
const start = (method: HifzMethodId, _mem: HifzMemorizedState, over: Partial<PlanSettings> = {}, plan = emptyPlan(NOW)) => startPlan(plan, settings(over), method, {}, null, NOW);
const today = (p: HifzPlanState, d = DAY) => p.days[String(d)];
const of = (p: HifzPlanState, track: string, d = DAY) => today(p, d).tasks.filter((t) => t.track === track);

/** Does every pending task of the day, reporting `outcome` (or nothing for reading/listening/preparation). */
function doDay(plan: HifzPlanState, mem: HifzMemorizedState, method: HifzMethodId, d: number, outcome: Outcome | ((t: Task) => Outcome)) {
  plan = ensureDay(plan, mem.ranges, method, d, NOW + (d - DAY) * 86_400_000);
  for (const t of today(plan, d).tasks.filter((x) => x.status === "pending")) {
    const needs = ["new", "recent", "old", "near", "far", "weak"].includes(t.track);
    const r = completeTask(plan, mem, method, d, t.id, needs ? (typeof outcome === "function" ? outcome(t) : outcome) : null, NOW + (d - DAY) * 86_400_000);
    plan = r.plan;
    mem = r.memorized;
  }
  return { plan, mem };
}

beforeEach(() => localStorage.clear());

describe("1. starting from zero", () => {
  it("plans only new memorization, from an-Nas backward, at a conservative amount", () => {
    const plan = ensureDay(start("balanced-review", EMPTY), [], "balanced-review", DAY, NOW);
    expect(today(plan).notes).toContain("nothing-memorized");
    const news = of(plan, "new");
    expect(news).toHaveLength(1);
    expect(news[0].segments[0].surah).toBe(114);
    expect(of(plan, "recent").length + of(plan, "old").length).toBe(0);
    expect(plan.newAmount).toBeLessThanOrEqual(0.25);
    expect(orderFromAnswers({ situation: "new", startFrom: "amma" }, [])).toEqual({ kind: "backward" });
    expect(orderFromAnswers({ situation: "new", startFrom: "beginning" }, [])).toEqual({ kind: "forward", surah: 1, ayah: 1 });
    expect(orderFromAnswers({ situation: "new", startFrom: "undecided" }, [])).toBeNull();
  });

  it("a passage memorized joins the map as «جديد» and is revised the next day — never before it is reported", () => {
    let plan = ensureDay(start("balanced-review", EMPTY), [], "balanced-review", DAY, NOW);
    const t = of(plan, "new")[0];
    // not reported yet: nothing in the map
    expect(loadHifzMemorized().ranges).toEqual([]);
    const r = completeTask(plan, EMPTY, "balanced-review", DAY, t.id, "ok", NOW);
    plan = r.plan;
    expect(r.memorized.ranges.map((x) => [x.surah, x.status])).toContainEqual([114, "new"]);
    const p2 = ensureDay(plan, r.memorized.ranges, "balanced-review", DAY + 1, NOW);
    expect(of(p2, "recent", DAY + 1).flatMap((x) => x.pages)).toEqual(t.pages);
  });
});

describe("2. scattered passages", () => {
  it("revises only registered verses, page by page", () => {
    let mem = addMemorized(EMPTY, [{ surah: 18, from: 1, to: 10 }], { status: "good", addedAs: { kind: "ayahs" } }).state;
    mem = addMemorized(mem, surahSegment(67), { status: "needs-review", addedAs: { kind: "surah" } }).state;
    const plan = ensureDay(start("balanced-review", mem, { order: { kind: "forward", surah: 1, ayah: 1 } }), mem.ranges, "balanced-review", DAY, NOW);
    const revised = today(plan).tasks.filter((t) => t.track === "old" || t.track === "recent" || t.track === "weak");
    for (const t of revised) for (const s of t.segments) expect(mem.ranges.some((r) => r.surah === s.surah && r.from <= s.from && s.to <= r.to)).toBe(true);
    // «يحتاج مراجعة» comes first, with its reason (since Phase 4A: the weak-passage queue, decision E)
    expect(revised[0].segments[0].surah).toBe(67);
    expect(revised[0].track).toBe("weak");
    expect(revised[0].reason).toBe("weak-status");
  });
});

describe("3. several complete juz' and the 30-day aim", () => {
  it("30 minutes a day holds three juz' in a 30-day cycle; spread over the cycle, not all on day one", () => {
    const mem = withJuz(28, 29, 30);
    let plan = start("balanced-review", mem, { dailyMinutes: 30 });
    const n = planNumbers(plan, mem.ranges, "balanced-review");
    expect(n.cycleTarget).toBe(30);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    const nn = planNumbers(plan, mem.ranges, "balanced-review");
    expect(nn.cycleFeasible).toBe(true);
    const oldPages = of(plan, "old").flatMap((t) => t.pages).length;
    // Decision A (Phase 4A): at least the cycle's share (60 ÷ 30), at most the shortest round's (60 ÷ 3),
    // within the time left — never the whole of it on day one.
    expect(oldPages).toBeGreaterThanOrEqual(Math.ceil(60 / 30));
    expect(oldPages).toBeLessThanOrEqual(Math.ceil(60 / 3));
  });
});

describe("4. the whole Qur'an memorized", () => {
  it("no new memorization; a 30-day cycle needs more time than 20 minutes — a longer cycle is proposed", () => {
    const all = Array.from({ length: 30 }, (_, i) => i + 1);
    const mem = withJuz(...all);
    let plan = start("balanced-review", mem, { dailyMinutes: 20, newDaysPerWeek: 0, order: null });
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    expect(of(plan, "new")).toHaveLength(0);
    expect(today(plan).notes).toContain("all-memorized");
    const n = planNumbers(plan, mem.ranges, "balanced-review");
    expect(n.cycleFeasible).toBe(false);
    expect(n.cycleProposal).toBeGreaterThan(30);
    const n60 = planNumbers({ ...plan, settings: settings({ dailyMinutes: 60, newDaysPerWeek: 0, order: null }) }, mem.ranges, "balanced-review");
    expect(n60.cycleFeasible).toBe(true);
    // a day's revision never exceeds the time given
    expect(today(plan).tasks.reduce((m, t) => m + t.minutes, 0)).toBeLessThanOrEqual(20);
  });
});

describe("5–6. daily time and target timeframes", () => {
  it("more time → a larger starting amount; the estimate is a range and a target is judged against it", () => {
    const a10 = initialAmount(settings({ dailyMinutes: 10 }), 60, "balanced-review", {});
    const a60 = initialAmount(settings({ dailyMinutes: 60 }), 60, "balanced-review", {});
    expect(a60).toBeGreaterThan(a10);
    const mem = withJuz(30);
    const p = start("dithar-adaptive", mem, { targetMonths: 12 });
    const n = planNumbers(p, mem.ranges, "dithar-adaptive");
    expect(n.completion!.high).toBeGreaterThan(n.completion!.low);
    expect(n.target!.verdict).toBe("unrealistic");
    expect(n.target!.suggestMonths).toBeGreaterThanOrEqual(Math.ceil(n.completion!.high));
    const far = planNumbers({ ...p, settings: settings({ targetMonths: 600 }) }, mem.ranges, "dithar-adaptive");
    expect(far.target!.verdict).toBe("comfortable");
  });
});

describe("7. skipping the assessment / taking it", () => {
  it("skipping keeps the conservative default; the assessment gives a starting estimate only", () => {
    const skipped = start("balanced-review", EMPTY);
    expect(skipped.capacity).toMatchObject({ source: "default", minutesPerPage: 60 });
    const cap = capacityFromAssessment([
      { surah: 100, from: 1, to: 5, minutes: 3, outcome: "easy" },
      { surah: 67, from: 1, to: 5, minutes: 10, outcome: "hesitated" },
      { surah: 2, from: 255, to: 255, minutes: 6, outcome: "looked" },
    ]);
    expect(cap).toBeGreaterThanOrEqual(20);
    expect(cap).toBeLessThanOrEqual(180);
    const taken = startPlan(emptyPlan(NOW), settings(), "balanced-review", {}, cap, NOW);
    expect(taken.capacity.source).toBe("assessment");
  });
});

describe("8. struggling with new memorization", () => {
  it("one hard session changes nothing; two hard in three lowers the amount, with the reason kept", () => {
    let plan = start("balanced-review", EMPTY, { dailyMinutes: 60, newDaysPerWeek: 7 });
    let mem = EMPTY;
    const before = plan.newAmount;
    let r = doDay(plan, mem, "balanced-review", DAY, (t) => (t.track === "new" ? "looked" : "ok"));
    expect(r.plan.newAmount).toBe(before);
    r = doDay(r.plan, r.mem, "balanced-review", DAY + 1, (t) => (t.track === "new" ? "ok" : "ok"));
    expect(r.plan.newAmount).toBe(before);
    r = doDay(r.plan, r.mem, "balanced-review", DAY + 2, (t) => (t.track === "new" ? "failed" : "ok"));
    expect(r.plan.newAmount).toBeLessThan(before);
    expect(r.plan.adjustments.at(-1)).toMatchObject({ kind: "amount", by: "dithar", reason: "struggle" });
    // «لم أتمكن من حفظه بعد»: not added to the map, and offered again
    plan = r.plan;
    mem = r.mem;
    const failedSeg = plan.newSessions.at(-1)!.segments[0];
    expect(mem.ranges.some((x) => x.surah === failedSeg.surah && x.from <= failedSeg.from && failedSeg.from <= x.to)).toBe(false);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY + 3, NOW);
    expect(of(plan, "new", DAY + 3)[0].segments[0]).toMatchObject({ surah: failedSeg.surah, from: failedSeg.from });
    expect(of(plan, "new", DAY + 3)[0].reason).toBe("new-retry");
  });

  it("Adaptive holds new memorization back while recent pages are unstable, and grows after a steady run", () => {
    let r = { plan: start("dithar-adaptive", EMPTY, { dailyMinutes: 60, newDaysPerWeek: 7 }), mem: EMPTY };
    const a0 = r.plan.newAmount;
    for (let d = 0; d < 4; d++) r = doDay(r.plan, r.mem, "dithar-adaptive", DAY + d, "easy");
    expect(r.plan.newAmount).toBeGreaterThan(a0);
    expect(r.plan.adjustments.at(-1)).toMatchObject({ by: "dithar", reason: "steady" });
    // Balanced only offers it
    let b = { plan: start("balanced-review", EMPTY, { dailyMinutes: 60, newDaysPerWeek: 7 }), mem: EMPTY };
    const b0 = b.plan.newAmount;
    for (let d = 0; d < 4; d++) b = doDay(b.plan, b.mem, "balanced-review", DAY + d, "easy");
    expect(b.plan.newAmount).toBe(b0);
    expect(b.plan.increaseOffered).toBe(true);
    // instability: three difficult recent revisions this week
    let u = { plan: start("dithar-adaptive", withJuz(30), { dailyMinutes: 60, newDaysPerWeek: 7 }), mem: withJuz(30) };
    u.plan = { ...u.plan, units: {} };
    const memNew = addMemorized(EMPTY, juzSegments(30), { status: "new", addedAs: { kind: "juz", juz: 30 } }).state;
    u = doDay(start("dithar-adaptive", memNew, { dailyMinutes: 60, newDaysPerWeek: 7 }), memNew, "dithar-adaptive", DAY, (t) => (t.track === "recent" ? "looked" : "ok"));
    const next = ensureDay(u.plan, u.mem.ranges, "dithar-adaptive", DAY + 1, NOW);
    expect(today(next, DAY + 1).notes).toContain("recent-unstable");
    expect(of(next, "new", DAY + 1)).toHaveLength(0);
  });
});

describe("9. missing several days", () => {
  it("nothing missed counts as revised; the return day is gentle and bounded by the daily time", () => {
    const mem = withJuz(26, 27, 28, 29, 30);
    let r = doDay(start("balanced-review", mem, { dailyMinutes: 30 }), mem, "balanced-review", DAY, "ok");
    const reviewedBefore = Object.values(r.plan.units).reduce((n, u) => n + u.history.length, 0);
    // days 1–9 missed
    const back = ensureDay(r.plan, r.mem.ranges, "balanced-review", DAY + 10, NOW);
    expect(Object.values(back.units).reduce((n, u) => n + u.history.length, 0)).toBe(reviewedBefore);
    expect(today(back, DAY + 10).notes).toContain("welcome-back");
    expect(today(back, DAY + 10).tasks.reduce((m, t) => m + t.minutes, 0)).toBeLessThanOrEqual(30);
    const newToday = of(back, "new", DAY + 10)[0];
    if (newToday) expect(newToday.reason).toBe("new-gentle-return");
    r = { plan: back, mem: r.mem };
  });

  it("postponing moves a page to tomorrow and is recorded as a reschedule, not a revision", () => {
    const mem = withJuz(30);
    let plan = ensureDay(start("balanced-review", mem), mem.ranges, "balanced-review", DAY, NOW);
    const t = of(plan, "old")[0];
    plan = postponeTask(plan, DAY, t.id);
    for (const p of t.pages) {
      expect(plan.units[`p${p}`].due).toBe(DAY + 1);
      expect(plan.units[`p${p}`].history).toHaveLength(0);
    }
    expect(plan.reschedules.at(-1)).toMatchObject({ reason: "postponed" });
  });
});

describe("10. pause and resume", () => {
  it("paused: revision only; resumed: new memorization returns; both are recorded", () => {
    const mem = withJuz(30);
    let plan = setPaused(start("balanced-review", mem), true, DAY, NOW);
    plan = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW);
    expect(of(plan, "new")).toHaveLength(0);
    expect(today(plan).notes).toContain("new-paused");
    plan = replanToday(setPaused(plan, false, DAY, NOW), mem.ranges, "balanced-review", DAY, NOW);
    expect(of(plan, "new")).toHaveLength(1);
    expect(plan.adjustments.map((a) => a.kind)).toEqual(["pause", "resume"]);
  });

  it("new memorization is not required every day: it follows the days per week", () => {
    let r = { plan: start("balanced-review", EMPTY, { newDaysPerWeek: 2 }), mem: EMPTY };
    let sessions = 0;
    for (let d = 0; d < 7; d++) {
      r = doDay(r.plan, r.mem, "balanced-review", DAY + d, "ok");
      sessions = r.plan.newSessions.length;
    }
    expect(sessions).toBe(2);
  });
});

describe("11. the three methods stay different", () => {
  it("Five Fortresses: its five works, the near window and the author's weekly far review", () => {
    const mem = withJuz(28, 29, 30);
    const plan = ensureDay(start("five-fortresses", mem, { dailyMinutes: 90 }), mem.ranges, "five-fortresses", DAY, NOW);
    const tracks = new Set(today(plan).tasks.map((t) => t.track));
    for (const t of ["new", "near", "reading", "listening", "prep-nightly", "prep-weekly"]) expect(tracks.has(t as never)).toBe(true);
    expect(of(plan, "near").flatMap((t) => t.pages).length).toBeLessThanOrEqual(20);
    expect(planNumbers(plan, mem.ranges, "five-fortresses").cycleTarget).toBe(7);
    expect(of(plan, "recent")).toHaveLength(0);
    // Over one week, every page outside the near window gets its far review (the author's «مرة واحدة أسبوعيا»).
    let r = { plan: start("five-fortresses", mem, { dailyMinutes: 90, newDaysPerWeek: 0 }), mem };
    const farSeen = new Set<number>();
    for (let d = 0; d < 7; d++) {
      r = doDay(r.plan, r.mem, "five-fortresses", DAY + d, "ok");
      for (const t of of(r.plan, "far", DAY + d)) t.pages.forEach((p) => farSeen.add(p));
    }
    const nearPages = new Set(of(r.plan, "near", DAY + 6).flatMap((t) => t.pages));
    const outside = [...memorizedByPage(mem.ranges).keys()].filter((p) => !nearPages.has(p));
    expect(outside.every((p) => farSeen.has(p))).toBe(true);
  });

  it("Balanced uses a fixed cycle; Adaptive stretches a page's interval with success", () => {
    const mem = withJuz(30);
    const b = doDay(start("balanced-review", mem), mem, "balanced-review", DAY, "easy");
    const a = doDay(start("dithar-adaptive", mem), mem, "dithar-adaptive", DAY, "easy");
    const bu = Object.values(b.plan.units).find((u) => u.lastReviewed === DAY && u.phase === "stable")!;
    const au = Object.values(a.plan.units).find((u) => u.lastReviewed === DAY && u.phase === "stable")!;
    expect(bu.interval).toBe(30);
    expect(au.interval).toBeGreaterThan(30);
  });

  it("changing the method keeps every record and the earlier day plan", () => {
    const mem = withJuz(30);
    let r = doDay(start("balanced-review", mem), mem, "balanced-review", DAY, "ok");
    const histories = JSON.stringify(Object.values(r.plan.units).map((u) => u.history));
    const plan = ensureDay(r.plan, r.mem.ranges, "five-fortresses", DAY, NOW);
    expect(plan.supersededDays).toHaveLength(1);
    expect(JSON.stringify(Object.values(plan.units).map((u) => u.history))).toBe(histories);
    expect(today(plan).method).toBe("five-fortresses");
    expect(today(plan).tasks.filter((t) => t.status === "done").length).toBeGreaterThan(0);
    r = { plan, mem: r.mem };
  });
});

describe("the recent ladder", () => {
  it("one success never makes a page stable; hesitation brings it closer; repeated difficulty raises priority", () => {
    let r = { plan: start("balanced-review", EMPTY, { dailyMinutes: 60, newDaysPerWeek: 1 }), mem: EMPTY };
    r = doDay(r.plan, r.mem, "balanced-review", DAY, "ok");
    const page = r.plan.newSessions[0] && Object.values(r.plan.units)[0].page;
    const u = () => r.plan.units[`p${page}`];
    expect(u().phase).toBe("recent");
    expect(u().due).toBe(DAY + 1);
    r = doDay(r.plan, r.mem, "balanced-review", DAY + 1, "easy");
    expect(u().phase).toBe("recent");
    expect(u().due).toBe(DAY + 1 + 3);
    r = doDay(r.plan, r.mem, "balanced-review", DAY + 4, (t) => (t.track === "recent" ? "hesitated" : "ok"));
    expect(u().due).toBe(DAY + 4 + 1);
    r = doDay(r.plan, r.mem, "balanced-review", DAY + 5, (t) => (t.track === "recent" ? "failed" : "ok"));
    expect(u()).toMatchObject({ stage: 0, due: DAY + 6 });
    expect(u().difficulty).toBeGreaterThanOrEqual(2);
  });
});

describe("12–13. persistence and the Phase 3 records", () => {
  it("restores after a restart; the map only gains what the user reported memorizing", () => {
    const mem = withJuz(30);
    const before = JSON.stringify(mem.ranges);
    const r = doDay(start("balanced-review", mem), mem, "balanced-review", DAY, "ok");
    saveHifzPlan(r.plan);
    const restored = loadHifzPlan();
    expect(restored.days[String(DAY)].tasks.map((t) => t.status)).toEqual(r.plan.days[String(DAY)].tasks.map((t) => t.status));
    expect(restored.units).toEqual(r.plan.units);
    expect(localStorage.getItem(HIFZ_PLAN_KEY)).not.toContain("بِسْمِ");
    // juz' 30 records are untouched (same ids, statuses, verses); only new verses were added
    const after = loadHifzMemorized().ranges;
    for (const old of JSON.parse(before)) expect(after).toContainEqual(old);
    expect(segmentsWeight(after) - segmentsWeight(mem.ranges)).toBeGreaterThan(0);
    expect(memorizedByPage(after).size).toBeGreaterThan(memorizedByPage(mem.ranges).size);
  });

  it("never schedules revision for pages that are not registered", () => {
    const mem = addMemorized(EMPTY, [{ surah: 2, from: 1, to: 5 }], { status: "good", addedAs: { kind: "ayahs" } }).state;
    const plan = ensureDay(start("dithar-adaptive", mem), mem.ranges, "dithar-adaptive", DAY, NOW);
    const pages = today(plan).tasks.filter((t) => t.track !== "new").flatMap((t) => t.pages);
    expect(pages.every((p) => memorizedByPage(mem.ranges).has(p))).toBe(true);
    expect(nextNewSegments(mem.ranges, { kind: "forward", surah: 2, ayah: 1 }, 0.25)[0].from).toBe(6);
  });
});
