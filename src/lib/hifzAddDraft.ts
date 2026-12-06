// The «أضف ما تحفظه» draft (Phase 3): the step in progress, kept in localStorage so leaving and
// coming back resumes it, and what it would add (split by surah, minus what is already registered).
import { ayahCount, isValidRange, juzSegments, pagesSegments, uncovered } from "./hifzMemorized";
import type { AddedAs, ApproxDate, HifzMemorizedState, HifzStatus, Segment } from "./hifzMemorized";

export type Unit = "surah" | "ayahs" | "pages" | "juz" | "suggested";
export type AddDraft = {
  step: "unit" | "place" | "details" | "review";
  unit: Unit | null;
  surah: number | null;
  from: string;
  to: string;
  pageFrom: string;
  pageTo: string;
  juz: number[];
  surahs: number[];
  status: HifzStatus | null;
  memorizedAt: ApproxDate;
};

export const HIFZ_ADD_DRAFT_KEY = "dithar:hifz:memorized-draft:v1";

export function emptyDraft(over: Partial<AddDraft> = {}): AddDraft {
  return { step: "unit", unit: null, surah: null, from: "", to: "", pageFrom: "", pageTo: "", juz: [], surahs: [], status: null, memorizedAt: { kind: "unknown" }, ...over };
}

export function loadAddDraft(): AddDraft | null {
  try {
    const raw = localStorage.getItem(HIFZ_ADD_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as AddDraft;
    return d && typeof d === "object" && typeof d.step === "string" && Array.isArray(d.juz) ? { ...emptyDraft(), ...d } : null;
  } catch {
    return null;
  }
}
export function saveAddDraft(d: AddDraft | null) {
  try {
    if (d) localStorage.setItem(HIFZ_ADD_DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(HIFZ_ADD_DRAFT_KEY);
  } catch {
    // storage unavailable: the draft lives for this visit only
  }
}

export type Group = { segments: Segment[]; addedAs: AddedAs };

/** What the draft describes, as groups of per-surah segments; null while incomplete or invalid. */
export function draftGroups(d: AddDraft): Group[] | null {
  const int = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
  switch (d.unit) {
    case "surah":
      return d.surah ? [{ segments: [{ surah: d.surah, from: 1, to: ayahCount(d.surah) }], addedAs: { kind: "surah" } }] : null;
    case "ayahs": {
      const from = int(d.from);
      const to = d.to.trim() ? int(d.to) : from;
      return d.surah && isValidRange(d.surah, from, to) ? [{ segments: [{ surah: d.surah, from, to }], addedAs: { kind: "ayahs" } }] : null;
    }
    case "pages": {
      const from = int(d.pageFrom);
      const to = d.pageTo.trim() ? int(d.pageTo) : from;
      const segments = pagesSegments(from, to);
      return segments.length ? [{ segments, addedAs: from === to ? { kind: "page", page: from } : { kind: "pages", from, to } }] : null;
    }
    case "juz":
    case "suggested": {
      const groups: Group[] = [...d.juz].sort((a, b) => a - b).map((j) => ({ segments: juzSegments(j), addedAs: { kind: "juz", juz: j } as AddedAs }));
      for (const s of d.surahs) if (ayahCount(s)) groups.push({ segments: [{ surah: s, from: 1, to: ayahCount(s) }], addedAs: { kind: "surah" } });
      return groups.length ? groups : null;
    }
    default:
      return null;
  }
}

/** The verses that saving would add, after removing what is registered (or earlier in the batch). */
export function previewGroups(state: HifzMemorizedState, groups: Group[]): { add: Segment[]; already: number } {
  const taken: Segment[] = [...state.ranges];
  const add: Segment[] = [];
  let already = 0;
  for (const g of groups)
    for (const seg of g.segments) {
      const parts = uncovered(taken, seg);
      const n = parts.reduce((a, p) => a + p.to - p.from + 1, 0);
      already += seg.to - seg.from + 1 - n;
      add.push(...parts);
      taken.push(...parts);
    }
  return { add, already };
}

