// «الحفظ والمراجعة», Phase 4 (2026-12-04): the plan's data, kept under its own key.
//
// The Phase 3 map (lib/hifzMemorized.ts) stays the ONLY record of what is memorized. The plan keeps
// its own schedule beside it: one unit per Mushaf page (only the page's registered verses are ever
// revised), each with its own revision history. Day plans, new-memorization sessions, workload
// adjustments and reasons for rescheduling are appended, never rewritten. A change of method or of
// workload keeps all of it.
//
// All amounts and intervals here are DITHAR's operational starting points, not religious rules and
// not proven requirements. They adapt to what the user reports.
import { JUZ_STARTS, PAGE_STARTS, SURAH_META, TOTAL_PAGES, pageVerses } from "./quranMeta";
import type { HifzMethodId } from "../data/hifzMethods";
import type { Segment } from "./hifzMemorized";
import { validCoverage, validRevision } from "./hifzRevisionSettings";
import type { CoverageState, RevisionSettings } from "./hifzRevisionSettings";
import { notifyHifzChanged } from "./hifzChanges";

export const HIFZ_PLAN_KEY = "dithar:hifz:plan:v1";

/** The user's own report after doing a task. Never inferred; viewing a passage records nothing. */
export type Outcome = "easy" | "ok" | "hesitated" | "looked" | "failed";
export const OUTCOMES: readonly Outcome[] = ["easy", "ok", "hesitated", "looked", "failed"];
export const isSuccess = (o: Outcome) => o === "easy" || o === "ok";
export const isDifficult = (o: Outcome) => o === "looked" || o === "failed";

/** `weak`: the weak-passage queue (2026-12-05, Phase 4A), a DITHAR addition in every method. */
export type Track = "new" | "recent" | "old" | "near" | "far" | "weak" | "reading" | "listening" | "prep-weekly" | "prep-nightly";

/** New memorization goes backward through the surahs (from an-Nas, as with Juz' 'Amma) or forward from a verse. */
export type NewOrder = { kind: "backward" } | { kind: "forward"; surah: number; ayah: number };

export type PlanSettings = {
  dailyMinutes: number;
  /** 0 = no new memorization planned (e.g. the whole Qur'an is memorized). */
  newDaysPerWeek: number;
  /** The user's own wish, or null for «بلا موعد». DITHAR's estimate is computed, never stored here. */
  targetMonths: number | null;
  order: NewOrder | null;
};

/** `tier`: the adaptive estimate's difficulty step (2026-12-07; absent in earlier records). */
export type AssessmentPassage = { surah: number; from: number; to: number; minutes: number; outcome: Outcome; tier?: number };
/**
 * One estimate. Since 2026-12-07 it may also hold, all optional so earlier records stay as they are:
 * `known` — passages the user said they already know (replaced, never rated);
 * `strength` — the self-assessed strength of what is already registered, kept apart from how much is
 * registered (`coveragePages`); `comfortablePages` — the longest passage recalled comfortably.
 */
export type AssessmentRecord = {
  at: number;
  passages: AssessmentPassage[];
  known?: { surah: number; from: number; to: number }[];
  strength?: { look: "rarely" | "sometimes" | "often"; lastRevision: "week" | "month" | "longer"; result: "steady" | "needs-review" | "needs-much-review" } | null;
  coveragePages?: number;
  comfortablePages?: number | null;
};

export type UnitState = {
  page: number;
  /** recent: still being consolidated (the 1-3-7-14-30 ladder); stable: in the long revision. */
  phase: "recent" | "stable";
  stage: number;
  /** Days until the next revision after the last one (Adaptive grows and shrinks it). */
  interval: number;
  /** Day number when it is due. */
  due: number;
  lastReviewed: number | null;
  /** Rises with reported difficulty, falls slowly with success. Higher = sooner and first. */
  difficulty: number;
  /** Consecutive successful revisions. */
  streak: number;
  /** Day it entered the plan (seeded from the map, or memorized in a session). */
  enteredAt: number;
  history: { day: number; outcome: Outcome; track: Track }[];
  /**
   * Difficult recall results from outside the plan (2026-12-06, user decision 8): a recall test that
   * needed help, or a passage recited in prayer with hesitation. A signal only — never a revision, never a
   * date change; two difficult results within 14 days bring the page into the weak queue. Optional, so
   * plans saved before it load unchanged.
   */
  recallDifficulties?: RecallDifficulty[];
};

export type RecallDifficulty = { day: number; source: "test" | "prayer" };
/** At most this many recall signals are kept per page (only the last 14 days ever count). */
export const MAX_RECALL_DIFFICULTIES = 12;

/** The page with these difficult recall signals added (the newest kept). Its schedule is untouched. */
export function withRecallDifficulties(u: UnitState, add: readonly RecallDifficulty[]): UnitState {
  if (!add.length) return u;
  const prev = Array.isArray(u.recallDifficulties) ? u.recallDifficulties : [];
  return { ...u, recallDifficulties: [...prev, ...add].slice(-MAX_RECALL_DIFFICULTIES) };
}

export type TaskStatus = "pending" | "done" | "postponed" | "skipped";

export type Task = {
  id: string;
  track: Track;
  /** Verses involved (derived from the map at generation time; the Qur'an text itself is never stored). */
  segments: Segment[];
  pages: number[];
  minutes: number;
  reason: ReasonCode;
  /** Numbers the reason sentence needs (e.g. the cycle length). */
  reasonArgs?: number[];
  /** DITHAR's adjustment of a Five Fortresses amount — shown as DITHAR's, not the author's. */
  ditharAdjusted?: boolean;
  /**
   * A revision outside the method's own schedule (Phase 4A): `added` by the user for today. Its rating
   * is kept in the page's history and counts toward coverage, but never moves the page's schedule.
   */
  extra?: "added";
  status: TaskStatus;
  outcome?: Outcome;
  doneAt?: number;
};

export type ReasonCode =
  | "new-next"
  | "new-gentle-return"
  | "new-retry"
  | "recent-ladder"
  | "recent-difficult"
  | "old-cycle"
  | "old-interval"
  | "old-difficult"
  | "old-overdue"
  | "old-coverage"
  | "old-next-pass"
  | "weak-status"
  | "weak-results"
  | "added-by-user"
  | "near-window"
  | "far-weekly"
  | "far-cycle"
  /** The author's weekly pipes: args [0 = Saturday … 6 = Friday]. */
  | "far-pipe"
  /** DITHAR's even spread over the week (D10): args [weekday]. */
  | "far-even"
  /** DITHAR: more than 7 full pipes (D8), 40 pages a day in turn: args [days in a turn]. */
  | "far-long"
  | "reading-continuous"
  | "listening-continuous"
  | "prep-weekly"
  | "prep-nightly";

/** `long-away`: 14 days or more since the last task, so a revision-only start is OFFERED (decision F). */
export type DayNote = "welcome-back" | "long-away" | "recent-unstable" | "new-paused" | "new-not-today" | "revision-trimmed" | "nothing-memorized" | "all-memorized" | "suggest-increase" | "ff-far-trimmed" | "ff-far-none-today";

export type DayPlan = { day: number; method: HifzMethodId; generatedAt: number; tasks: Task[]; notes: DayNote[] };

export type NewSession = { day: number; segments: Segment[]; amount: number; outcome: Outcome };

export type Adjustment = { at: number; day: number; kind: "amount" | "pause" | "resume" | "minutes" | "days" | "target" | "cycle" | "method" | "order" | "revision" | "skip" | "add" | "return-offer"; from: number | string | null; to: number | string | null; by: "user" | "dithar"; reason: string };

/** `test`: brought closer by the user's own test result (Phase 5) — never recorded as a revision. */
export type Reschedule = { day: number; page: number; to: number; reason: "postponed" | "skipped" | "missed" | "difficulty" | "test" };

export type HifzPlanState = {
  settings: PlanSettings | null;
  /** Answers given so far in the plan's short setup conversation. */
  setupDraft: Partial<PlanSettings> & { assessmentChoice?: "take" | "skip" };
  capacity: { minutesPerPage: number; source: "default" | "assessment"; at: number };
  assessments: AssessmentRecord[];
  /** Pages per new-memorization session. */
  newAmount: number;
  newPaused: boolean;
  /** Accepted revision cycle in days (Five Fortresses: the distant review's cycle). */
  cycleDays: number | null;
  /** An offer to increase, waiting for the user (Balanced, Five Fortresses). */
  increaseOffered: boolean;
  units: Record<string, UnitState>;
  newSessions: NewSession[];
  adjustments: Adjustment[];
  reschedules: Reschedule[];
  days: Record<string, DayPlan>;
  /** Day plans replaced because the method changed that day — kept, not deleted. */
  supersededDays: DayPlan[];
  ffReadingPage: number;
  ffListeningHizb: number;
  lastActiveDay: number | null;
  createdAt: number;
  /** Phase 5: test results up to this time have been passed to the plan (each is applied once). */
  testsAppliedAt?: number;
  /** «صلاتك من محفوظك» (Phase 6): the newest recitation already passed to the plan as a signal. */
  prayerAppliedAt?: number;
  /** Phase 5: repeated difficulty in after-new tests — a lighter amount is OFFERED; the user decides. */
  decreaseOffered?: boolean;
  /** When the user answered «ليس الآن» to that offer: only later results can offer it again. */
  decreaseDeclinedAt?: number;
  /** Phase 5: what the test results changed, per page (kept apart from revision history). */
  testEffects?: { at: number; day: number; page: number; reason: string; difficulty: number; dueFrom: number; dueTo: number }[];
  /** The daily revision program's settings (lib/hifzRevisionSettings.ts); only the fields the user set. */
  revision?: Partial<RevisionSettings>;
  /** Progress through all registered memorization, in Mushaf order (lib/hifzRevisionSettings.ts). */
  coverage?: CoverageState;
  /** The day the gentle-return offer (`long-away`) was answered, so it is not asked again that day. */
  returnOfferDay?: number;
};

// ——— Days ————————————————————————————————————————————————————————————————————————————————

/** The local calendar day as a number (days since 1970-01-01), so intervals are whole days. */
export function dayNumber(d: Date = new Date()): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}
export function dayKey(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

// ——— Amounts —————————————————————————————————————————————————————————————————————————————

/** Session amounts, in Mushaf pages. Steps up and down one notch at a time. */
export const AMOUNT_STEPS = [0.125, 0.25, 1 / 3, 0.5, 0.75, 1, 1.5, 2] as const;
export const DEFAULT_MINUTES_PER_PAGE = 60; // conservative: about a quarter page in 15 minutes
/** DITHAR's estimates of revision time per page (fresh pages need more care). */
export const REVIEW_MINUTES = { recent: 3, stable: 2, reading: 1 } as const;
/** The ladder for newly memorized pages: days after memorizing. A starting point, adjusted by results. */
export const RECENT_LADDER = [1, 3, 7, 14, 30] as const;

export function nearestStep(pages: number): number {
  let best: number = AMOUNT_STEPS[0];
  for (const s of AMOUNT_STEPS) if (s <= pages + 1e-9) best = s;
  return best;
}
export function stepBy(amount: number, delta: 1 | -1): number {
  const i = AMOUNT_STEPS.findIndex((s) => Math.abs(s - amount) < 1e-6);
  const at = i === -1 ? AMOUNT_STEPS.indexOf(nearestStep(amount) as (typeof AMOUNT_STEPS)[number]) : i;
  return AMOUNT_STEPS[Math.max(0, Math.min(AMOUNT_STEPS.length - 1, at + delta))];
}

// ——— Qur'an positions ————————————————————————————————————————————————————————————————————

const OFFSET: number[] = (() => {
  const out = [0];
  for (const s of SURAH_META) out.push(out[out.length - 1] + s.ayahCount);
  return out;
})();
const gIndex = (surah: number, ayah: number) => OFFSET[surah - 1] + ayah;

let fractions: Float64Array | null = null;
let pageOfVerse: Int16Array | null = null;
function build() {
  if (fractions && pageOfVerse) return;
  fractions = new Float64Array(OFFSET[OFFSET.length - 1] + 1);
  pageOfVerse = new Int16Array(OFFSET[OFFSET.length - 1] + 1);
  for (let p = 1; p <= TOTAL_PAGES; p++) {
    const vs = pageVerses(p);
    for (const [s, a] of vs) {
      const g = gIndex(s, a);
      // A verse that spans pages is counted on the page where it starts.
      if (pageOfVerse[g] === 0) {
        pageOfVerse[g] = p;
        fractions[g] = 1 / vs.length;
      }
    }
  }
}
/** A verse's share of its Mushaf page — the plan's measure of length (no text is read). */
export function verseWeight(surah: number, ayah: number): number {
  build();
  return fractions![gIndex(surah, ayah)] || 0;
}
export function verseOnPage(surah: number, ayah: number): number {
  build();
  return pageOfVerse![gIndex(surah, ayah)] || 1;
}
export function segmentsWeight(segments: readonly Segment[]): number {
  let w = 0;
  for (const s of segments) for (let a = s.from; a <= s.to; a++) w += verseWeight(s.surah, a);
  return w;
}
export function segmentsPages(segments: readonly Segment[]): number[] {
  const pages = new Set<number>();
  for (const s of segments) for (let a = s.from; a <= s.to; a++) pages.add(verseOnPage(s.surah, a));
  return [...pages].sort((a, b) => a - b);
}
export const juzOfPage = (page: number) => {
  let j = 1;
  for (let i = 0; i < JUZ_STARTS.length; i++) {
    const [s, a] = JUZ_STARTS[i];
    if (verseOnPage(s, a) <= page) j = i + 1;
  }
  return j;
};
export const pageStart = (page: number) => PAGE_STARTS[page - 1];

// ——— Storage —————————————————————————————————————————————————————————————————————————————

export function emptyPlan(now = Date.now()): HifzPlanState {
  return {
    settings: null,
    setupDraft: {},
    capacity: { minutesPerPage: DEFAULT_MINUTES_PER_PAGE, source: "default", at: now },
    assessments: [],
    newAmount: 0.25,
    newPaused: false,
    cycleDays: null,
    increaseOffered: false,
    units: {},
    newSessions: [],
    adjustments: [],
    reschedules: [],
    days: {},
    supersededDays: [],
    ffReadingPage: 1,
    ffListeningHizb: 1,
    lastActiveDay: null,
    createdAt: now,
  };
}

const MAX_DAYS_KEPT = 120;
const MAX_UNIT_HISTORY = 80;

export function loadHifzPlan(): HifzPlanState {
  try {
    const raw = localStorage.getItem(HIFZ_PLAN_KEY);
    if (!raw) return emptyPlan();
    const parsed = JSON.parse(raw) as Partial<HifzPlanState>;
    if (!parsed || typeof parsed !== "object") return emptyPlan();
    // The revision program's fields are validated on their own; invalid ones are dropped, never guessed.
    const { revision: rawRevision, coverage: rawCoverage, ...p } = parsed;
    const revision = validRevision(rawRevision);
    const coverage = validCoverage(rawCoverage);
    const base = emptyPlan(Number(p.createdAt) || Date.now());
    return {
      ...base,
      ...p,
      ...(revision ? { revision } : {}),
      ...(coverage ? { coverage } : {}),
      setupDraft: p.setupDraft && typeof p.setupDraft === "object" ? p.setupDraft : {},
      capacity: p.capacity && Number.isFinite(p.capacity.minutesPerPage) ? p.capacity : base.capacity,
      units: p.units && typeof p.units === "object" ? p.units : {},
      days: p.days && typeof p.days === "object" ? p.days : {},
      assessments: Array.isArray(p.assessments) ? p.assessments : [],
      newSessions: Array.isArray(p.newSessions) ? p.newSessions : [],
      adjustments: Array.isArray(p.adjustments) ? p.adjustments : [],
      reschedules: Array.isArray(p.reschedules) ? p.reschedules : [],
      supersededDays: Array.isArray(p.supersededDays) ? p.supersededDays : [],
      newAmount: AMOUNT_STEPS.some((s) => Math.abs(s - Number(p.newAmount)) < 1e-6) ? Number(p.newAmount) : base.newAmount,
    };
  } catch {
    return emptyPlan();
  }
}

export function saveHifzPlan(state: HifzPlanState): HifzPlanState {
  // Old day plans beyond the window are dropped from storage size, never the per-page histories' summary.
  const keys = Object.keys(state.days).sort();
  const days = keys.length > MAX_DAYS_KEPT ? Object.fromEntries(keys.slice(-MAX_DAYS_KEPT).map((k) => [k, state.days[k]])) : state.days;
  const units: Record<string, UnitState> = {};
  for (const [k, u] of Object.entries(state.units)) units[k] = u.history.length > MAX_UNIT_HISTORY ? { ...u, history: u.history.slice(-MAX_UNIT_HISTORY) } : u;
  const next = { ...state, days, units };
  try {
    localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable: the plan still holds for this session.
  }
  notifyHifzChanged();
  return next;
}
