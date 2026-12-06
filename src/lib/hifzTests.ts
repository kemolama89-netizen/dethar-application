// «الحفظ والمراجعة», Phase 5 (2026-12-04): optional memorization tests and the user's own assessment.
//
// A test passage is ALWAYS a stretch of verses the user has registered as memorized (Phase 3), and
// never more: one surah's registered verses on one Mushaf page, so a partial surah stays partial and
// a passage that touches unregistered verses is cut back to the registered ones. The user recites on
// their own (no microphone, no recording), reveals the verified text (lib/quranText.ts, read at
// display time and never stored here), and chooses one of five self-assessment responses. A response
// is the user's own report, never a verification of accuracy.
//
// Everything is kept under its own key, apart from the Phase 1 answers, the Phase 2 method, the
// Phase 3 records and the Phase 4 plan. Sessions, items and observations are appended and never
// rewritten by a later test. Observations can be corrected or withdrawn by the user (withdrawn ones
// are kept, marked `removedAt`, so nothing is silently lost).
//
// How results reach the plan (lib/hifzPlanEngine.ts) is in `testSignalsForPlan` below: per page,
// bounded, and only from trends for anything that lightens revision. Test results are never written
// into a page's revision history (`UnitState.history`), so a test is not counted as a revision.
import { notifyHifzChanged } from "./hifzChanges";
import { uncovered } from "./hifzMemorized";
import type { MemorizedRange, Segment } from "./hifzMemorized";
import { memorizedByPage } from "./hifzPlanEngine";
import { segmentsPages, verseOnPage, withRecallDifficulties } from "./hifzPlanModel";
import type { HifzPlanState, UnitState } from "./hifzPlanModel";
import { revisionSettings } from "./hifzRevisionSettings";

export const HIFZ_TESTS_KEY = "dithar:hifz:tests:v1";

/** `daily-check`: one of the day's optional short recall checks in «خطتي» (D11, 2026-12-06). */
export type TestKind = "after-new" | "periodic" | "weekly" | "monthly" | "random" | "daily-check";
export const TEST_KINDS: readonly TestKind[] = ["after-new", "periodic", "weekly", "monthly", "random", "daily-check"];

/** The five responses, in the order shown. */
export type TestResponse = "recalled" | "hesitated" | "minor-mistakes" | "looked" | "not-recalled";
export const TEST_RESPONSES: readonly TestResponse[] = ["recalled", "hesitated", "minor-mistakes", "looked", "not-recalled"];
export const needsHelp = (r: TestResponse) => r === "looked" || r === "not-recalled";

/** Where the user says they struggled (optional, any number). */
export type WeakSpot = "start" | "middle" | "end" | "transition" | "forgot" | "similar" | "general";
export const WEAK_SPOTS: readonly WeakSpot[] = ["start", "middle", "end", "transition", "forgot", "similar", "general"];

/** Why a passage was chosen — shown in words, and kept for the record. */
export type SelectReason = "new" | "plan-due" | "needed-help" | "difficulty" | "not-tested-lately" | "steady" | "spread" | "random" | "daily-check";

export type TestItem = {
  id: string;
  surah: number;
  from: number;
  to: number;
  page: number;
  reason: SelectReason;
  status: "pending" | "completed" | "skipped";
  revealed: boolean;
  response?: TestResponse;
  /** The observation recorded for this item, if any (kept in `observations`). */
  observationId?: string;
  at?: number;
  /** Phase 4: the plan task covering this page today, when there was one. */
  planTaskId?: string;
};

export type TestSession = {
  id: string;
  kind: TestKind;
  day: number;
  startedAt: number;
  endedAt: number | null;
  /** The user ended the test before every passage was answered or skipped. */
  endedEarly: boolean;
  items: TestItem[];
};

export type Observation = {
  id: string;
  sessionId: string;
  itemId: string;
  surah: number;
  /** The verses the user pointed to — inside the tested passage, never the whole surah unless chosen. */
  from: number;
  to: number;
  spots: WeakSpot[];
  note?: string;
  at: number;
  updatedAt: number;
  removedAt?: number;
};

export type TestPrefs = { suggestions: boolean; weekly: boolean; monthly: boolean };

export type HifzTestsState = {
  sessions: TestSession[];
  observations: Observation[];
  prefs: TestPrefs;
  prefsHistory: { at: number; prefs: TestPrefs }[];
};

export const DEFAULT_PREFS: TestPrefs = { suggestions: true, weekly: true, monthly: true };
export const emptyTests = (): HifzTestsState => ({ sessions: [], observations: [], prefs: { ...DEFAULT_PREFS }, prefsHistory: [] });

/** How many passages each kind offers at most (a monthly test is broader, never the whole Qur'an). */
export const KIND_SIZE: Record<TestKind, number> = { "after-new": 3, periodic: 4, weekly: 5, monthly: 10, random: 1, "daily-check": 1 };
/** A passage tested within this many days is passed over unless nothing else is left. */
const RECENT_DAYS = 3;
const MAX_SESSIONS = 400;

// ——— Passages ————————————————————————————————————————————————————————————————————————————

export type Passage = Segment & { page: number };
export const passageKey = (p: { surah: number; from: number; to: number }) => `${p.surah}:${p.from}-${p.to}`;
/** The stable identity of a place for history: a surah on a page (a range edit keeps its history). */
export const placeKey = (p: { surah: number; page: number }) => `p${p.page}s${p.surah}`;

/** The registered parts of `seg` (the verses of `seg` that are in `ranges`). */
export function registeredParts(ranges: readonly Segment[], seg: Segment): Segment[] {
  const gaps = uncovered(ranges, seg);
  const out: Segment[] = [];
  let next = seg.from;
  for (const g of gaps) {
    if (g.from > next) out.push({ surah: seg.surah, from: next, to: g.from - 1 });
    next = g.to + 1;
  }
  if (next <= seg.to) out.push({ surah: seg.surah, from: next, to: seg.to });
  return out;
}

/** Every testable passage: one surah's registered verses on one Mushaf page. */
export function allPassages(ranges: readonly MemorizedRange[]): Passage[] {
  const out: Passage[] = [];
  for (const [page, e] of [...memorizedByPage(ranges)].sort((a, b) => a[0] - b[0])) {
    // Contiguous verses of the same surah on a page form one passage.
    const merged: Segment[] = [];
    for (const s of [...e.segments].sort((a, b) => a.surah - b.surah || a.from - b.from)) {
      const last = merged[merged.length - 1];
      if (last && last.surah === s.surah && s.from === last.to + 1) last.to = s.to;
      else merged.push({ ...s });
    }
    for (const s of merged) out.push({ ...s, page });
  }
  return out;
}

/** True when every verse of `p` is registered — the guard used before anything is shown. */
export function isRegistered(ranges: readonly Segment[], p: Segment): boolean {
  return uncovered(ranges, p).length === 0;
}

// ——— History per place ——————————————————————————————————————————————————————————————————

export type PlaceHistory = { key: string; surah: number; page: number; from: number; to: number; results: { day: number; at: number; response: TestResponse; kind: TestKind }[]; lastDay: number | null; lastSeenDay: number | null };

/** Completed results per place, oldest first. Skips count only as "seen" (for not repeating). */
export function historyByPlace(state: HifzTestsState): Map<string, PlaceHistory> {
  const out = new Map<string, PlaceHistory>();
  for (const s of state.sessions) {
    for (const it of s.items) {
      const k = placeKey(it);
      const h = out.get(k) ?? { key: k, surah: it.surah, page: it.page, from: it.from, to: it.to, results: [], lastDay: null, lastSeenDay: null };
      if (it.status !== "pending") h.lastSeenDay = Math.max(h.lastSeenDay ?? -Infinity, s.day);
      if (it.status === "completed" && it.response) {
        h.results.push({ day: s.day, at: it.at ?? s.startedAt, response: it.response, kind: s.kind });
        h.lastDay = Math.max(h.lastDay ?? -Infinity, s.day);
        h.from = it.from;
        h.to = it.to;
      }
      out.set(k, h);
    }
  }
  for (const h of out.values()) h.results.sort((a, b) => a.at - b.at);
  return out;
}

const openObservations = (state: HifzTestsState) => state.observations.filter((o) => !o.removedAt);

// ——— Choosing passages —————————————————————————————————————————————————————————————————————

type Ctx = { ranges: readonly MemorizedRange[]; tests: HifzTestsState; plan: HifzPlanState | null; today: number; rng?: () => number; exclude?: readonly string[] };
type Scored = Passage & { reason: SelectReason; score: number; weak: boolean; daysSince: number };

function score(ctx: Ctx): Scored[] {
  const hist = historyByPlace(ctx.tests);
  const obs = openObservations(ctx.tests);
  const exclude = new Set(ctx.exclude ?? []);
  return allPassages(ctx.ranges)
    .filter((p) => !exclude.has(placeKey(p)))
    .map((p) => {
      const h = hist.get(placeKey(p));
      const unit: UnitState | undefined = ctx.plan?.units[`p${p.page}`];
      const last = h?.results.at(-1)?.response;
      const lastSeen = h?.lastSeenDay ?? null;
      const daysSince = lastSeen === null ? Infinity : ctx.today - lastSeen;
      const hasObs = obs.some((o) => o.surah === p.surah && o.to >= p.from && o.from <= p.to);
      const due = !!unit && unit.due <= ctx.today;
      const difficulty = unit?.difficulty ?? 0;
      let s = 0;
      let reason: SelectReason = "steady";
      const bump = (n: number, r: SelectReason) => {
        s += n;
        if (n >= 2.5 && reason === "steady") reason = r;
      };
      if (last && needsHelp(last)) bump(4, "needed-help");
      else if (last === "hesitated" || last === "minor-mistakes") bump(2.5, "difficulty");
      if (hasObs) bump(2.5, "difficulty");
      if (difficulty > 0) bump(Math.min(4, difficulty * 1.5), "difficulty");
      if (due) bump(3, "plan-due");
      bump(daysSince === Infinity ? 3 : Math.min(3, daysSince / 10), "not-tested-lately");
      if (daysSince < RECENT_DAYS) s -= 10;
      const weak = (!!last && last !== "recalled") || hasObs || difficulty >= 1;
      return { ...p, reason, score: s, weak, daysSince };
    });
}

const byPage = (a: Passage, b: Passage) => a.page - b.page || a.surah - b.surah || a.from - b.from;

/**
 * The passages for a test of `kind`. Only registered verses; recently tested places are passed over
 * while anything else is left; weak AND steady passages both appear (never only weak ones).
 */
export function selectPassages(kind: TestKind, ctx: Ctx): { passage: Passage; reason: SelectReason }[] {
  const n = KIND_SIZE[kind];
  if (kind === "after-new") return afterNewPassages(ctx).slice(0, n).map((p) => ({ passage: p, reason: "new" as const }));
  if (kind === "daily-check") {
    // The next of today's checks not done yet (D11).
    const next = dailyChecks(ctx, checksPerDayOf(ctx.plan)).find((c) => !c.done);
    return next ? [{ passage: next.passage, reason: "daily-check" as const }] : [];
  }
  const all = score(ctx);
  if (!all.length) return [];
  const fresh = all.filter((p) => p.daysSince >= RECENT_DAYS);
  const pool = fresh.length ? fresh : all;
  const pick = (ps: Scored[], reasonOverride?: SelectReason) => ps.map((p) => ({ passage: { surah: p.surah, from: p.from, to: p.to, page: p.page }, reason: reasonOverride ?? p.reason }));

  if (kind === "random") {
    const rng = ctx.rng ?? Math.random;
    const p = pool[Math.floor(rng() * pool.length) % pool.length];
    return pick([p], "random");
  }
  if (kind === "periodic") {
    // Mostly what needs it (plan-due, help needed, difficulty, not tested lately) — and at least one
    // steady passage, so the test also confirms what is going well.
    const ranked = [...pool].sort((a, b) => b.score - a.score || byPage(a, b));
    const weakFirst = ranked.slice(0, Math.max(1, n - 1));
    const steady = ranked.filter((p) => !p.weak && !weakFirst.includes(p)).sort((a, b) => b.daysSince - a.daysSince || byPage(a, b));
    const chosen = steady.length ? [...weakFirst, steady[0]] : ranked.slice(0, n);
    return pick(chosen.slice(0, n).sort(byPage));
  }
  // Weekly and monthly: spread across the memorized pages (one from each stretch), preferring the
  // passage in each stretch that has waited longest, with a little weight for difficulty.
  const sorted = [...pool].sort(byPage);
  const buckets = Math.min(n, sorted.length);
  const chosen: Scored[] = [];
  for (let b = 0; b < buckets; b++) {
    const part = sorted.slice(Math.floor((b * sorted.length) / buckets), Math.floor(((b + 1) * sorted.length) / buckets));
    const best = [...part].sort((x, y) => (y.daysSince === x.daysSince ? y.score - x.score : y.daysSince - x.daysSince) || byPage(x, y))[0];
    if (best) chosen.push(best);
  }
  return pick(chosen, undefined).map((c, i) => ({ ...c, reason: chosen[i].weak ? chosen[i].reason : "spread" }));
}

// ——— D11: the day's optional short recall checks (2026-12-06) ————————————————————————————————————
//
// DITHAR's addition (decision D11), never the author's: up to `checksPerDay` (0–3, the user's choice in
// «خطتي»; 0 turns them off) single-passage checks a day, each on a different page, chosen like the other
// tests (what needs it first, never only weak passages). Optional: nothing is counted against the user, a
// check is never a revision portion (D1), and a day is never "unfinished" because of them. Checks done
// today stay in the list, so the day never offers more than the chosen number.

const REVISION_TRACKS = ["recent", "old", "near", "far", "weak"];

/** The user's chosen number of daily checks (0–3); D11's default is 3. */
export const checksPerDayOf = (plan: HifzPlanState | null) => revisionSettings(plan?.revision).checksPerDay;

/** Today's checks: those already done today (or skipped), then the next ones, `count` in all. */
export function dailyChecks(ctx: Ctx, count: number): { passage: Passage; done: boolean }[] {
  if (count <= 0) return [];
  const done: Passage[] = [];
  for (const s of ctx.tests.sessions) {
    if (s.kind !== "daily-check" || s.day !== ctx.today) continue;
    for (const i of s.items) if (i.status !== "pending" && !done.some((d) => placeKey(d) === placeKey(i))) done.push({ surah: i.surah, from: i.from, to: i.to, page: i.page });
  }
  const out = done.slice(0, count).map((passage) => ({ passage, done: true }));
  // Pages being revised in today's plan come last: a check is more useful elsewhere.
  const revisedToday = new Set((ctx.plan?.days[String(ctx.today)]?.tasks ?? []).filter((t) => REVISION_TRACKS.includes(t.track)).flatMap((t) => t.pages));
  const taken = new Set(out.map((c) => c.passage.page));
  const ranked = score({ ...ctx, exclude: [...(ctx.exclude ?? []), ...done.map(placeKey)] }).sort((a, b) => Number(revisedToday.has(a.page)) - Number(revisedToday.has(b.page)) || b.score - a.score || byPage(a, b));
  for (const p of ranked) {
    if (out.length >= count) break;
    if (taken.has(p.page)) continue;
    taken.add(p.page);
    out.push({ passage: { surah: p.surah, from: p.from, to: p.to, page: p.page }, done: false });
  }
  return out;
}

/** Starts one of today's checks, chosen by its place in «خطتي». Null when it isn't one of them. */
export function startDailyCheck(tests: HifzTestsState, place: string, ctx: Omit<Ctx, "tests">, now: number): { tests: HifzTestsState; session: TestSession | null } {
  const check = dailyChecks({ ...ctx, tests }, checksPerDayOf(ctx.plan)).find((c) => !c.done && placeKey(c.passage) === place);
  if (!check) return { tests, session: null };
  const link = planTaskFor(ctx.plan, ctx.today, check.passage.page);
  const session: TestSession = {
    id: newId("t", now),
    kind: "daily-check",
    day: ctx.today,
    startedAt: now,
    endedAt: null,
    endedEarly: false,
    items: [{ id: newId("i", now), ...check.passage, reason: "daily-check", status: "pending", revealed: false, ...(link ? { planTaskId: link } : {}) }],
  };
  return { tests: { ...tests, sessions: [...tests.sessions, session].slice(-MAX_SESSIONS) }, session };
}

/** Recently memorized passages (the plan's new sessions of the last 7 days), clipped to what is registered. */
export function afterNewPassages(ctx: Ctx): Passage[] {
  const sessions = (ctx.plan?.newSessions ?? []).filter((s) => s.day > ctx.today - 7 && s.outcome !== "failed");
  const out: Passage[] = [];
  const seen = new Set<string>();
  const exclude = new Set(ctx.exclude ?? []);
  for (const s of [...sessions].reverse()) {
    for (const seg of s.segments) {
      for (const part of registeredParts(ctx.ranges, seg)) {
        // Split at page boundaries, so each passage is one page's verses.
        let start = part.from;
        let page = verseOnPage(part.surah, part.from);
        const flush = (end: number) => {
          const p = { surah: part.surah, from: start, to: end, page };
          if (!seen.has(passageKey(p)) && !exclude.has(placeKey(p))) out.push(p);
          seen.add(passageKey(p));
        };
        for (let a = part.from + 1; a <= part.to; a++) {
          const pg = verseOnPage(part.surah, a);
          if (pg !== page) {
            flush(a - 1);
            start = a;
            page = pg;
          }
        }
        flush(part.to);
      }
    }
  }
  return out;
}

// ——— Sessions ——————————————————————————————————————————————————————————————————————————————

let seq = 0;
const newId = (prefix: string, now: number) => `${prefix}${now.toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** The plan task covering a page today (Phase 4), for the link kept on the item. */
function planTaskFor(plan: HifzPlanState | null, today: number, page: number): string | undefined {
  return plan?.days[String(today)]?.tasks.find((t) => t.pages.includes(page) && t.track !== "reading")?.id;
}

export function startSession(tests: HifzTestsState, kind: TestKind, ctx: Omit<Ctx, "tests">, now: number): { tests: HifzTestsState; session: TestSession | null } {
  const chosen = selectPassages(kind, { ...ctx, tests });
  if (!chosen.length) return { tests, session: null };
  const session: TestSession = {
    id: newId("t", now),
    kind,
    day: ctx.today,
    startedAt: now,
    endedAt: null,
    endedEarly: false,
    items: chosen.map(({ passage, reason }) => {
      const link = planTaskFor(ctx.plan, ctx.today, passage.page);
      return { id: newId("i", now), surah: passage.surah, from: passage.from, to: passage.to, page: passage.page, reason, status: "pending", revealed: false, ...(link ? { planTaskId: link } : {}) };
    }),
  };
  return { tests: { ...tests, sessions: [...tests.sessions, session].slice(-MAX_SESSIONS) }, session };
}

const mapSession = (tests: HifzTestsState, id: string, f: (s: TestSession) => TestSession): HifzTestsState => ({ ...tests, sessions: tests.sessions.map((s) => (s.id === id ? f(s) : s)) });
const mapItem = (s: TestSession, itemId: string, f: (i: TestItem) => TestItem): TestSession => ({ ...s, items: s.items.map((i) => (i.id === itemId ? f(i) : i)) });

export function revealItem(tests: HifzTestsState, sessionId: string, itemId: string): HifzTestsState {
  return mapSession(tests, sessionId, (s) => mapItem(s, itemId, (i) => (i.status === "pending" ? { ...i, revealed: true } : i)));
}

/** Saves the user's response. Only after the text was revealed, and only once per item. */
export function answerItem(tests: HifzTestsState, sessionId: string, itemId: string, response: TestResponse, now: number): HifzTestsState {
  if (!TEST_RESPONSES.includes(response)) return tests;
  return mapSession(tests, sessionId, (s) => mapItem(s, itemId, (i) => (i.status === "pending" && i.revealed ? { ...i, status: "completed", response, at: now } : i)));
}

/** «تخطَّ»: no penalty, no response, and the place is not counted as tested. */
export function skipItem(tests: HifzTestsState, sessionId: string, itemId: string, now: number): HifzTestsState {
  return mapSession(tests, sessionId, (s) => mapItem(s, itemId, (i) => (i.status === "pending" ? { ...i, status: "skipped", at: now } : i)));
}

/** A random test's «مقطع آخر»: the skipped one is set aside and another drawn (none repeated in the session). */
export function drawAnother(tests: HifzTestsState, sessionId: string, ctx: Omit<Ctx, "tests">, now: number): HifzTestsState {
  const session = tests.sessions.find((s) => s.id === sessionId);
  if (!session) return tests;
  const exclude = [...(ctx.exclude ?? []), ...session.items.map((i) => placeKey(i))];
  const next = selectPassages(session.kind === "random" ? "random" : session.kind, { ...ctx, tests, exclude })[0];
  if (!next) return tests;
  const link = planTaskFor(ctx.plan, ctx.today, next.passage.page);
  const item: TestItem = { id: newId("i", now), ...next.passage, reason: next.reason, status: "pending", revealed: false, ...(link ? { planTaskId: link } : {}) };
  return mapSession(tests, sessionId, (s) => ({ ...s, items: [...s.items, item] }));
}

/** Ends a session (finished, or stopped early — pending items simply stay unanswered, no penalty). */
export function endSession(tests: HifzTestsState, sessionId: string, now: number): HifzTestsState {
  return mapSession(tests, sessionId, (s) => (s.endedAt !== null ? s : { ...s, endedAt: now, endedEarly: s.items.some((i) => i.status === "pending") }));
}

// ——— Observations ——————————————————————————————————————————————————————————————————————————

export type ObservationInput = { from: number; to: number; spots: WeakSpot[]; note?: string };

/** Records (or replaces) the observation for one answered item. The range must lie inside the passage. */
export function recordObservation(tests: HifzTestsState, sessionId: string, itemId: string, input: ObservationInput, now: number): HifzTestsState {
  const session = tests.sessions.find((s) => s.id === sessionId);
  const item = session?.items.find((i) => i.id === itemId);
  if (!session || !item || item.status !== "completed") return tests;
  const spots = input.spots.filter((x, k, a) => WEAK_SPOTS.includes(x) && a.indexOf(x) === k);
  const note = input.note?.trim().slice(0, 300) || undefined;
  if (!spots.length && !note) return tests;
  const from = Math.max(item.from, Math.min(input.from, input.to));
  const to = Math.min(item.to, Math.max(input.from, input.to));
  if (from > to) return tests;
  if (item.observationId) return editObservation(tests, item.observationId, { from, to, spots, note }, now);
  const obs: Observation = { id: newId("o", now), sessionId, itemId, surah: item.surah, from, to, spots, ...(note ? { note } : {}), at: now, updatedAt: now };
  return { ...mapSession(tests, sessionId, (s) => mapItem(s, itemId, (i) => ({ ...i, observationId: obs.id }))), observations: [...tests.observations, obs] };
}

/** The user corrects an observation. Its verses stay inside the passage it was recorded on. */
export function editObservation(tests: HifzTestsState, id: string, input: Partial<ObservationInput>, now: number): HifzTestsState {
  const o = tests.observations.find((x) => x.id === id);
  if (!o) return tests;
  const item = tests.sessions.find((s) => s.id === o.sessionId)?.items.find((i) => i.id === o.itemId);
  const lo = item?.from ?? o.from;
  const hi = item?.to ?? o.to;
  const from = Math.max(lo, Math.min(input.from ?? o.from, input.to ?? o.to));
  const to = Math.min(hi, Math.max(input.from ?? o.from, input.to ?? o.to));
  if (from > to) return tests;
  const spots = (input.spots ?? o.spots).filter((x, k, a) => WEAK_SPOTS.includes(x) && a.indexOf(x) === k);
  const note = input.note === undefined ? o.note : input.note.trim().slice(0, 300) || undefined;
  const next: Observation = { ...o, from, to, spots, updatedAt: now };
  if (note) next.note = note;
  else delete next.note;
  return { ...tests, observations: tests.observations.map((x) => (x.id === id ? next : x)) };
}

/** «احذف الملاحظة»: withdrawn by the user — hidden and no longer used, but kept in storage. */
export function removeObservation(tests: HifzTestsState, id: string, now: number): HifzTestsState {
  return { ...tests, observations: tests.observations.map((x) => (x.id === id && !x.removedAt ? { ...x, removedAt: now } : x)) };
}

export function setPrefs(tests: HifzTestsState, change: Partial<TestPrefs>, now: number): HifzTestsState {
  const prefs = { ...tests.prefs, ...change };
  if (JSON.stringify(prefs) === JSON.stringify(tests.prefs)) return tests;
  return { ...tests, prefs, prefsHistory: [...tests.prefsHistory, { at: now, prefs }].slice(-50) };
}

// ——— Suggestions (shown quietly on screen; never notifications) ————————————————————————————

export type Suggestion = "after-new" | "weekly" | "monthly" | null;

export function suggestion(tests: HifzTestsState, ranges: readonly MemorizedRange[], plan: HifzPlanState | null, today: number): Suggestion {
  if (!tests.prefs.suggestions || allPassages(ranges).length === 0) return null;
  const lastOf = (k: TestKind) => Math.max(-Infinity, ...tests.sessions.filter((s) => s.kind === k && s.items.some((i) => i.status === "completed")).map((s) => s.day));
  const newToday = (plan?.newSessions ?? []).some((s) => s.day === today && s.outcome !== "failed");
  if (newToday && lastOf("after-new") < today && afterNewPassages({ ranges, tests, plan, today }).length) return "after-new";
  const first = tests.sessions.length ? Math.min(...tests.sessions.map((s) => s.day)) : today;
  if (tests.prefs.monthly && today - Math.max(lastOf("monthly"), first) >= 30) return "monthly";
  if (tests.prefs.weekly && today - Math.max(lastOf("weekly"), lastOf("monthly"), first - 7) >= 7) return "weekly";
  return null;
}

// ——— Progress (all user-reported) ————————————————————————————————————————————————————————————

export type PlaceSummary = PlaceHistory & { state: "confident" | "attention" | "mixed"; first: TestResponse; latest: TestResponse };

/**
 * Places grouped by what the user reported: «confident» = the last two results without help or
 * mistakes (one good test is not enough); «attention» = the latest needed help or had mistakes, or two
 * of the last three were not «دون مساعدة», or an open observation remains.
 */
export function progress(tests: HifzTestsState): { places: PlaceSummary[]; confident: PlaceSummary[]; attention: PlaceSummary[]; testedCount: number; completedCount: number } {
  const obs = openObservations(tests);
  const places: PlaceSummary[] = [];
  for (const h of historyByPlace(tests).values()) {
    if (!h.results.length) continue;
    const rs = h.results.map((r) => r.response);
    const last3 = rs.slice(-3);
    const latest = rs[rs.length - 1];
    const hasObs = obs.some((o) => o.surah === h.surah && o.to >= h.from && o.from <= h.to);
    const confident = rs.length >= 2 && rs.slice(-2).every((r) => r === "recalled") && !hasObs;
    const attention = needsHelp(latest) || latest === "minor-mistakes" || last3.filter((r) => r !== "recalled").length >= 2 || hasObs;
    places.push({ ...h, state: confident ? "confident" : attention ? "attention" : "mixed", first: rs[0], latest });
  }
  places.sort((a, b) => a.page - b.page || a.surah - b.surah);
  const completedCount = tests.sessions.reduce((n, s) => n + s.items.filter((i) => i.status === "completed").length, 0);
  return { places, confident: places.filter((p) => p.state === "confident"), attention: places.filter((p) => p.state === "attention"), testedCount: places.length, completedCount };
}

// ——— Phase 4: what the results tell the plan ——————————————————————————————————————————————————

export type TestSignal = { page: number; effect: "priority-up" | "priority-down"; difficulty: number; reason: "needed-help" | "mistakes" | "repeated-hesitation" | "steady-confident" };

/**
 * Per page, from the user's test results on that page (all passages on it). A result is a signal, never
 * a date change (user decision 8, 2026-12-06: no schedule change from one assessment):
 * · «احتجت إلى النظر» / «لم أتمكن»: the page moves up the queue (difficulty +1, +1.5 for «لم أتمكن»), and
 *   the result counts toward the weak queue's 2 difficult results in 14 days (`newDifficultResults`).
 * · «كانت هناك أخطاء بسيطة»: a little higher in the queue (+0.5).
 * · «ترددت ثم أكملت» twice in the last three results: a little higher in the queue (+0.5).
 * · «دون مساعدة» on each of the last three results, on at least two different days: a little lower in
 *   the queue (difficulty eases by 0.5). Never "mastered", never a longer interval from tests alone.
 * Only results newer than `since` count, so a result is applied once.
 */
export function testSignalsForPlan(tests: HifzTestsState, _today: number, since: number): TestSignal[] {
  const byPageResults = new Map<number, { day: number; at: number; response: TestResponse }[]>();
  for (const h of historyByPlace(tests).values()) {
    const list = byPageResults.get(h.page) ?? [];
    list.push(...h.results);
    byPageResults.set(h.page, list);
  }
  const out: TestSignal[] = [];
  for (const [page, list] of byPageResults) {
    list.sort((a, b) => a.at - b.at);
    const latest = list[list.length - 1];
    if (!latest || latest.at <= since) continue;
    const last3 = list.slice(-3).map((r) => r.response);
    if (needsHelp(latest.response)) out.push({ page, effect: "priority-up", difficulty: latest.response === "not-recalled" ? 1.5 : 1, reason: "needed-help" });
    else if (latest.response === "minor-mistakes") out.push({ page, effect: "priority-up", difficulty: 0.5, reason: "mistakes" });
    else if (latest.response === "hesitated" && last3.filter((r) => r === "hesitated").length >= 2) out.push({ page, effect: "priority-up", difficulty: 0.5, reason: "repeated-hesitation" });
    else if (list.length >= 3 && last3.every((r) => r === "recalled") && new Set(list.slice(-3).map((r) => r.day)).size >= 2) out.push({ page, effect: "priority-down", difficulty: -0.5, reason: "steady-confident" });
  }
  return out.sort((a, b) => a.page - b.page);
}

/** Every result newer than `since` that needed help («احتجت إلى النظر» / «لم أتمكن»), by page: its day. */
export function newDifficultResults(tests: HifzTestsState, since: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const h of historyByPlace(tests).values()) {
    for (const r of h.results) {
      if (r.at <= since || !needsHelp(r.response)) continue;
      out.set(h.page, [...(out.get(h.page) ?? []), r.day]);
    }
  }
  return out;
}

/** After-new tests: two of the last three needed help → suggest (never force) a lighter new amount. */
export function newMemorizationStruggle(tests: HifzTestsState, since: number): boolean {
  const results = tests.sessions
    .filter((s) => s.kind === "after-new")
    .flatMap((s) => s.items.filter((i) => i.status === "completed" && i.response && (i.at ?? 0) > since).map((i) => ({ at: i.at!, r: i.response! })))
    .sort((a, b) => a.at - b.at)
    .slice(-3);
  return results.length >= 3 && results.filter((x) => needsHelp(x.r)).length >= 2;
}

/** The pages a passage covers (for links to the plan). */
export const passagePages = (p: Segment) => segmentsPages([p]);

// ——— Storage ———————————————————————————————————————————————————————————————————————————————

const isKind = (v: unknown): v is TestKind => typeof v === "string" && (TEST_KINDS as readonly string[]).includes(v);
const isResponse = (v: unknown): v is TestResponse => typeof v === "string" && (TEST_RESPONSES as readonly string[]).includes(v);
const isSpot = (v: unknown): v is WeakSpot => typeof v === "string" && (WEAK_SPOTS as readonly string[]).includes(v);
const int = (v: unknown) => Number.isInteger(v);

export function loadHifzTests(): HifzTestsState {
  try {
    const raw = localStorage.getItem(HIFZ_TESTS_KEY);
    if (!raw) return emptyTests();
    const p = JSON.parse(raw) as Partial<HifzTestsState> | null;
    if (!p || typeof p !== "object") return emptyTests();
    const sessions: TestSession[] = (Array.isArray(p.sessions) ? p.sessions : [])
      .filter((s) => s && typeof s.id === "string" && isKind(s.kind) && int(s.day) && Array.isArray(s.items))
      .map((s) => ({
        ...s,
        endedAt: typeof s.endedAt === "number" ? s.endedAt : null,
        endedEarly: !!s.endedEarly,
        items: s.items.filter((i) => i && typeof i.id === "string" && int(i.surah) && int(i.from) && int(i.to) && i.to >= i.from && (i.response === undefined || isResponse(i.response))),
      }));
    const observations: Observation[] = (Array.isArray(p.observations) ? p.observations : []).filter((o) => o && typeof o.id === "string" && int(o.surah) && int(o.from) && int(o.to) && Array.isArray(o.spots)).map((o) => ({ ...o, spots: o.spots.filter(isSpot) }));
    const prefs = { ...DEFAULT_PREFS, ...(p.prefs && typeof p.prefs === "object" ? p.prefs : {}) };
    return { sessions, observations, prefs, prefsHistory: Array.isArray(p.prefsHistory) ? p.prefsHistory : [] };
  } catch {
    return emptyTests();
  }
}

export function saveHifzTests(state: HifzTestsState): HifzTestsState {
  try {
    localStorage.setItem(HIFZ_TESTS_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the results still hold for this session.
  }
  // A result can move a page up the queue or into the weak queue (applyTestResults): the daily reminder re-prepares.
  notifyHifzChanged();
  return state;
}

// ——— Applying results to the plan ——————————————————————————————————————————————————————————————

const MAX_TEST_EFFECTS = 300;

/**
 * Passes new test results to the Phase 4 plan: per page only (`testSignalsForPlan`). A result is a
 * signal (user decision 8, 2026-12-06): it moves the page up or down the queue and, when it needed help,
 * counts toward the weak queue's 2 difficult results in 14 days (`recallDifficulties`). It never changes
 * a due date, never rewrites today's plan and never touches the page's own revision history; what
 * changed is logged in `testEffects` (dueFrom = dueTo). Repeated difficulty in after-new tests only
 * OFFERS a lighter amount.
 */
export function applyTestResults(plan: HifzPlanState, tests: HifzTestsState, today: number, now: number): HifzPlanState {
  const since = plan.testsAppliedAt ?? 0;
  const signals = testSignalsForPlan(tests, today, since);
  const units = { ...plan.units };
  const effects = [...(plan.testEffects ?? [])];
  const reschedules = [...plan.reschedules];
  for (const sig of signals) {
    const k = `p${sig.page}`;
    const u = units[k];
    if (!u) continue;
    const difficulty = Math.max(0, Math.min(6, u.difficulty + sig.difficulty));
    units[k] = { ...u, difficulty };
    effects.push({ at: now, day: today, page: sig.page, reason: sig.reason, difficulty: sig.difficulty, dueFrom: u.due, dueTo: u.due });
  }
  for (const [page, days] of newDifficultResults(tests, since)) {
    const k = `p${page}`;
    const u = units[k];
    if (!u) continue;
    units[k] = withRecallDifficulties(u, days.map((day) => ({ day, source: "test" as const })));
  }
  let lastAmountAt = 0;
  for (const a of plan.adjustments) if (a.kind === "amount") lastAmountAt = Math.max(lastAmountAt, a.at);
  const offer = !!plan.settings && plan.settings.newDaysPerWeek > 0 && !plan.newPaused && newMemorizationStruggle(tests, Math.max(lastAmountAt, plan.decreaseDeclinedAt ?? 0));
  const latest = Math.max(since, ...tests.sessions.flatMap((s) => s.items.map((i) => i.at ?? 0)));
  return { ...plan, units, reschedules, testEffects: effects.slice(-MAX_TEST_EFFECTS), testsAppliedAt: latest, decreaseOffered: offer || (plan.decreaseOffered ?? false) };
}
