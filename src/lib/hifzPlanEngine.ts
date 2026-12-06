// «الحفظ والمراجعة», Phase 4 (2026-12-04): the planning engine. Pure functions over the plan state
// (lib/hifzPlanModel.ts) and the Phase 3 map (lib/hifzMemorized.ts, the source of truth).
//
// Each method keeps its own logic:
// · five-fortresses: the author's structure: continuous reading and listening, preparation (weekly,
//   nightly, just before), near review (the 20 pages next to the new memorization, daily), far review
//   (everything beyond, weekly), and new memorization. Where the user's time cannot hold the author's
//   amounts, DITHAR reduces them and marks each such task `ditharAdjusted`.
// · balanced-review: a fixed review cycle over all stable pages (30 days if time allows), a 1-3-7-14-30
//   ladder for recent pages, and optional new memorization.
// · dithar-adaptive: per-page intervals that stretch after success and shrink after difficulty, a new
//   memorization amount that moves with trends, and new memorization held back while recent pages are
//   unstable.
//
// Rules shared by all three: only registered pages are ever revised; a task counts only when the user
// reports doing it; a missed or postponed task is never recorded as a success; one session never
// changes the workload (trends over several sessions do); one success never makes a page "stable".
//
// Phase 4A of the daily revision program (2026-12-05) adds, without merging the two schedules:
// · the coverage round (lib/hifzCoverage.ts): every revision from memory the user rates is recorded
//   per verse. Only Balanced takes its older-revision portion from the bookmark (decision A); Adaptive
//   and Five Fortresses keep their own scheduling and the bookmark only records and displays;
// · the weak-passage queue (decision E), a DITHAR addition in every method, at most `weakShareMax` of
//   the day. Its revisions are recorded but never move a page's own schedule;
// · skip for today, add a passage to today, and the gentle-return offer after 14 days (decision F).
import { addMemorized, uncovered } from "./hifzMemorized";
import type { HifzMemorizedState, HifzStatus, MemorizedRange, Segment } from "./hifzMemorized";
import { SURAH_META, TOTAL_PAGES } from "./quranMeta";
import type { HifzMethodId } from "../data/hifzMethods";
import {
  AMOUNT_STEPS,
  RECENT_LADDER,
  REVIEW_MINUTES,
  isDifficult,
  isSuccess,
  nearestStep,
  segmentsPages,
  segmentsWeight,
  stepBy,
  verseOnPage,
  verseWeight,
} from "./hifzPlanModel";
import type { Adjustment, DayNote, DayPlan, HifzPlanState, NewOrder, Outcome, PlanSettings, ReasonCode, Task, Track, UnitState } from "./hifzPlanModel";
import type { Answers } from "./hifzOnboarding";
import { coveragePortion, recordRevision, startCoverage, syncCoverage } from "./hifzCoverage";
import type { PortionItem } from "./hifzCoverage";
import { revisionSettings } from "./hifzRevisionSettings";
import type { CoverageSource, RevisionSettings } from "./hifzRevisionSettings";

// ——— The map, by page ——————————————————————————————————————————————————————————————————

/** Registered verses grouped by Mushaf page, with the page's most cautious status. */
export function memorizedByPage(ranges: readonly MemorizedRange[]): Map<number, { segments: Segment[]; status: HifzStatus }> {
  const out = new Map<number, { segments: Segment[]; status: HifzStatus }>();
  const rank: Record<HifzStatus, number> = { "needs-review": 0, new: 1, consolidating: 2, good: 3 };
  for (const r of ranges) {
    let start = r.from;
    let page = verseOnPage(r.surah, r.from);
    const flush = (end: number) => {
      const e = out.get(page) ?? { segments: [], status: r.status };
      e.segments.push({ surah: r.surah, from: start, to: end });
      if (rank[r.status] < rank[e.status]) e.status = r.status;
      out.set(page, e);
    };
    for (let a = r.from + 1; a <= r.to; a++) {
      const p = verseOnPage(r.surah, a);
      if (p !== page) {
        flush(a - 1);
        start = a;
        page = p;
      }
    }
    flush(r.to);
  }
  return out;
}

export const memorizedWeight = (ranges: readonly MemorizedRange[]) => segmentsWeight(ranges);
const key = (page: number) => `p${page}`;

// ——— New memorization: what comes next ————————————————————————————————————————————————

/** The next unregistered verses in the chosen order, about `amount` pages long (at least one verse). */
export function nextNewSegments(taken: readonly Segment[], order: NewOrder, amount: number, maxSurahs = 3): Segment[] {
  const surahs: number[] = order.kind === "backward" ? SURAH_META.map((s) => s.number).reverse() : SURAH_META.map((s) => s.number).filter((n) => n >= order.surah);
  const out: Segment[] = [];
  let weight = 0;
  for (const s of surahs) {
    const n = SURAH_META[s - 1].ayahCount;
    const from = order.kind === "forward" && s === order.surah ? order.ayah : 1;
    if (from > n) continue;
    for (const part of uncovered(taken, { surah: s, from, to: n })) {
      let to = part.from - 1;
      while (to < part.to && (weight < amount - 1e-9 || to < part.from)) {
        to += 1;
        weight += verseWeight(s, to);
      }
      out.push({ surah: s, from: part.from, to });
      if (weight >= amount - 1e-9) return out;
      // Within one surah only its first unregistered stretch; then on to the next surah.
      break;
    }
    if (out.length >= maxSurahs) return out;
  }
  return out;
}

/** Where new memorization goes, from the Phase 1 answers — or null when it must be asked. */
export function orderFromAnswers(answers: Answers, ranges: readonly MemorizedRange[]): NewOrder | null {
  if (answers.situation === "new") {
    if (answers.startFrom === "amma") return { kind: "backward" };
    if (answers.startFrom === "beginning") return { kind: "forward", surah: 1, ayah: 1 };
    return null;
  }
  if (answers.situation === "several" && answers.connected === "from-end") return { kind: "backward" };
  if (answers.situation === "several" && answers.connected === "from-start") {
    const first = nextNewSegments(ranges, { kind: "forward", surah: 1, ayah: 1 }, 0.01, 1)[0];
    return first ? { kind: "forward", surah: first.surah, ayah: first.from } : { kind: "forward", surah: 1, ayah: 1 };
  }
  return null;
}

/** Whether new memorization is part of the plan at all, from what was already said. */
export function newPossible(answers: Answers, ranges: readonly MemorizedRange[]): boolean {
  return memorizedWeight(ranges) < TOTAL_PAGES - 0.5 && answers.situation !== "whole";
}

// ——— Capacity and amounts ——————————————————————————————————————————————————————————————

const RECALL_FACTOR: Record<Outcome, number> = { easy: 1, ok: 1.15, hesitated: 1.35, looked: 1.7, failed: 2.2 };

/** Minutes per page from the optional assessment: the median, inflated where recall was hard. Only a start. */
export function capacityFromAssessment(passages: readonly { surah: number; from: number; to: number; minutes: number; outcome: Outcome }[]): number | null {
  const per = passages
    .map((p) => {
      const w = segmentsWeight([{ surah: p.surah, from: p.from, to: p.to }]);
      return w > 0 && p.minutes > 0 ? (p.minutes / w) * RECALL_FACTOR[p.outcome] : null;
    })
    .filter((x): x is number => x !== null)
    .sort((a, b) => a - b);
  if (!per.length) return null;
  const mid = per.length % 2 ? per[(per.length - 1) / 2] : (per[per.length / 2 - 1] + per[per.length / 2]) / 2;
  return Math.round(Math.min(180, Math.max(20, mid)));
}

/** The share of daily time new memorization may take, by method (the rest protects revision). */
export function newShare(method: HifzMethodId, recentUnstable = false): number {
  if (method === "balanced-review") return 1 / 3;
  if (method === "five-fortresses") return 0.3;
  return recentUnstable ? 0.2 : 0.4;
}

/**
 * The starting amount: the method's share of the day for new memorization — more (up to half the day)
 * when revision needs little time, never less than the method's share. `revisionNeed` is the average
 * daily revision in minutes.
 */
export function initialAmount(settings: PlanSettings, minutesPerPage: number, method: HifzMethodId, answers: Answers, revisionNeed = 0): number {
  const share = Math.max(newShare(method), Math.min(0.5, 1 - revisionNeed / Math.max(1, settings.dailyMinutes)));
  const budget = settings.dailyMinutes * share;
  let amount = nearestStep(Math.max(AMOUNT_STEPS[0], budget / minutesPerPage));
  if (method === "five-fortresses") amount = Math.min(amount, 1); // the author's example is one page
  if (answers.returnWish === "start-small" || answers.reading === "needs-help") amount = stepBy(amount, -1);
  return amount;
}

// ——— Units ——————————————————————————————————————————————————————————————————————————————

function seedUnit(page: number, status: HifzStatus, today: number, offset: number): UnitState {
  if (status === "new" || status === "consolidating") {
    const stage = status === "new" ? 1 : 2;
    return { page, phase: "recent", stage, interval: RECENT_LADDER[stage], due: today + (offset % 3), lastReviewed: null, difficulty: 0, streak: 0, enteredAt: today, history: [] };
  }
  const weak = status === "needs-review";
  return { page, phase: "stable", stage: RECENT_LADDER.length, interval: 30, due: today + (weak ? 0 : offset), lastReviewed: null, difficulty: weak ? 2 : 0, streak: 0, enteredAt: today, history: [] };
}

/** Adds a unit for every registered page that has none, spreading stable pages over the cycle. */
export function syncUnits(state: HifzPlanState, ranges: readonly MemorizedRange[], today: number, method: HifzMethodId = "balanced-review"): HifzPlanState {
  const byPage = memorizedByPage(ranges);
  const missing = [...byPage.keys()].filter((p) => !state.units[key(p)]).sort((a, b) => a - b);
  if (!missing.length) return state;
  const cycle = state.cycleDays ?? defaultCycle(method);
  const units = { ...state.units };
  missing.forEach((p, i) => {
    units[key(p)] = seedUnit(p, byPage.get(p)!.status, today, Math.floor((i * cycle) / missing.length));
  });
  return { ...state, units };
}

/** Five Fortresses: the author's weekly far review; otherwise the agreed 30-day aim. */
export const defaultCycle = (method: HifzMethodId) => (method === "five-fortresses" ? 7 : 30);

/** Units for pages that are registered now (pages removed from the map are kept, but never planned). */
function liveUnits(state: HifzPlanState, byPage: Map<number, unknown>): UnitState[] {
  return [...byPage.keys()].map((p) => state.units[key(p)]).filter((u): u is UnitState => !!u);
}

// ——— Numbers for the proposal ——————————————————————————————————————————————————————————

export type PlanNumbers = {
  memorizedPages: number;
  remainingPages: number;
  newMinutesAvg: number;
  recentMinutesAvg: number;
  /** Average daily minutes for older (or, in Five Fortresses, distant) pages at the current cycle. */
  longMinutesAvg: number;
  longPages: number;
  longBudget: number;
  cycleTarget: number;
  cycleNeeded: number | null;
  cycleFeasible: boolean;
  cycleProposal: number | null;
  completion: { low: number; high: number } | null;
  target: { months: number; verdict: "comfortable" | "tight" | "unrealistic"; suggestMonths: number | null } | null;
};

const CYCLE_CHOICES = [7, 14, 21, 30, 45, 60, 90, 120, 180];
const FF_NEAR_PAGES = 20; // the author's figure

// ——— Five Fortresses: the far review's weekly "pipes" ————————————————————————————————————
//
// The author («الحصن الثالث: مراجعة البعيد (طريقة الأنابيب)», p. 4 of his PDF, read 2026-12-04 and
// 2026-12-05; docs/hifz-method-sources.md): the memorized pages beyond the 20 near ones are reviewed once a
// week. They fill Saturday's pipe first, up to 40 pages (2 juz'); then Sunday's starts filling, and so on,
// until every day of the week holds 2 juz'. A page keeps its weekday: each week it comes back on that day.
//
// DITHAR's readings and adaptations, each labelled on screen as the app's, never the author's:
//  · the order pages fill the pipes in: the user's memorization direction (decision D7) — backward
//    (from the end of the Mushaf): highest pages first; otherwise Mushaf order;
//  · more than 7 full pipes (over 280 far pages, which the author does not address): still 40 pages a
//    day, the pipes taking turns over as many days as they need (decision D8);
//  · an even spread over the 7 days instead of filling Saturday first (decision D10, off by default);
//  · a longer cycle the user accepted for lack of time: the pages spread evenly over it;
//  · when the day's time is short: the pipe's least recently revised pages first; the rest come first
//    in the same pipe next time (no backlog).

/** The author's daily far-review pipe: 40 pages, 2 juz'. */
export const FF_PIPE_PAGES = 40;
/** The author's pace for it: «جزأين يوميا (٤٠ دقيقة فقط)» (p. 4), a minute a page. */
export const FF_FAR_MINUTES_PER_PAGE = 1;
/** A Saturday's day number: weeks are counted from Saturday, as the author's are. */
const PIPE_ANCHOR_DAY = 2; // 1970-01-03

/** 0 = Saturday … 6 = Friday, for a day number (days since 1970-01-01, a Thursday). */
export const weekdayFromSaturday = (day: number) => (((day + 5) % 7) + 7) % 7;

export type FarPipes = {
  /** Pages per pipe, in the order they fill. */
  pipes: number[][];
  /** Days in one turn of the pipes: 7 for a week. */
  cycle: number;
  /** author: the author's pipes; even/long/user-cycle: DITHAR's adaptations (labelled). */
  kind: "author" | "even" | "long" | "user-cycle";
  /** Today's pipe. */
  index: number;
};

const splitEvenly = (pages: number[], parts: number): number[][] => {
  const out: number[][] = [];
  let at = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.floor(pages.length / parts) + (i < pages.length % parts ? 1 : 0);
    out.push(pages.slice(at, at + size));
    at += size;
  }
  return out;
};

/**
 * The far pages' pipes and today's. [ordered] holds the far pages in the order they fill the pipes. Pure:
 * the same pages, day and options always give the same pipes.
 */
export function farPipes(ordered: readonly number[], day: number, opts: { evenSpread: boolean; cycleDays: number | null }): FarPipes {
  const pages = [...ordered];
  const full = Math.ceil(pages.length / FF_PIPE_PAGES);
  const userCycle = opts.cycleDays !== null && opts.cycleDays > 7 ? opts.cycleDays : null;
  let kind: FarPipes["kind"];
  let pipes: number[][];
  if (userCycle) {
    kind = "user-cycle";
    pipes = splitEvenly(pages, Math.max(userCycle, full));
  } else if (full > 7) {
    kind = "long";
    pipes = Array.from({ length: full }, (_, i) => pages.slice(i * FF_PIPE_PAGES, (i + 1) * FF_PIPE_PAGES));
  } else if (opts.evenSpread) {
    kind = "even";
    pipes = splitEvenly(pages, 7);
  } else {
    kind = "author";
    pipes = Array.from({ length: 7 }, (_, i) => pages.slice(i * FF_PIPE_PAGES, (i + 1) * FF_PIPE_PAGES));
  }
  const cycle = pipes.length;
  const index = cycle === 7 ? weekdayFromSaturday(day) : (((day - PIPE_ANCHOR_DAY) % cycle) + cycle) % cycle;
  return { pipes, cycle, kind, index };
}

/** Far pages in the order they fill the pipes: the memorization direction (D7). */
export const pipeOrder = (pages: readonly number[], order: NewOrder | null): number[] => [...pages].sort((a, b) => (order?.kind === "backward" ? b - a : a - b));

export function planNumbers(state: HifzPlanState, ranges: readonly MemorizedRange[], method: HifzMethodId): PlanNumbers {
  const s = state.settings;
  const byPage = memorizedByPage(ranges);
  // Pages registered but not yet planned count by their Phase 3 status (their due dates don't matter here).
  const units = liveUnits(syncUnits(state, ranges, 0, method), byPage);
  const memorizedPages = memorizedWeight(ranges);
  const remainingPages = Math.max(0, TOTAL_PAGES - memorizedPages);
  const newOn = !!s && s.newDaysPerWeek > 0 && !state.newPaused && remainingPages > 0.5;
  const perDayNew = newOn ? (state.newAmount * s!.newDaysPerWeek) / 7 : 0;
  const newMinutesAvg = perDayNew * state.capacity.minutesPerPage;
  const ff = method === "five-fortresses";
  // Recent pages are revised about five times in their first month (the ladder); the near window daily.
  const recentMinutesAvg = ff ? Math.min(FF_NEAR_PAGES, byPage.size) * REVIEW_MINUTES.stable * 0.75 : perDayNew * RECENT_LADDER.length * REVIEW_MINUTES.recent + units.filter((u) => u.phase === "recent").length * (REVIEW_MINUTES.recent / 7);
  const longPages = ff ? Math.max(0, byPage.size - FF_NEAR_PAGES) : units.filter((u) => u.phase === "stable").length;
  const longBudget = (s?.dailyMinutes ?? 0) - newMinutesAvg - recentMinutesAvg;
  const cycleTarget = ff ? 7 : 30; // Five Fortresses: the author's weekly far review; otherwise the agreed 30-day aim
  // Five Fortresses' far review at the author's pace (a minute a page); otherwise DITHAR's estimate.
  const longPerPage = ff ? FF_FAR_MINUTES_PER_PAGE : REVIEW_MINUTES.stable;
  const cycleNeeded = longPages === 0 ? 0 : longBudget > 0 ? Math.ceil((longPages * longPerPage) / longBudget) : null;
  const cycleFeasible = cycleNeeded !== null && cycleNeeded <= cycleTarget;
  const longMinutesAvg = (longPages * longPerPage) / Math.max(1, state.cycleDays ?? cycleTarget);
  const cycleProposal = cycleFeasible ? cycleTarget : cycleNeeded === null ? null : (CYCLE_CHOICES.find((c) => c >= cycleNeeded) ?? Math.ceil(cycleNeeded / 30) * 30);

  let completion: PlanNumbers["completion"] = null;
  let target: PlanNumbers["target"] = null;
  if (s && s.newDaysPerWeek > 0 && remainingPages > 0.5) {
    const perWeek = state.newAmount * s.newDaysPerWeek;
    const weeks = remainingPages / perWeek;
    completion = { low: weeks / 4.345, high: (weeks * 1.35) / 4.345 };
    if (s.targetMonths) {
      const verdict = s.targetMonths >= completion.high ? "comfortable" : s.targetMonths >= completion.low ? "tight" : "unrealistic";
      target = { months: s.targetMonths, verdict, suggestMonths: verdict === "unrealistic" ? (completion.high >= 24 ? Math.ceil(completion.high / 12) * 12 : Math.ceil(completion.high)) : null };
    }
  }
  return { memorizedPages, remainingPages, newMinutesAvg, recentMinutesAvg, longMinutesAvg, longPages, longBudget, cycleTarget, cycleNeeded, cycleFeasible, cycleProposal, completion, target };
}

// ——— Recent instability and trends ————————————————————————————————————————————————————

function recentDifficulties(state: HifzPlanState, today: number): number {
  let n = 0;
  for (const u of Object.values(state.units)) for (const h of u.history) if (h.day > today - 7 && (h.track === "recent" || h.track === "near") && isDifficult(h.outcome)) n++;
  return n;
}

function lastAmountChangeDay(state: HifzPlanState): number {
  for (let i = state.adjustments.length - 1; i >= 0; i--) if (state.adjustments[i].kind === "amount") return state.adjustments[i].day;
  return -Infinity;
}

/** After a new-memorization session: adjust only on a trend of several sessions, never on one. */
export function applyTrends(state: HifzPlanState, method: HifzMethodId, today: number, now: number): HifzPlanState {
  const since = lastAmountChangeDay(state);
  const sessions = state.newSessions.filter((s) => s.day > since);
  const last3 = sessions.slice(-3);
  if (last3.length === 3 && last3.filter((s) => isDifficult(s.outcome)).length >= 2 && state.newAmount > AMOUNT_STEPS[0]) {
    const to = stepBy(state.newAmount, -1);
    return { ...state, newAmount: to, increaseOffered: false, adjustments: [...state.adjustments, { at: now, day: today, kind: "amount", from: state.newAmount, to, by: "dithar", reason: "struggle" }] };
  }
  const last4 = sessions.slice(-4);
  const steady = last4.length === 4 && last4.every((s) => isSuccess(s.outcome)) && last4.filter((s) => s.outcome === "easy").length >= 2 && recentDifficulties(state, today) === 0;
  const cap = method === "five-fortresses" ? 1 : AMOUNT_STEPS[AMOUNT_STEPS.length - 1];
  if (steady && state.newAmount < cap) {
    if (method === "dithar-adaptive") {
      const to = stepBy(state.newAmount, 1);
      return { ...state, newAmount: to, adjustments: [...state.adjustments, { at: now, day: today, kind: "amount", from: state.newAmount, to, by: "dithar", reason: "steady" }] };
    }
    return { ...state, increaseOffered: true };
  }
  return state;
}

// ——— The day's plan ————————————————————————————————————————————————————————————————————

let taskSeq = 0;
const taskId = (track: Track, day: number) => `${track}-${day}-${(taskSeq++).toString(36)}`;

function priority(u: UnitState, today: number): number {
  const overdue = Math.max(0, today - u.due) / Math.max(1, u.interval);
  return u.difficulty * 2 + overdue;
}

/** Consecutive pages of one track become one task, at most `max` pages each. */
function groupTasks(track: Track, pages: number[], byPage: Map<number, { segments: Segment[] }>, perPage: number, reasonOf: (pages: number[]) => { reason: ReasonCode; args?: number[] }, day: number, max: number, ditharAdjusted?: boolean): Task[] {
  const sorted = [...pages].sort((a, b) => a - b);
  const out: Task[] = [];
  let run: number[] = [];
  const flush = () => {
    if (!run.length) return;
    const r = reasonOf(run);
    out.push({ id: taskId(track, day), track, pages: run, segments: run.flatMap((p) => byPage.get(p)?.segments ?? []), minutes: run.length * perPage, reason: r.reason, reasonArgs: r.args, status: "pending", ...(ditharAdjusted ? { ditharAdjusted } : {}) });
    run = [];
  };
  for (const p of sorted) {
    if (run.length && (p !== run[run.length - 1] + 1 || run.length >= max)) flush();
    run.push(p);
  }
  flush();
  return out;
}

function takeWithin<T>(items: T[], cost: number, budget: number): { taken: T[]; left: number; trimmed: boolean } {
  const n = Math.max(0, Math.min(items.length, Math.floor((budget + 1e-9) / cost)));
  return { taken: items.slice(0, n), left: budget - n * cost, trimmed: n < items.length };
}

// ——— The weak-passage queue (decision E) ——————————————————————————————————————————————————

/** Results counted for entering the queue: the last 14 days. */
export const WEAK_WINDOW_DAYS = 14;

/**
 * Why a page is in the weak-passage queue, or null. It enters when its «محفوظي» status is «يحتاج
 * مراجعة» (the user's own assessment), or after 2 difficult results (looked or failed) within 14 days;
 * it leaves after 2 successful results in a row. Derived from the stored history each time; nothing
 * is stored for it, and a result never changes the «محفوظي» status.
 *
 * Difficult recall signals (a test that needed help, a hesitant recitation in prayer: user decision 8,
 * 2026-12-06) count toward the same 2 within 14 days. Leaving still takes 2 successful revisions in a
 * row, and they must come after the latest signal. Without signals, the rule is exactly as before.
 */
export function weakReason(u: UnitState, status: HifzStatus, today: number): "weak-status" | "weak-results" | null {
  const inWindow = (day: number) => day > today - WEAK_WINDOW_DAYS && day <= today;
  const signals = (Array.isArray(u.recallDifficulties) ? u.recallDifficulties : []).filter((s) => Number.isInteger(s?.day) && inWindow(s.day));
  const lastSignal = signals.length ? Math.max(...signals.map((s) => s.day)) : null;
  if (u.streak >= 2 && (lastSignal === null || u.history.slice(-2).every((h) => h.day > lastSignal))) return null;
  if (status === "needs-review") return "weak-status";
  const difficult = u.history.filter((h) => inWindow(h.day) && isDifficult(h.outcome)).length + signals.length;
  return difficult >= 2 ? "weak-results" : null;
}

/** Balanced's older-revision portion, in pages (decision A). */
export function portionSize(stablePages: number, totalPages: number, cycleDays: number, rev: RevisionSettings): { min: number; max: number } {
  // At least the share that keeps the accepted cycle; at most the Juz target and the shortest round.
  // The time left is applied by the caller.
  const min = stablePages > 0 ? Math.ceil(stablePages / Math.max(1, cycleDays) - 1e-9) : 0;
  const max = Math.min(rev.targetJuz * 20, Math.ceil(totalPages / Math.max(1, rev.minRoundDays) - 1e-9));
  return { min, max: Math.max(max, Math.min(min, rev.targetJuz * 20)) };
}

/** Portion pages as tasks: consecutive pages together (at most 10), with only their uncovered verses. */
function portionTasks(items: PortionItem[], reason: ReasonCode, day: number): Task[] {
  const out: Task[] = [];
  let run: PortionItem[] = [];
  const flush = () => {
    if (!run.length) return;
    out.push({ id: taskId("old", day), track: "old", pages: run.map((i) => i.page), segments: run.flatMap((i) => i.segments), minutes: run.length * REVIEW_MINUTES.stable, reason, status: "pending" });
    run = [];
  };
  for (const it of [...items].sort((a, b) => a.page - b.page)) {
    if (run.length && (it.page !== run[run.length - 1].page + 1 || run.length >= 10)) flush();
    run.push(it);
  }
  flush();
  return out;
}

export function generateDay(state: HifzPlanState, ranges: readonly MemorizedRange[], method: HifzMethodId, today: number, now: number): DayPlan {
  const s = state.settings;
  const byPage = memorizedByPage(ranges);
  const units = liveUnits(state, byPage);
  const notes: DayNote[] = [];
  const tasks: Task[] = [];
  const existing = state.days[String(today)];
  // Kept as they are: tasks done or skipped today, and passages the user added that are still open.
  const kept = (existing?.tasks ?? []).filter((t) => t.status === "done" || t.status === "skipped" || (t.extra === "added" && t.status === "pending"));
  const doneToday = new Set(kept.filter((t) => t.status !== "pending").flatMap((t) => t.pages.map((p) => `${t.track}:${p}`)));
  const addedToday = new Set(kept.filter((t) => t.extra === "added" && t.status !== "skipped").flatMap((t) => t.pages));
  const handled = (track: Track) => kept.some((t) => t.track === track && t.status !== "pending");
  const newDoneToday = handled("new");
  const daily = s?.dailyMinutes ?? 20;
  let budget = daily - kept.filter((t) => t.extra === "added" && t.status === "pending").reduce((sum, t) => sum + t.minutes, 0);
  const ff = method === "five-fortresses";
  const rev = revisionSettings(state.revision);

  if (byPage.size === 0) notes.push("nothing-memorized");
  const away = state.lastActiveDay !== null && today - state.lastActiveDay >= 3;
  if (away) notes.push("welcome-back");
  if (state.lastActiveDay !== null && today - state.lastActiveDay >= 14) notes.push("long-away");
  const unstable = recentDifficulties(state, today) >= 3;
  if (unstable) notes.push("recent-unstable");

  // — New memorization —
  const remaining = TOTAL_PAGES - memorizedWeight(ranges);
  let newTask: Task | null = null;
  const sessionsThisWeek = state.newSessions.filter((x) => x.day > today - 7 && x.outcome !== "failed").length;
  const order = s?.order ?? null;
  if (!s || s.newDaysPerWeek === 0 || remaining < 0.5 || !order) {
    if (remaining < 0.5) notes.push("all-memorized");
  } else if (state.newPaused) notes.push("new-paused");
  else if (newDoneToday) {
    /* already memorized today */
  } else if (sessionsThisWeek >= s.newDaysPerWeek) notes.push("new-not-today");
  else if (unstable && method === "dithar-adaptive") {
    /* Adaptive: reinforcement first while recent pages are unstable */
  } else {
    let amount = state.newAmount;
    if (away) amount = stepBy(amount, -1);
    // At most half the day (a quarter while recent pages are unstable), so revision is never starved;
    // within that, the amount is the user's (or the trend's) — not silently cut.
    const cap = daily * (unstable ? 0.25 : 0.5);
    while (amount > AMOUNT_STEPS[0] && amount * state.capacity.minutesPerPage > cap) amount = stepBy(amount, -1);
    const segs = nextNewSegments(ranges, order, amount);
    if (segs.length) {
      const lastFailed = state.newSessions.at(-1)?.outcome === "failed";
      newTask = { id: taskId("new", today), track: "new", segments: segs, pages: segmentsPages(segs), minutes: Math.round(amount * state.capacity.minutesPerPage), reason: away ? "new-gentle-return" : lastFailed ? "new-retry" : "new-next", status: "pending", ...(ff && amount !== 1 ? { ditharAdjusted: true } : {}) };
      budget -= newTask.minutes;
    }
  }
  if (state.increaseOffered && method !== "dithar-adaptive") notes.push("suggest-increase");

  const notDone = (track: Track) => (u: UnitState) => !doneToday.has(`${track}:${u.page}`) && !addedToday.has(u.page);

  // — Weak passages (decision E): DITHAR's addition, at most `weakShareMax` of the day —
  const pickWeak = (eligible: (u: UnitState) => boolean, exclude: Set<number>) => {
    const cands = units
      .filter((u) => eligible(u) && !exclude.has(u.page) && u.lastReviewed !== today)
      .filter(notDone("weak"))
      .map((u) => ({ u, why: weakReason(u, byPage.get(u.page)!.status, today) }))
      .filter((x) => x.why !== null)
      .sort((a, b) => b.u.difficulty - a.u.difficulty || (a.u.lastReviewed ?? -1) - (b.u.lastReviewed ?? -1) || a.u.page - b.u.page);
    const w = takeWithin(cands, REVIEW_MINUTES.stable, Math.min(Math.max(0, budget), daily * rev.weakShareMax));
    budget -= w.taken.length * REVIEW_MINUTES.stable;
    const byStatus = new Set(w.taken.filter((x) => x.why === "weak-status").map((x) => x.u.page));
    tasks.push(...groupTasks("weak", w.taken.map((x) => x.u.page), byPage, REVIEW_MINUTES.stable, (ps) => ({ reason: ps.some((p) => byStatus.has(p)) ? "weak-status" : "weak-results" }), today, 4));
    return new Set(w.taken.map((x) => x.u.page));
  };

  if (!ff) {
    // — Recent pages: the retention ladder (its own schedule, never merged with the older revision) —
    const recent = units.filter((u) => u.phase === "recent" && u.due <= today).filter(notDone("recent")).sort((a, b) => priority(b, today) - priority(a, today) || a.page - b.page);
    const r = takeWithin(recent, REVIEW_MINUTES.recent, Math.max(budget, daily * 0.5));
    budget = Math.min(budget, r.left);
    if (r.trimmed) notes.push("revision-trimmed");
    const recentDifficult = new Set(r.taken.filter((u) => u.difficulty >= 1).map((u) => u.page));
    tasks.push(...groupTasks("recent", r.taken.map((u) => u.page), byPage, REVIEW_MINUTES.recent, (ps) => (ps.some((p) => recentDifficult.has(p)) ? { reason: "recent-difficult" } : { reason: "recent-ladder" }), today, 4));
    const recentToday = new Set(r.taken.map((u) => u.page));

    // — Weak passages: older pages only (recent pages have the ladder) —
    const weakToday = pickWeak((u) => u.phase === "stable", recentToday);

    // — Older pages —
    const stable = units.filter((u) => u.phase === "stable");
    if (method === "balanced-review") {
      // Decision A: from the coverage bookmark, in Mushaf order, stable pages only.
      const stableSet = new Set(stable.map((u) => u.page));
      const { min, max } = portionSize(segmentsWeight(stable.flatMap((u) => byPage.get(u.page)!.segments)), memorizedWeight(ranges), state.cycleDays ?? 30, rev);
      const open = coveragePortion(state.coverage ?? startCoverage(ranges, today), ranges, Infinity);
      const stableOpen = open.filter((i) => stableSet.has(i.page));
      // Every stable page is covered this round, but pages still on the retention ladder are not: the
      // older-revision cycle has reached its end. They are left to their own ladder (never revised early;
      // the coverage round closes when their own reviews cover them). The next older-revision pass begins
      // over stable pages only, least recently revised first, then in Mushaf order — so from the start of
      // the Mushaf. These revisions are already covered this round, so coverage counts nothing twice.
      const nextPass = stableOpen.length === 0 && open.length > 0;
      const candidates: PortionItem[] = nextPass
        ? stable
            .slice()
            .sort((a, b) => (a.lastReviewed ?? -Infinity) - (b.lastReviewed ?? -Infinity) || a.page - b.page)
            .map((u) => {
              const segs = byPage.get(u.page)!.segments;
              return { page: u.page, segments: segs, weight: segmentsWeight(segs), catchUp: false };
            })
        : stableOpen;
      const pool = candidates.filter((i) => !weakToday.has(i.page) && !recentToday.has(i.page) && !addedToday.has(i.page) && !doneToday.has(`old:${i.page}`));
      const taken: PortionItem[] = [];
      let weight = 0;
      for (const it of pool) {
        if (taken.length && weight + it.weight > max + 1e-9) break;
        if ((taken.length + 1) * REVIEW_MINUTES.stable > budget + 1e-9) break;
        taken.push(it);
        weight += it.weight;
      }
      budget -= taken.length * REVIEW_MINUTES.stable;
      if (pool.length > taken.length && weight + 1e-9 < Math.min(min, pool.reduce((x, i) => x + i.weight, 0))) notes.push("revision-trimmed");
      tasks.push(...portionTasks(taken, nextPass ? "old-next-pass" : "old-coverage", today));
    } else {
      // Adaptive keeps its per-page intervals: never earlier than due, at most the Juz target a day.
      const due = stable.filter((u) => u.due <= today && !weakToday.has(u.page)).filter(notDone("old")).sort((a, b) => priority(b, today) - priority(a, today) || a.page - b.page);
      const o = takeWithin(due.slice(0, rev.targetJuz * 20), REVIEW_MINUTES.stable, Math.max(0, budget));
      budget = o.left;
      if (o.trimmed && due.length) notes.push("revision-trimmed");
      const reasonOld = (ps: number[]) => {
        const us = ps.map((p) => state.units[key(p)]);
        if (us.some((u) => u.difficulty >= 1)) return { reason: "old-difficult" as const };
        if (us.some((u) => today - u.due > 7)) return { reason: "old-overdue" as const };
        return { reason: "old-interval" as const };
      };
      tasks.push(...groupTasks("old", o.taken.map((u) => u.page), byPage, REVIEW_MINUTES.stable, reasonOld, today, 10));
    }
  } else {
    // — Five Fortresses —
    const all = [...byPage.keys()];
    // Near review: the 20 pages next to the new memorization (the most recently entered, then nearest to it).
    const upcoming = order ? nextNewSegments(ranges, order, 0.01, 1)[0] : undefined;
    const anchor = newTask?.pages[0] ?? (upcoming ? verseOnPage(upcoming.surah, upcoming.from) : 1);
    const near = all
      .map((p) => state.units[key(p)])
      .filter((u): u is UnitState => !!u)
      .sort((a, b) => b.enteredAt - a.enteredAt || Math.abs(a.page - anchor) - Math.abs(b.page - anchor))
      .slice(0, FF_NEAR_PAGES);
    const nearSet = new Set(near.map((u) => u.page));
    const nearPending = near.filter(notDone("near"));
    const n = takeWithin(nearPending, REVIEW_MINUTES.stable * 0.75, Math.max(budget, daily * 0.35));
    budget = Math.min(budget, n.left);
    tasks.push(...groupTasks("near", n.taken.map((u) => u.page), byPage, REVIEW_MINUTES.stable * 0.75, () => ({ reason: "near-window" }), today, 10, n.trimmed || undefined));
    // Far review: everything beyond the near window, in the author's weekly pipes (see farPipes): today
    // brings today's pipe only. A page waits for its own pipe; nothing piles up from missed days.
    const farPages = pipeOrder(all.filter((p) => !nearSet.has(p) && state.units[key(p)]), order);
    const pipes = farPipes(farPages, today, { evenSpread: rev.ffEvenSpread, cycleDays: state.cycleDays });
    const pipe = (pipes.pipes[pipes.index] ?? []).map((p) => state.units[key(p)]);
    const farToday = pipe.filter(notDone("far")).sort((a, b) => (a.lastReviewed ?? -1) - (b.lastReviewed ?? -1) || farPages.indexOf(a.page) - farPages.indexOf(b.page));
    const f = takeWithin(farToday, FF_FAR_MINUTES_PER_PAGE, Math.max(0, budget));
    budget = f.left;
    if (f.trimmed) notes.push("ff-far-trimmed");
    if (farPages.length && !pipe.length) notes.push("ff-far-none-today");
    const farReason = (): { reason: ReasonCode; args?: number[] } =>
      pipes.kind === "author" ? { reason: "far-pipe", args: [pipes.index] } : pipes.kind === "even" ? { reason: "far-even", args: [weekdayFromSaturday(today)] } : pipes.kind === "long" ? { reason: "far-long", args: [pipes.cycle] } : { reason: "far-cycle", args: [pipes.cycle] };
    tasks.push(...groupTasks("far", f.taken.map((u) => u.page), byPage, FF_FAR_MINUTES_PER_PAGE, farReason, today, 10, pipes.kind !== "author" || undefined));
    // Preparation: next week's pages read daily; tomorrow's portion repeated tonight.
    if (newTask && order) {
      const tomorrow = nextNewSegments([...ranges, ...newTask.segments], order, state.newAmount);
      if (tomorrow.length) tasks.push({ id: taskId("prep-nightly", today), track: "prep-nightly", segments: tomorrow, pages: segmentsPages(tomorrow), minutes: 0, reason: "prep-nightly", status: "pending" });
      const week = nextNewSegments([...ranges, ...newTask.segments], order, Math.min(7, state.newAmount * Math.min(7, s!.newDaysPerWeek)), 12);
      const weekPages = segmentsPages(week).slice(0, 7);
      if (weekPages.length) {
        tasks.push({ id: taskId("prep-weekly", today), track: "prep-weekly", segments: week, pages: weekPages, minutes: weekPages.length, reason: "prep-weekly", status: "pending" });
        budget -= weekPages.length;
      }
    }
    // Weak passages: DITHAR's addition (not the author's), after his near, far and preparation work,
    // from pages beyond the near window (those are revised daily anyway).
    pickWeak((u) => !nearSet.has(u.page), new Set(f.taken.map((u) => u.page)));
    // Continuous reading: the author's «جزئين يوميا على الأكثر» — DITHAR reads what time leaves.
    const readPages = Math.max(0, Math.min(40, Math.floor(budget / REVIEW_MINUTES.reading)));
    if (readPages > 0 && !handled("reading")) {
      const from = state.ffReadingPage;
      const pages = Array.from({ length: readPages }, (_, i) => ((from - 1 + i) % TOTAL_PAGES) + 1);
      tasks.push({ id: taskId("reading", today), track: "reading", segments: [], pages, minutes: readPages, reason: "reading-continuous", status: "pending", ...(readPages < 40 ? { ditharAdjusted: true } : {}) });
    }
    if (!handled("listening")) tasks.push({ id: taskId("listening", today), track: "listening", segments: [], pages: [], minutes: 0, reason: "listening-continuous", reasonArgs: [state.ffListeningHizb], status: "pending" });
  }

  const planned = [...(newTask ? [newTask] : []), ...tasks];
  return { day: today, method, generatedAt: now, tasks: [...kept, ...planned], notes };
}

/** Starts the coverage round once something is registered, and keeps it in line with the map. */
function withCoverage(state: HifzPlanState, ranges: readonly MemorizedRange[], today: number): HifzPlanState {
  if (!ranges.length) return state;
  const cov = state.coverage ? syncCoverage(state.coverage, ranges, today) : startCoverage(ranges, today);
  return cov === state.coverage ? state : { ...state, coverage: cov };
}

/** Today's plan: the stored one, or a fresh one (also when the method changed — the old one is kept). */
export function ensureDay(state: HifzPlanState, ranges: readonly MemorizedRange[], method: HifzMethodId, today: number, now: number): HifzPlanState {
  let st = withCoverage(syncUnits(state, ranges, today, method), ranges, today);
  const existing = st.days[String(today)];
  if (existing && existing.method === method) return st;
  if (existing) st = { ...st, supersededDays: [...st.supersededDays, existing], days: { ...st.days, [String(today)]: { ...existing, tasks: existing.tasks.filter((t) => t.status === "done") } } };
  return { ...st, days: { ...st.days, [String(today)]: generateDay(st, ranges, method, today, now) } };
}

/** Re-plans today's pending tasks (after a settings change), keeping everything already done. */
export function replanToday(state: HifzPlanState, ranges: readonly MemorizedRange[], method: HifzMethodId, today: number, now: number): HifzPlanState {
  const st = withCoverage(syncUnits(state, ranges, today, method), ranges, today);
  return { ...st, days: { ...st.days, [String(today)]: generateDay(st, ranges, method, today, now) } };
}

// ——— Recording what the user did ———————————————————————————————————————————————————————

/** The result itself: history, streak and difficulty. The page's schedule is not touched. */
function recordOutcome(u: UnitState, outcome: Outcome, track: Track, today: number): UnitState {
  const ok = isSuccess(outcome);
  return { ...u, history: [...u.history, { day: today, outcome, track }], lastReviewed: today, streak: ok ? u.streak + 1 : 0, difficulty: ok ? Math.max(0, u.difficulty - 0.5) : outcome === "hesitated" ? u.difficulty : u.difficulty + (outcome === "failed" ? 2 : 1) };
}

function updateUnit(u: UnitState, outcome: Outcome, track: Track, method: HifzMethodId, today: number, cycle: number): UnitState {
  const base = recordOutcome(u, outcome, track, today);
  const ok = isSuccess(outcome);
  // Near: reviewed daily while in the window. Weak: an addition that never moves the method's schedule.
  if (track === "near" || track === "weak") return base;
  if (u.phase === "recent" && method !== "five-fortresses") {
    if (ok) {
      const stage = u.stage + 1;
      if (stage >= RECENT_LADDER.length) {
        if (base.streak >= 2) return { ...base, phase: "stable", stage, interval: method === "dithar-adaptive" ? 30 : cycle, due: today + (method === "dithar-adaptive" ? 30 : cycle) };
        return { ...base, stage: RECENT_LADDER.length - 1, interval: RECENT_LADDER[RECENT_LADDER.length - 1], due: today + RECENT_LADDER[RECENT_LADDER.length - 1] };
      }
      return { ...base, stage, interval: RECENT_LADDER[stage], due: today + RECENT_LADDER[stage] };
    }
    if (outcome === "hesitated") {
      const back = RECENT_LADDER[Math.max(0, u.stage - 1)];
      return { ...base, interval: back, due: today + back };
    }
    if (outcome === "looked") return { ...base, stage: Math.max(0, u.stage - 1), interval: 1, due: today + 1 };
    return { ...base, stage: 0, interval: 1, due: today + 1 };
  }
  // Stable pages (and Five Fortresses' far review).
  if (outcome === "failed") return method === "five-fortresses" ? { ...base, interval: 2, due: today + 2 } : { ...base, phase: "recent", stage: 1, interval: 1, due: today + 1 };
  if (method === "dithar-adaptive") {
    const iv = ok ? Math.min(90, Math.round(u.interval * (outcome === "easy" ? 1.6 : 1.25))) : outcome === "hesitated" ? Math.max(3, Math.round(u.interval * 0.6)) : Math.max(2, Math.round(u.interval * 0.4));
    return { ...base, interval: iv, due: today + iv };
  }
  const iv = ok ? cycle : outcome === "hesitated" ? Math.min(7, cycle) : 3;
  return { ...base, interval: iv, due: today + iv };
}

export type CompleteResult = { plan: HifzPlanState; memorized: HifzMemorizedState };

/**
 * Revision tracks and where they are recorded in the coverage round. New memorization, reading,
 * listening and preparation are not revision from memory and are never recorded there (nor are recall
 * tests, which never reach this function).
 */
const REVISION_SOURCE: Partial<Record<Track, CoverageSource>> = { recent: "recent", old: "coverage", near: "near", far: "far", weak: "weak" };

/**
 * The user reports having done a task. Revision and new memorization carry their self-assessment;
 * reading, listening and preparation carry none. A new passage joins the map (status «جديد») only when
 * the user reports having memorized it; «لم أتمكن من حفظه بعد» leaves the map unchanged.
 */
export function completeTask(plan: HifzPlanState, memorized: HifzMemorizedState, method: HifzMethodId, day: number, id: string, outcome: Outcome | null, now: number): CompleteResult {
  const dayPlan = plan.days[String(day)];
  const task = dayPlan?.tasks.find((t) => t.id === id);
  if (!dayPlan || !task || task.status === "done") return { plan, memorized };
  const needsOutcome = task.track === "new" || REVISION_SOURCE[task.track] !== undefined;
  if (needsOutcome && !outcome) return { plan, memorized };
  let units = plan.units;
  let mem = memorized;
  let st: HifzPlanState = plan;
  const cycle = plan.cycleDays ?? (method === "five-fortresses" ? 7 : 30);
  if (task.track === "new" && outcome) {
    st = { ...st, newSessions: [...st.newSessions, { day, segments: task.segments, amount: segmentsWeight(task.segments), outcome }] };
    if (outcome !== "failed") {
      mem = addMemorized(mem, task.segments, { status: "new", memorizedAt: { kind: "exact", date: new Date(now).toISOString().slice(0, 10) }, addedAs: { kind: "ayahs" } }, now).state;
      units = { ...units };
      for (const p of task.pages) {
        const prev = units[key(p)];
        units[key(p)] = { page: p, phase: "recent", stage: 0, interval: 1, due: day + 1, lastReviewed: day, difficulty: outcome === "looked" ? 1 : 0, streak: 0, enteredAt: day, history: [...(prev?.history ?? []), { day, outcome, track: "new" }] };
      }
    }
  } else if (needsOutcome && outcome) {
    units = { ...units };
    for (const p of task.pages) {
      const u = units[key(p)];
      if (u) units[key(p)] = task.extra ? recordOutcome(u, outcome, task.track, day) : updateUnit(u, outcome, task.track, method, day, cycle);
    }
    // Every rated revision from memory counts toward the coverage round, per verse, whatever the result.
    st = { ...st, coverage: recordRevision(st.coverage ?? startCoverage(mem.ranges, day), mem.ranges, { activity: "revision", source: REVISION_SOURCE[task.track]!, segments: task.segments, day }) };
  } else if (task.track === "reading") {
    st = { ...st, ffReadingPage: (task.pages[task.pages.length - 1] % TOTAL_PAGES) + 1 };
  } else if (task.track === "listening") {
    st = { ...st, ffListeningHizb: (st.ffListeningHizb % 60) + 1 };
  }
  const tasks = dayPlan.tasks.map((t) => (t.id === id ? { ...t, status: "done" as const, ...(outcome ? { outcome } : {}), doneAt: now } : t));
  st = { ...st, units, lastActiveDay: day, days: { ...st.days, [String(day)]: { ...dayPlan, tasks } } };
  if (task.track === "new" && outcome) st = applyTrends(st, method, day, now);
  return { plan: st, memorized: mem };
}

/** Undoes a postponement made today by mistake: the page is due today again and the reschedule is withdrawn. */
export function undoPostpone(plan: HifzPlanState, day: number, id: string): HifzPlanState {
  const dayPlan = plan.days[String(day)];
  const task = dayPlan?.tasks.find((t) => t.id === id);
  if (!dayPlan || !task || task.status !== "postponed") return plan;
  const pages = new Set(task.pages);
  const units = { ...plan.units };
  for (const p of pages) if (units[key(p)]) units[key(p)] = { ...units[key(p)], due: day };
  const reschedules = plan.reschedules.filter((r) => !(r.day === day && r.reason === "postponed" && pages.has(r.page)));
  const tasks = dayPlan.tasks.map((t) => (t.id === id ? { ...t, status: "pending" as const } : t));
  return { ...plan, units, reschedules, days: { ...plan.days, [String(day)]: { ...dayPlan, tasks } } };
}

/** «أجّلها»: tomorrow instead. Recorded as a reschedule, never as a revision. */
export function postponeTask(plan: HifzPlanState, day: number, id: string): HifzPlanState {
  const dayPlan = plan.days[String(day)];
  const task = dayPlan?.tasks.find((t) => t.id === id);
  if (!dayPlan || !task || task.status !== "pending") return plan;
  const units = { ...plan.units };
  const reschedules = [...plan.reschedules];
  for (const p of task.pages) {
    const u = units[key(p)];
    if (u && task.track !== "reading" && !task.extra) {
      units[key(p)] = { ...u, due: day + 1 };
      reschedules.push({ day, page: p, to: day + 1, reason: "postponed" });
    }
  }
  const tasks = dayPlan.tasks.map((t) => (t.id === id ? { ...t, status: "postponed" as const } : t));
  return { ...plan, units, reschedules, days: { ...plan.days, [String(day)]: { ...dayPlan, tasks } } };
}

/**
 * «تخطَّ اليوم»: not today. Nothing is recorded as done, revised or covered, and nothing is moved: the
 * page simply stays due (or uncovered) and is planned again on another day. Logged as a user adjustment.
 */
export function skipTask(plan: HifzPlanState, day: number, id: string, now: number): HifzPlanState {
  const dayPlan = plan.days[String(day)];
  const task = dayPlan?.tasks.find((t) => t.id === id);
  if (!dayPlan || !task || task.status !== "pending") return plan;
  const tasks = dayPlan.tasks.map((t) => (t.id === id ? { ...t, status: "skipped" as const } : t));
  return { ...plan, adjustments: adjust(plan, { kind: "skip", from: task.track, to: task.id, by: "user", reason: "user-skip" }, day, now), days: { ...plan.days, [String(day)]: { ...dayPlan, tasks } } };
}

/** Undoes a skip made today by mistake; its log entry is withdrawn. */
export function undoSkip(plan: HifzPlanState, day: number, id: string): HifzPlanState {
  const dayPlan = plan.days[String(day)];
  const task = dayPlan?.tasks.find((t) => t.id === id);
  if (!dayPlan || !task || task.status !== "skipped") return plan;
  const tasks = dayPlan.tasks.map((t) => (t.id === id ? { ...t, status: "pending" as const } : t));
  const adjustments = plan.adjustments.filter((a) => !(a.kind === "skip" && a.day === day && a.to === id));
  return { ...plan, adjustments, days: { ...plan.days, [String(day)]: { ...dayPlan, tasks } } };
}

/**
 * «أضف إلى يومي»: a registered page revised today beyond the plan. It counts (history and coverage) only
 * when the user rates it, and never moves the page's own schedule.
 */
export function addToToday(plan: HifzPlanState, ranges: readonly MemorizedRange[], day: number, page: number, now: number): HifzPlanState {
  const dayPlan = plan.days[String(day)];
  const entry = memorizedByPage(ranges).get(page);
  if (!dayPlan || !entry) return plan;
  // Not a page already waiting or already revised today.
  if (dayPlan.tasks.some((t) => (t.status === "pending" || t.status === "done") && t.pages.includes(page) && REVISION_SOURCE[t.track])) return plan;
  const task: Task = { id: taskId("old", day), track: "old", pages: [page], segments: entry.segments, minutes: REVIEW_MINUTES.stable, reason: "added-by-user", status: "pending", extra: "added" };
  return { ...plan, adjustments: adjust(plan, { kind: "add", from: null, to: page, by: "user", reason: "user-add" }, day, now), days: { ...plan.days, [String(day)]: { ...dayPlan, tasks: [...dayPlan.tasks, task] } } };
}

/** The daily revision program's settings (lib/hifzRevisionSettings.ts), each change logged. */
export function setRevision(plan: HifzPlanState, change: Partial<RevisionSettings>, today: number, now: number): HifzPlanState {
  const current = revisionSettings(plan.revision);
  let adjustments = plan.adjustments;
  const set: Partial<RevisionSettings> = { ...plan.revision };
  for (const k of Object.keys(change) as (keyof RevisionSettings)[]) {
    const to = change[k];
    if (to === undefined || to === current[k]) continue;
    (set as Record<string, unknown>)[k] = to;
    adjustments = [...adjustments, { at: now, day: today, kind: "revision", from: Number(current[k]), to: Number(to), by: "user", reason: `user-${k}` }];
  }
  if (adjustments === plan.adjustments) return plan;
  return { ...plan, revision: set, adjustments };
}

/**
 * The gentle-return offer after 14 days away (decision F): accepting pauses new memorization (resumable
 * at any time from «تعديل خطتي»); declining changes nothing. Either way it is not asked again today.
 */
export function answerReturnOffer(plan: HifzPlanState, accept: boolean, today: number, now: number): HifzPlanState {
  const base = accept ? setPaused(plan, true, today, now) : plan;
  return { ...base, returnOfferDay: today, adjustments: adjust(base, { kind: "return-offer", from: null, to: accept ? "accepted" : "declined", by: "user", reason: "user-return-offer" }, today, now) };
}

// ——— User controls ——————————————————————————————————————————————————————————————————————

function adjust(plan: HifzPlanState, a: Omit<Adjustment, "at" | "day">, today: number, now: number): Adjustment[] {
  return [...plan.adjustments, { ...a, at: now, day: today }];
}

export function setAmount(plan: HifzPlanState, to: number, today: number, now: number): HifzPlanState {
  if (Math.abs(to - plan.newAmount) < 1e-6) return plan;
  return { ...plan, newAmount: to, increaseOffered: false, adjustments: adjust(plan, { kind: "amount", from: plan.newAmount, to, by: "user", reason: to > plan.newAmount ? "user-increase" : "user-decrease" }, today, now) };
}
export function setPaused(plan: HifzPlanState, paused: boolean, today: number, now: number): HifzPlanState {
  if (plan.newPaused === paused) return plan;
  return { ...plan, newPaused: paused, adjustments: adjust(plan, { kind: paused ? "pause" : "resume", from: null, to: null, by: "user", reason: paused ? "user-pause" : "user-resume" }, today, now) };
}
export function setSettings(plan: HifzPlanState, change: Partial<PlanSettings>, today: number, now: number): HifzPlanState {
  if (!plan.settings) return plan;
  let adjustments = plan.adjustments;
  const kinds: Record<keyof PlanSettings, Adjustment["kind"]> = { dailyMinutes: "minutes", newDaysPerWeek: "days", targetMonths: "target", order: "order" };
  for (const k of Object.keys(change) as (keyof PlanSettings)[]) {
    const from = plan.settings[k];
    const to = change[k];
    if (JSON.stringify(from) !== JSON.stringify(to)) adjustments = [...adjustments, { at: now, day: today, kind: kinds[k], from: typeof from === "object" ? JSON.stringify(from) : (from ?? null), to: typeof to === "object" ? JSON.stringify(to) : (to ?? null), by: "user", reason: "user-setting" }];
  }
  return { ...plan, settings: { ...plan.settings, ...change }, adjustments };
}
export function acceptCycle(plan: HifzPlanState, days: number, today: number, now: number): HifzPlanState {
  if (plan.cycleDays === days) return plan;
  return { ...plan, cycleDays: days, adjustments: adjust(plan, { kind: "cycle", from: plan.cycleDays, to: days, by: "user", reason: "user-cycle" }, today, now) };
}
export function noteMethodChange(plan: HifzPlanState, from: HifzMethodId | null, to: HifzMethodId, today: number, now: number): HifzPlanState {
  return { ...plan, adjustments: adjust(plan, { kind: "method", from, to, by: "user", reason: "user-method" }, today, now) };
}

/** Starts the plan from the setup answers. Records and history are untouched. */
export function startPlan(plan: HifzPlanState, settings: PlanSettings, method: HifzMethodId, answers: Answers, capacity: number | null, now: number, ranges: readonly MemorizedRange[] = []): HifzPlanState {
  const need = planNumbers({ ...plan, settings, newAmount: 0, cycleDays: plan.cycleDays ?? defaultCycle(method) }, ranges, method);
  const revisionNeed = need.recentMinutesAvg + need.longMinutesAvg;
  const minutesPerPage = capacity ?? plan.capacity.minutesPerPage;
  const consolidateFirst = answers.wish === "consolidate" || answers.returnWish === "restore";
  return {
    ...plan,
    settings,
    setupDraft: {},
    capacity: capacity ? { minutesPerPage, source: "assessment", at: now } : plan.capacity,
    newAmount: initialAmount(settings, minutesPerPage, method, answers, revisionNeed),
    newPaused: consolidateFirst && settings.newDaysPerWeek > 0,
  };
}

// ——— The short setup conversation ————————————————————————————————————————————————————————

export type SetupQuestion = "minutes" | "days" | "target" | "order" | "assess";

/** Only what Phases 1–3 have not already told us. */
export function setupQuestions(answers: Answers, ranges: readonly MemorizedRange[]): SetupQuestion[] {
  const q: SetupQuestion[] = ["minutes"];
  if (!newPossible(answers, ranges)) return q;
  q.push("days", "target");
  if (!orderFromAnswers(answers, ranges)) q.push("order");
  q.push("assess");
  return q;
}

export function settingsFromDraft(draft: HifzPlanState["setupDraft"], answers: Answers, ranges: readonly MemorizedRange[]): PlanSettings {
  const possible = newPossible(answers, ranges);
  return {
    dailyMinutes: draft.dailyMinutes ?? 20,
    newDaysPerWeek: possible ? (draft.newDaysPerWeek ?? 5) : 0,
    targetMonths: possible ? (draft.targetMonths ?? null) : null,
    order: possible ? (orderFromAnswers(answers, ranges) ?? draft.order ?? { kind: "backward" }) : null,
  };
}

/** The most recent day plan's method, to notice (and record) a method change. */
export function lastPlannedMethod(plan: HifzPlanState): HifzMethodId | null {
  const keys = Object.keys(plan.days).map(Number).sort((a, b) => b - a);
  return keys.length ? plan.days[String(keys[0])].method : null;
}
