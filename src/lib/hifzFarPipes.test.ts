// @vitest-environment jsdom
// Five Fortresses' far review in the author's weekly "pipes" (2026-12-06, user decision 9): «الحصن الثالث:
// مراجعة البعيد (طريقة الأنابيب)», p. 4 — far pages reviewed once a week, Saturday's pipe filled to 40 pages
// before Sunday's starts. DITHAR's adaptations (memorization direction, more than 7 pipes, the even spread,
// a longer accepted cycle, short time) are labelled as the app's. Balanced and Adaptive are untouched.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, juzSegments } from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { emptyPlan } from "./hifzPlanModel";
import type { HifzPlanState, PlanSettings } from "./hifzPlanModel";
import { FF_PIPE_PAGES, completeTask, ensureDay, farPipes, pipeOrder, setRevision, startPlan, weekdayFromSaturday } from "./hifzPlanEngine";
import type { HifzMethodId } from "../data/hifzMethods";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const SAT = 20_001; // 2024-10-05, a Saturday
const NOW = SAT * 86_400_000;
const at = (d: number) => NOW + (d - SAT) * 86_400_000;
const withJuz = (...js: number[]) => js.reduce((m, j) => addMemorized(m, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }).state, EMPTY);
const settings = (over: Partial<PlanSettings> = {}): PlanSettings => ({ dailyMinutes: 120, newDaysPerWeek: 0, targetMonths: null, order: { kind: "backward" }, ...over });
const start = (over: Partial<PlanSettings> = {}, method: HifzMethodId = "five-fortresses") => startPlan(emptyPlan(NOW), settings(over), method, {}, null, NOW);
const tasks = (p: HifzPlanState, d: number, track = "far") => p.days[String(d)].tasks.filter((t) => t.track === track);
const pagesOn = (p: HifzPlanState, d: number) => tasks(p, d).flatMap((t) => t.pages);
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);

/** Generates the day and reports every pending far and near task as `ok`. */
function doRevision(plan: HifzPlanState, mem: HifzMemorizedState, d: number) {
  plan = ensureDay(plan, mem.ranges, "five-fortresses", d, at(d));
  for (const t of plan.days[String(d)].tasks.filter((x) => x.status === "pending" && (x.track === "far" || x.track === "near"))) plan = completeTask(plan, mem, "five-fortresses", d, t.id, "ok", at(d)).plan;
  return plan;
}

beforeEach(() => localStorage.clear());

describe("the pipes themselves (pure)", () => {
  it("weeks start on Saturday", () => {
    expect(weekdayFromSaturday(2)).toBe(0); // 1970-01-03
    expect(weekdayFromSaturday(SAT)).toBe(0);
    expect(weekdayFromSaturday(SAT + 6)).toBe(6); // Friday
    expect(weekdayFromSaturday(SAT + 7)).toBe(0);
  });

  it("the author's: Saturday fills to 40 pages before Sunday starts; a short week leaves later days empty", () => {
    const five = farPipes(range(1, 5), SAT, { evenSpread: false, cycleDays: null });
    expect(five.kind).toBe("author");
    expect(five.pipes.map((x) => x.length)).toEqual([5, 0, 0, 0, 0, 0, 0]);
    const fifty = farPipes(range(1, 50), SAT + 1, { evenSpread: false, cycleDays: 7 });
    expect(fifty.pipes.map((x) => x.length)).toEqual([40, 10, 0, 0, 0, 0, 0]);
    expect(fifty.index).toBe(1);
    expect(fifty.cycle).toBe(7);
    // Every page in exactly one pipe.
    expect(fifty.pipes.flat()).toEqual(range(1, 50));
  });

  it("DITHAR's: more than 7 full pipes keep 40 pages a day, taking turns (D8)", () => {
    const p = farPipes(range(1, 300), SAT, { evenSpread: false, cycleDays: null });
    expect(p.kind).toBe("long");
    expect(p.cycle).toBe(8);
    expect(p.pipes.every((x) => x.length <= FF_PIPE_PAGES)).toBe(true);
    expect(p.pipes.flat()).toEqual(range(1, 300));
    const indexes = range(SAT, 8).map((d) => farPipes(range(1, 300), d, { evenSpread: false, cycleDays: null }).index);
    expect(new Set(indexes).size).toBe(8);
  });

  it("DITHAR's: the even spread (D10) and a longer accepted cycle", () => {
    const even = farPipes(range(1, 50), SAT, { evenSpread: true, cycleDays: null });
    expect(even.kind).toBe("even");
    expect(even.pipes.map((x) => x.length)).toEqual([8, 7, 7, 7, 7, 7, 7]);
    const long = farPipes(range(1, 50), SAT, { evenSpread: false, cycleDays: 14 });
    expect(long.kind).toBe("user-cycle");
    expect(long.cycle).toBe(14);
    expect(long.pipes.flat()).toEqual(range(1, 50));
  });

  it("pipes fill in the memorization direction (D7)", () => {
    expect(pipeOrder([3, 1, 2], { kind: "backward" })).toEqual([3, 2, 1]);
    expect(pipeOrder([3, 1, 2], { kind: "forward", surah: 2, ayah: 1 })).toEqual([1, 2, 3]);
    expect(pipeOrder([3, 1, 2], null)).toEqual([1, 2, 3]);
  });
});

describe("in the day plan", () => {
  // Juz' 26–30: about 100 pages; 20 near, the rest far — Saturday's pipe 40, Sunday's 40, Monday's the rest.
  const mem = withJuz(26, 27, 28, 29, 30);

  it("over a week, each far page comes once, on its own weekday; the highest pages fill Saturday (backward)", () => {
    let plan = start();
    const seen = new Map<number, number>();
    for (let d = SAT; d < SAT + 7; d++) {
      plan = doRevision(plan, mem, d);
      for (const p of pagesOn(plan, d)) {
        expect(seen.has(p)).toBe(false);
        seen.set(p, weekdayFromSaturday(d));
      }
      for (const t of tasks(plan, d)) {
        expect(t.reason).toBe("far-pipe");
        expect(t.reasonArgs).toEqual([weekdayFromSaturday(d)]);
        expect(t.ditharAdjusted).toBeUndefined(); // the author's own structure
      }
    }
    const near = new Set(tasks(plan, SAT, "near").flatMap((t) => t.pages));
    const far = [...new Set(Object.values(plan.units).map((u) => u.page))].filter((p) => !near.has(p));
    expect(far.every((p) => seen.has(p))).toBe(true);
    expect(pagesOn(plan, SAT)).toHaveLength(FF_PIPE_PAGES);
    expect(Math.min(...pagesOn(plan, SAT))).toBeGreaterThan(Math.max(...pagesOn(plan, SAT + 1)));
    // Days whose pipe is empty say so; the author's week is uneven by design.
    expect(pagesOn(plan, SAT + 3)).toEqual([]);
    expect(plan.days[String(SAT + 3)].notes).toContain("ff-far-none-today");
    // Next Saturday, the same pipe again.
    plan = doRevision(plan, mem, SAT + 7);
    expect(new Set(pagesOn(plan, SAT + 7))).toEqual(new Set(pagesOn(plan, SAT)));
  });

  it("a missed day piles nothing up: Sunday brings Sunday's pipe only", () => {
    let plan = start();
    plan = ensureDay(plan, mem.ranges, "five-fortresses", SAT, at(SAT)); // Saturday opened, nothing done
    plan = ensureDay(plan, mem.ranges, "five-fortresses", SAT + 1, at(SAT + 1));
    const sunday = pagesOn(plan, SAT + 1);
    expect(sunday.length).toBeLessThanOrEqual(FF_PIPE_PAGES);
    expect(sunday.some((p) => pagesOn(plan, SAT).includes(p))).toBe(false);
  });

  it("short time: part of the pipe today, the rest first when the pipe returns (DITHAR's ordering)", () => {
    let plan = start({ dailyMinutes: 45 });
    plan = doRevision(plan, mem, SAT);
    const first = pagesOn(plan, SAT);
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThan(FF_PIPE_PAGES);
    expect(plan.days[String(SAT)].notes).toContain("ff-far-trimmed");
    for (let d = SAT + 1; d < SAT + 7; d++) plan = doRevision(plan, mem, d);
    plan = doRevision(plan, mem, SAT + 7);
    const second = pagesOn(plan, SAT + 7);
    expect(second.some((p) => first.includes(p))).toBe(false);
  });

  it("the even spread is DITHAR's option, labelled, and each far page still comes once a week", () => {
    let plan = setRevision(start(), { ffEvenSpread: true }, SAT, NOW);
    const seen: number[] = [];
    for (let d = SAT; d < SAT + 7; d++) {
      plan = doRevision(plan, mem, d);
      seen.push(...pagesOn(plan, d));
      for (const t of tasks(plan, d)) {
        expect(t.reason).toBe("far-even");
        expect(t.ditharAdjusted).toBe(true);
      }
    }
    expect(new Set(seen).size).toBe(seen.length);
    const perDay = range(SAT, 7).map((d) => pagesOn(plan, d).length);
    expect(Math.max(...perDay) - Math.min(...perDay)).toBeLessThanOrEqual(1);
  });

  it("over 280 far pages: 40 a day in turn, labelled as DITHAR's (D8)", () => {
    const big = withJuz(...range(15, 16)); // juz' 15–30: over 300 pages
    let plan = start({ dailyMinutes: 240 });
    plan = ensureDay(plan, big.ranges, "five-fortresses", SAT, at(SAT));
    const cycle = tasks(plan, SAT)[0].reasonArgs![0];
    expect(cycle).toBeGreaterThan(7);
    const seen: number[] = [];
    for (let d = SAT; d < SAT + cycle; d++) {
      plan = doRevision(plan, big, d);
      const t = tasks(plan, d);
      expect(t.every((x) => x.reason === "far-long" && x.ditharAdjusted === true)).toBe(true);
      expect(pagesOn(plan, d).length).toBeLessThanOrEqual(FF_PIPE_PAGES);
      seen.push(...pagesOn(plan, d));
    }
    // One turn: every far page once, 40 a day except the last pipe's remainder.
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBeGreaterThan(7 * FF_PIPE_PAGES);
  });

  it("Balanced and Adaptive have no pipes: their days are unchanged by this", () => {
    for (const method of ["balanced-review", "dithar-adaptive"] as const) {
      const plan = ensureDay(start({}, method), mem.ranges, method, SAT, at(SAT));
      const reasons = plan.days[String(SAT)].tasks.map((t) => t.reason);
      expect(reasons.some((r) => r === "far-pipe" || r === "far-even" || r === "far-long")).toBe(false);
      expect(tasks(plan, SAT)).toEqual([]);
    }
  });
});
