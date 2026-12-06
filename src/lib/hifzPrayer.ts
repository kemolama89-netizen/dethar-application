// «صلاتك من محفوظك» (Phase 6, 2026-12-06; the user's approved requirements, answers 1–7):
// an optional suggestion of ONE passage the user has registered in «محفوظي», to recite in prayer if they
// wish. It is never presented as an obligation nor as a condition of a valid prayer, sends no notification
// and has no link to prayer times or the adhan.
//
//  - Passages come only from registered verses (the Phase 3 map is authoritative): a whole surah when all
//    of it is registered, otherwise each run of consecutive registered verses, within one surah. Never an
//    unregistered verse; no length limit; nothing about which rak'ah.
//  - Modes: in order (Mushaf order, continuing after the last passage recited), random, and "what needs
//    care" (weaker or least recently revised — DITHAR's own ranking, described in `rankByCare`).
//  - After reciting: «قرأته من حفظي بسهولة» records an additional recall; «تردّدت أو احتجت إلى تصحيح»
//    records it with a difficulty signal; «لم أقرأه» records nothing.
//  - What it records lives in its own store (`dithar:hifz:prayer:v1`). It is NOT a revision: it never
//    reaches the coverage round, never moves or replaces a scheduled revision, never changes a
//    memorization status. Its only effect on the plan (`applyPrayerResults`) is the difficulty signal:
//    the pages move up the queue a little, and the signal counts toward the weak queue's 2 difficult
//    results in 14 days (user decision 8: no major change from one session).
//  - No Qur'an text is stored, only verse references.
import type { HifzStatus, MemorizedRange } from "./hifzMemorized";
import { notifyHifzChanged } from "./hifzChanges";
import { segmentsPages, withRecallDifficulties } from "./hifzPlanModel";
import type { HifzPlanState } from "./hifzPlanModel";
import { SURAH_META } from "./quranMeta";

export const HIFZ_PRAYER_KEY = "dithar:hifz:prayer:v1";

export type PrayerMode = "sequential" | "random" | "care";
export const PRAYER_MODES: readonly PrayerMode[] = ["sequential", "random", "care"];

/** What the user reports after reciting. «لم أقرأه» is not stored at all. */
export type PrayerResult = "easy" | "hesitated";

export type PrayerPassage = { surah: number; from: number; to: number; whole: boolean; status: HifzStatus };

export type PrayerEvent = { id: string; at: number; day: number; surah: number; from: number; to: number; result: PrayerResult };

export type HifzPrayerState = {
  /** The card in «الحفظ والمراجعة» is shown (the user can hide it). */
  enabled: boolean;
  mode: PrayerMode;
  /** The last passage recited ("surah:from-to"), so "in order" continues after it. */
  lastKey: string | null;
  /** The passage on screen, so coming back after the prayer the same day shows it again. */
  shown: { key: string; day: number } | null;
  events: PrayerEvent[];
};

export const DEFAULT_PRAYER: HifzPrayerState = { enabled: true, mode: "sequential", lastKey: null, shown: null, events: [] };
const MAX_EVENTS = 400;

export const prayerKey = (p: { surah: number; from: number; to: number }) => `${p.surah}:${p.from}-${p.to}`;

// ——— The passages ——————————————————————————————————————————————————————————————————————————

const RANK: Record<HifzStatus, number> = { "needs-review": 0, new: 1, consolidating: 2, good: 3 };

/**
 * The user's registered memorization as passages, in Mushaf order: a whole surah when every verse of it
 * is registered, otherwise each run of consecutive registered verses within one surah. The most cautious
 * status of the verses involved is kept, for "what needs care".
 */
export function prayerPassages(ranges: readonly MemorizedRange[]): PrayerPassage[] {
  const bySurah = new Map<number, { from: number; to: number; status: HifzStatus }[]>();
  for (const r of ranges) {
    if (!Number.isInteger(r.surah) || r.from > r.to) continue;
    bySurah.set(r.surah, [...(bySurah.get(r.surah) ?? []), { from: r.from, to: r.to, status: r.status }]);
  }
  const out: PrayerPassage[] = [];
  for (const surah of [...bySurah.keys()].sort((a, b) => a - b)) {
    const parts = bySurah.get(surah)!.sort((a, b) => a.from - b.from);
    const runs: { from: number; to: number; status: HifzStatus }[] = [];
    for (const p of parts) {
      const last = runs[runs.length - 1];
      if (last && p.from <= last.to + 1) {
        last.to = Math.max(last.to, p.to);
        if (RANK[p.status] < RANK[last.status]) last.status = p.status;
      } else runs.push({ ...p });
    }
    const count = SURAH_META[surah - 1]?.ayahCount ?? 0;
    for (const r of runs) out.push({ surah, from: r.from, to: r.to, status: r.status, whole: r.from === 1 && r.to === count });
  }
  return out;
}

/** The plan pages a passage's verses are on. */
export const passagePagesOf = (p: { surah: number; from: number; to: number }) => segmentsPages([{ surah: p.surah, from: p.from, to: p.to }]);

// ——— Suggesting ————————————————————————————————————————————————————————————————————————————

export type SuggestCtx = { ranges: readonly MemorizedRange[]; plan: HifzPlanState | null; today: number; rng?: () => number };

/**
 * "What needs care" (DITHAR's ranking, not a religious rule): passages whose pages the plan finds harder
 * (difficulty), those marked «يحتاج مراجعة», those recited with hesitation in the last 14 days, and those
 * longest since they were last revised or recited, first. Ties keep Mushaf order.
 */
export function rankByCare(passages: readonly PrayerPassage[], state: HifzPrayerState, ctx: SuggestCtx): PrayerPassage[] {
  const scored = passages.map((p, i) => {
    const units = passagePagesOf(p).map((pg) => ctx.plan?.units[`p${pg}`]).filter((u) => !!u);
    const difficulty = Math.min(6, Math.max(0, ...units.map((u) => u!.difficulty)));
    const mine = state.events.filter((e) => e.surah === p.surah && e.to >= p.from && e.from <= p.to);
    const hesitations = mine.filter((e) => e.result === "hesitated" && e.day > ctx.today - 14).length;
    const touched = Math.max(-Infinity, ...units.map((u) => u!.lastReviewed ?? -Infinity), ...mine.map((e) => e.day));
    const waited = touched === -Infinity ? 4 : Math.min(4, (ctx.today - touched) / 7);
    const score = difficulty * 1.5 + (p.status === "needs-review" ? 4 : 0) + hesitations * 3 + waited;
    return { p, i, score };
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.p);
}

/**
 * The passages to offer, in the order "suggest another" walks them: the first is today's suggestion.
 * Only registered passages; empty when nothing is registered.
 */
export function suggestionOrder(state: HifzPrayerState, ctx: SuggestCtx): PrayerPassage[] {
  const all = prayerPassages(ctx.ranges);
  if (all.length < 2) return all;
  if (state.mode === "care") return rankByCare(all, state, ctx);
  if (state.mode === "random") {
    const rng = ctx.rng ?? Math.random;
    const pool = all.filter((p) => prayerKey(p) !== state.lastKey);
    const order = [...pool];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return [...order, ...all.filter((p) => prayerKey(p) === state.lastKey)];
  }
  // In order: the passage after the last one recited (by position in the Mushaf), wrapping round.
  const last = state.lastKey ? parseKey(state.lastKey) : null;
  const at = last ? all.findIndex((p) => p.surah > last.surah || (p.surah === last.surah && p.from > last.from)) : 0;
  const start = at < 0 ? 0 : at;
  return [...all.slice(start), ...all.slice(0, start)];
}

function parseKey(key: string): { surah: number; from: number; to: number } | null {
  const m = /^(\d+):(\d+)-(\d+)$/.exec(key);
  return m ? { surah: Number(m[1]), from: Number(m[2]), to: Number(m[3]) } : null;
}

// ——— Recording —————————————————————————————————————————————————————————————————————————————

let seq = 0;
const newId = (now: number) => `r${now.toString(36)}${(seq++).toString(36)}`;

/**
 * What the user reported after reciting. `null` («لم أقرأه») records nothing at all. A passage that is not
 * (or no longer) registered is not recorded either.
 */
export function recordRecitation(state: HifzPrayerState, passage: PrayerPassage, result: PrayerResult | null, ranges: readonly MemorizedRange[], day: number, now: number): HifzPrayerState {
  if (result === null) return state;
  if (!prayerPassages(ranges).some((p) => p.surah === passage.surah && p.from <= passage.from && p.to >= passage.to)) return state;
  const event: PrayerEvent = { id: newId(now), at: now, day, surah: passage.surah, from: passage.from, to: passage.to, result };
  return { ...state, lastKey: prayerKey(passage), shown: null, events: [...state.events, event].slice(-MAX_EVENTS) };
}

/**
 * New hesitant recitations reach the plan as signals only: each page of the passage moves up the queue a
 * little (difficulty +0.5) and gets a difficult recall signal (`recallDifficulties`, source "prayer").
 * Nothing else changes — no date, no history, no coverage, no status. Applied once (`prayerAppliedAt`).
 */
export function applyPrayerResults(plan: HifzPlanState, prayer: HifzPrayerState): HifzPlanState {
  const since = plan.prayerAppliedAt ?? 0;
  const fresh = prayer.events.filter((e) => e.at > since);
  if (!fresh.length) return plan;
  const units = { ...plan.units };
  for (const e of fresh) {
    if (e.result !== "hesitated") continue;
    for (const page of passagePagesOf(e)) {
      const k = `p${page}`;
      const u = units[k];
      if (!u) continue;
      units[k] = withRecallDifficulties({ ...u, difficulty: Math.min(6, u.difficulty + 0.5) }, [{ day: e.day, source: "prayer" }]);
    }
  }
  return { ...plan, units, prayerAppliedAt: Math.max(since, ...fresh.map((e) => e.at)) };
}

// ——— Storage ———————————————————————————————————————————————————————————————————————————————

const listeners = new Set<() => void>();

export function loadHifzPrayer(): HifzPrayerState {
  try {
    const raw = localStorage.getItem(HIFZ_PRAYER_KEY);
    if (!raw) return { ...DEFAULT_PRAYER, events: [] };
    const p = JSON.parse(raw) as Partial<HifzPrayerState> | null;
    if (!p || typeof p !== "object") return { ...DEFAULT_PRAYER, events: [] };
    const events = Array.isArray(p.events)
      ? p.events.filter((e): e is PrayerEvent => !!e && typeof e.id === "string" && Number.isFinite(e.at) && Number.isInteger(e.day) && Number.isInteger(e.surah) && Number.isInteger(e.from) && Number.isInteger(e.to) && (e.result === "easy" || e.result === "hesitated"))
      : [];
    return {
      enabled: p.enabled !== false,
      mode: (PRAYER_MODES as readonly string[]).includes(p.mode as string) ? (p.mode as PrayerMode) : DEFAULT_PRAYER.mode,
      lastKey: typeof p.lastKey === "string" && parseKey(p.lastKey) ? p.lastKey : null,
      shown: p.shown && typeof p.shown.key === "string" && parseKey(p.shown.key) && Number.isInteger(p.shown.day) ? { key: p.shown.key, day: p.shown.day } : null,
      events,
    };
  } catch {
    return { ...DEFAULT_PRAYER, events: [] };
  }
}

export function saveHifzPrayer(state: HifzPrayerState): HifzPrayerState {
  try {
    localStorage.setItem(HIFZ_PRAYER_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: it still holds for this session.
  }
  for (const listener of [...listeners]) listener();
  // A hesitant recitation can move a page into the weak queue: the plan and its reminder follow.
  notifyHifzChanged();
  return state;
}

export function subscribeHifzPrayer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
