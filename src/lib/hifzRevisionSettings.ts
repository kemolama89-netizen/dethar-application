// «الحفظ والمراجعة»: the daily revision program's settings and coverage state (groundwork, 2026-12-04).
// Stored as two OPTIONAL fields of the plan (lib/hifzPlanModel.ts `revision`, `coverage`), apart from
// the plan's own settings, so changing the target, the time or the method never touches history.
// Nothing reads them for scheduling yet; later phases will.
//
// Every default here is DITHAR's operational starting point, configurable by the user, and NOT a
// religious rule or an established requirement:
//   · targetJuz: the daily revision-from-memory aim, 3 Juz by default; the user may choose 2 or 3.
//   · minRoundDays: the shortest full round of coverage (so no page is re-read more often just to reach
//     the target), 3 days by default.
//   · weakShareMax: the largest share of the day's time for extra revision of weak passages, 15%.
//   · checksPerDay: short recall tests spread through the day, 3 (a DITHAR addition in every method).
//   · ffEvenSpread: Five Fortresses' far review spread evenly over the week (a DITHAR option); off by
//     default, so the author's own weekly filling stays the default.
//
// Stored values that are missing or invalid are dropped, never guessed: a missing field means its
// default. The coverage state is dropped whole if its round cannot be read (it cannot be rebuilt by
// guessing); a single bad entry inside it is dropped on its own.
import { SURAH_META, TOTAL_PAGES } from "./quranMeta";

export type TargetJuz = 2 | 3;

export type RevisionSettings = {
  targetJuz: TargetJuz;
  minRoundDays: number;
  weakShareMax: number;
  checksPerDay: number;
  ffEvenSpread: boolean;
};

export const DEFAULT_REVISION: Readonly<RevisionSettings> = Object.freeze({
  targetJuz: 3,
  minRoundDays: 3,
  weakShareMax: 0.15,
  checksPerDay: 3,
  ffEvenSpread: false,
});

/** The allowed ranges (inclusive). */
export const REVISION_LIMITS = {
  targetJuz: [2, 3] as readonly TargetJuz[],
  minRoundDays: { min: 1, max: 60 },
  weakShareMax: { min: 0, max: 0.3 },
  checksPerDay: { min: 0, max: 3 },
} as const;

/** One finished round of coverage through all registered memorization. */
export type CoverageRound = { round: number; startedDay: number; endedDay: number; pages: number };

/** Where a revision from memory happened. Every one of them counts toward the current round. */
export type CoverageSource = "coverage" | "recent" | "weak" | "near" | "far";
export const COVERAGE_SOURCES: readonly CoverageSource[] = ["coverage", "recent", "weak", "near", "far"];

/** Registered verses revised from memory in THIS round, on `day`. Never overlaps another span. */
export type CoverageSpan = { surah: number; from: number; to: number; day: number; source: CoverageSource };

/**
 * Progress through all registered memorization, in Mushaf order. Under Five Fortresses it only records
 * and displays what the near review and the pipes achieved; it never schedules a portion of its own.
 * Coverage is kept per verse (not per page), so part of a page never counts as the whole page.
 */
export type CoverageState = {
  /** 1, 2, 3, … */
  round: number;
  roundStartedDay: number;
  /** The bookmark: the next page in this round, or null before the first one. Only moves forward. */
  cursorPage: number | null;
  /** The verses covered in THIS round (lib/hifzCoverage.ts keeps them free of overlaps). */
  spans: CoverageSpan[];
  rounds: CoverageRound[];
};

const isInt = (v: unknown): v is number => Number.isInteger(v);
const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const isPage = (v: unknown): v is number => isInt(v) && v >= 1 && v <= TOTAL_PAGES;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The valid stored fields only (each invalid one dropped), or undefined when none is valid. */
export function validRevision(raw: unknown): Partial<RevisionSettings> | undefined {
  if (!isObject(raw)) return undefined;
  const out: Partial<RevisionSettings> = {};
  if ((REVISION_LIMITS.targetJuz as readonly unknown[]).includes(raw.targetJuz)) out.targetJuz = raw.targetJuz as TargetJuz;
  if (isInt(raw.minRoundDays) && inRange(raw.minRoundDays, REVISION_LIMITS.minRoundDays.min, REVISION_LIMITS.minRoundDays.max)) out.minRoundDays = raw.minRoundDays;
  if (inRange(raw.weakShareMax, REVISION_LIMITS.weakShareMax.min, REVISION_LIMITS.weakShareMax.max)) out.weakShareMax = raw.weakShareMax;
  if (isInt(raw.checksPerDay) && inRange(raw.checksPerDay, REVISION_LIMITS.checksPerDay.min, REVISION_LIMITS.checksPerDay.max)) out.checksPerDay = raw.checksPerDay;
  if (typeof raw.ffEvenSpread === "boolean") out.ffEvenSpread = raw.ffEvenSpread;
  return Object.keys(out).length ? out : undefined;
}

/** The settings in effect: the defaults, with every valid stored field over them. */
export function revisionSettings(stored: unknown): RevisionSettings {
  return { ...DEFAULT_REVISION, ...validRevision(stored) };
}

/** The stored coverage state, cleaned; undefined when its round itself cannot be read. */
export function validCoverage(raw: unknown): CoverageState | undefined {
  if (!isObject(raw)) return undefined;
  if (!isInt(raw.round) || raw.round < 1 || !isInt(raw.roundStartedDay)) return undefined;
  const cursorPage = isPage(raw.cursorPage) ? raw.cursorPage : null;
  const spans: CoverageSpan[] = (Array.isArray(raw.spans) ? raw.spans : [])
    .filter((s): s is CoverageSpan => {
      if (!isObject(s) || !isInt(s.surah) || !isInt(s.from) || !isInt(s.to) || !isInt(s.day)) return false;
      const count = SURAH_META[s.surah - 1]?.ayahCount ?? 0;
      return s.from >= 1 && s.from <= s.to && s.to <= count && (COVERAGE_SOURCES as readonly unknown[]).includes(s.source);
    })
    .map(({ surah, from, to, day, source }) => ({ surah, from, to, day, source }));
  const rounds: CoverageRound[] = (Array.isArray(raw.rounds) ? raw.rounds : [])
    .filter((r): r is CoverageRound => isObject(r) && isInt(r.round) && r.round >= 1 && isInt(r.startedDay) && isInt(r.endedDay) && r.endedDay >= r.startedDay && typeof r.pages === "number" && Number.isFinite(r.pages) && r.pages >= 0)
    .map(({ round, startedDay, endedDay, pages }) => ({ round, startedDay, endedDay, pages }));
  return { round: raw.round, roundStartedDay: raw.roundStartedDay, cursorPage, spans, rounds };
}
