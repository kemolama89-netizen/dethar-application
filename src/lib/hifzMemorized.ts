// «الحفظ والمراجعة», Phase 3 (2026-12-04): what the user has already memorized.
//
// A record is ONE verse range inside ONE surah (surah, from, to). Everything else — pages, juz',
// whether a surah is whole — is derived from the app's own Qur'an metadata (lib/quranMeta.ts, the
// Tanzil/Mushaf tables), never stored twice and never estimated. No Qur'an text is kept here.
//
// Entering a page, a range of pages or a juz' that crosses surahs becomes one record per surah,
// each remembering how it was entered (`addedAs`) so the screen can say «أُضيف ضمن الجزء ٣٠».
// Overlaps are never double-counted: adding only stores the verses not already registered, and
// a range cannot be edited onto another. A partial surah stays partial — nothing is rounded up.
//
// Statuses are the USER's own description (self-assessment). Nothing here verifies recitation;
// opening or viewing a passage changes nothing. «غير محفوظ» is simply the absence of a record.
// A status change is appended to the record's `statusHistory`; earlier entries are never lost.
//
// Kept under its own key, apart from the Phase 1 answers and the Phase 2 method. Phase 4 will read
// `ranges` (with their status and dates) to build the plan on the chosen method.
import { JUZ_STARTS, PAGE_STARTS, SURAH_META, TOTAL_PAGES } from "./quranMeta";
import { notifyHifzChanged } from "./hifzChanges";

export const HIFZ_MEMORIZED_KEY = "dithar:hifz:memorized:v1";

export type HifzStatus = "new" | "consolidating" | "good" | "needs-review";
export const HIFZ_STATUSES: readonly HifzStatus[] = ["new", "consolidating", "good", "needs-review"];

/** A date the user may not remember: unknown, a year (and month), or an exact day. */
export type ApproxDate = { kind: "unknown" } | { kind: "approx"; year: number; month?: number } | { kind: "exact"; date: string };

/** How a record was entered — kept for display; the verses themselves are in surah/from/to. */
export type AddedAs =
  | { kind: "surah" }
  | { kind: "ayahs" }
  | { kind: "page"; page: number }
  | { kind: "pages"; from: number; to: number }
  | { kind: "juz"; juz: number };

export type MemorizedRange = {
  id: string;
  surah: number;
  from: number;
  to: number;
  status: HifzStatus;
  statusHistory: { status: HifzStatus; at: number }[];
  memorizedAt: ApproxDate;
  lastReviewedAt: ApproxDate;
  note?: string;
  addedAs: AddedAs;
  createdAt: number;
  updatedAt: number;
};

export type HifzMemorizedState = {
  ranges: MemorizedRange[];
  /** The user confirmed they are starting from zero (nothing memorized yet). */
  startingFromZeroAt: number | null;
};

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };

// ——— Qur'an positions ————————————————————————————————————————————————————————————————

/** Verses before each surah — so a verse has one global index (1 … 6236). */
const OFFSET: number[] = (() => {
  const out = [0];
  for (const s of SURAH_META) out.push(out[out.length - 1] + s.ayahCount);
  return out;
})();
export const TOTAL_VERSES = OFFSET[OFFSET.length - 1];

export const ayahCount = (surah: number): number => SURAH_META[surah - 1]?.ayahCount ?? 0;
const globalIndex = (surah: number, ayah: number) => OFFSET[surah - 1] + ayah;
function fromGlobal(g: number): [number, number] {
  let lo = 1;
  let hi = SURAH_META.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (OFFSET[mid - 1] < g) lo = mid;
    else hi = mid - 1;
  }
  return [lo, g - OFFSET[lo - 1]];
}

export function isValidRange(surah: number, from: number, to: number): boolean {
  const n = ayahCount(surah);
  return Number.isInteger(surah) && Number.isInteger(from) && Number.isInteger(to) && n > 0 && from >= 1 && to >= from && to <= n;
}

export type Segment = { surah: number; from: number; to: number };

/** A run of global verse indexes, split at surah boundaries. */
function segmentsOfGlobal(first: number, last: number): Segment[] {
  const out: Segment[] = [];
  let g = first;
  while (g <= last) {
    const [s, a] = fromGlobal(g);
    const end = Math.min(last, OFFSET[s]);
    out.push({ surah: s, from: a, to: end - OFFSET[s - 1] });
    g = end + 1;
  }
  return out;
}

function startsRange(starts: readonly (readonly [number, number])[], n: number): [number, number] | null {
  if (!Number.isInteger(n) || n < 1 || n > starts.length) return null;
  const first = globalIndex(starts[n - 1][0], starts[n - 1][1]);
  const next = starts[n];
  return [first, next ? globalIndex(next[0], next[1]) - 1 : TOTAL_VERSES];
}

/** The verses of Mushaf pages `from`–`to`, by surah (the edition's own page boundaries). */
export function pagesSegments(from: number, to: number): Segment[] {
  if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from && to <= TOTAL_PAGES)) return [];
  const a = startsRange(PAGE_STARTS, from);
  const b = startsRange(PAGE_STARTS, to);
  return a && b ? segmentsOfGlobal(a[0], b[1]) : [];
}

/** The verses of a juz', by surah (Tanzil's juz' boundaries). */
export function juzSegments(juz: number): Segment[] {
  const r = startsRange(JUZ_STARTS, juz);
  return r ? segmentsOfGlobal(r[0], r[1]) : [];
}

/** First and last Mushaf page and juz' of a range — derived, never stored. */
export function rangePlace(surah: number, from: number, to: number): { pageFrom: number; pageTo: number; juzFrom: number; juzTo: number } {
  const at = (starts: readonly (readonly [number, number])[], g: number) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (globalIndex(starts[mid][0], starts[mid][1]) <= g) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  const a = globalIndex(surah, from);
  const b = globalIndex(surah, to);
  return { pageFrom: at(PAGE_STARTS, a), pageTo: at(PAGE_STARTS, b), juzFrom: at(JUZ_STARTS, a), juzTo: at(JUZ_STARTS, b) };
}

// ——— Coverage ——————————————————————————————————————————————————————————————————————————

/** `segment` minus every verse already in `ranges` — the parts still to add. */
export function uncovered(ranges: readonly Segment[], segment: Segment): Segment[] {
  const taken = ranges.filter((r) => r.surah === segment.surah && r.to >= segment.from && r.from <= segment.to).sort((x, y) => x.from - y.from);
  const out: Segment[] = [];
  let next = segment.from;
  for (const r of taken) {
    if (r.from > next) out.push({ surah: segment.surah, from: next, to: Math.min(r.from - 1, segment.to) });
    next = Math.max(next, r.to + 1);
    if (next > segment.to) break;
  }
  if (next <= segment.to) out.push({ surah: segment.surah, from: next, to: segment.to });
  return out;
}

const length = (s: Segment) => s.to - s.from + 1;

/** How many verses of a set of segments are registered, and their status mix. */
export function coverage(ranges: readonly MemorizedRange[], segments: readonly Segment[]): { total: number; memorized: number; byStatus: Record<HifzStatus, number> } {
  const byStatus: Record<HifzStatus, number> = { new: 0, consolidating: 0, good: 0, "needs-review": 0 };
  let total = 0;
  for (const seg of segments) {
    total += length(seg);
    for (const r of ranges) {
      if (r.surah !== seg.surah) continue;
      const a = Math.max(r.from, seg.from);
      const b = Math.min(r.to, seg.to);
      if (b >= a) byStatus[r.status] += b - a + 1;
    }
  }
  const memorized = HIFZ_STATUSES.reduce((n, s) => n + byStatus[s], 0);
  return { total, memorized, byStatus };
}

export const surahSegment = (surah: number): Segment[] => (ayahCount(surah) ? [{ surah, from: 1, to: ayahCount(surah) }] : []);

/** The status of one verse, or null when it is not registered. */
export function statusAt(ranges: readonly MemorizedRange[], surah: number, ayah: number): HifzStatus | null {
  return ranges.find((r) => r.surah === surah && r.from <= ayah && ayah <= r.to)?.status ?? null;
}

// ——— Storage ———————————————————————————————————————————————————————————————————————————

const isStatus = (v: unknown): v is HifzStatus => typeof v === "string" && (HIFZ_STATUSES as readonly string[]).includes(v);

function isApproxDate(v: unknown): v is ApproxDate {
  if (!v || typeof v !== "object") return false;
  const d = v as Record<string, unknown>;
  if (d.kind === "unknown") return true;
  if (d.kind === "approx") return Number.isInteger(d.year) && (d.year as number) >= 1900 && (d.year as number) <= 2200 && (d.month === undefined || (Number.isInteger(d.month) && (d.month as number) >= 1 && (d.month as number) <= 12));
  if (d.kind === "exact") return typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date);
  return false;
}

function isAddedAs(v: unknown): v is AddedAs {
  if (!v || typeof v !== "object") return false;
  const a = v as Record<string, unknown>;
  return a.kind === "surah" || a.kind === "ayahs" || (a.kind === "page" && Number.isInteger(a.page)) || (a.kind === "pages" && Number.isInteger(a.from) && Number.isInteger(a.to)) || (a.kind === "juz" && Number.isInteger(a.juz));
}

function cleanRange(v: unknown): MemorizedRange | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Partial<MemorizedRange>;
  if (typeof r.id !== "string" || !isValidRange(r.surah as number, r.from as number, r.to as number) || !isStatus(r.status)) return null;
  const statusHistory = Array.isArray(r.statusHistory) ? r.statusHistory.filter((h) => h && isStatus(h.status) && Number.isFinite(h.at)) : [];
  return {
    id: r.id,
    surah: r.surah as number,
    from: r.from as number,
    to: r.to as number,
    status: r.status,
    statusHistory: statusHistory.length ? statusHistory : [{ status: r.status, at: Number(r.createdAt) || 0 }],
    memorizedAt: isApproxDate(r.memorizedAt) ? r.memorizedAt : { kind: "unknown" },
    lastReviewedAt: isApproxDate(r.lastReviewedAt) ? r.lastReviewedAt : { kind: "unknown" },
    ...(typeof r.note === "string" && r.note.trim() ? { note: r.note.slice(0, 500) } : {}),
    addedAs: isAddedAs(r.addedAs) ? r.addedAs : { kind: "ayahs" },
    createdAt: Number(r.createdAt) || 0,
    updatedAt: Number(r.updatedAt) || 0,
  };
}

/** Loads the records; anything invalid — or overlapping an earlier record — is left out, never guessed. */
export function loadHifzMemorized(): HifzMemorizedState {
  try {
    const raw = localStorage.getItem(HIFZ_MEMORIZED_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<HifzMemorizedState> | null;
    const ranges: MemorizedRange[] = [];
    for (const v of Array.isArray(parsed?.ranges) ? parsed.ranges : []) {
      const r = cleanRange(v);
      if (r && uncovered(ranges, r).length === 1 && length(uncovered(ranges, r)[0]) === length(r)) ranges.push(r);
    }
    const zero = parsed?.startingFromZeroAt;
    return { ranges: sortRanges(ranges), startingFromZeroAt: typeof zero === "number" && Number.isFinite(zero) ? zero : null };
  } catch {
    return EMPTY;
  }
}

const sortRanges = (ranges: MemorizedRange[]) => [...ranges].sort((a, b) => a.surah - b.surah || a.from - b.from);

function save(state: HifzMemorizedState): HifzMemorizedState {
  try {
    localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the change still holds for this session.
  }
  notifyHifzChanged();
  return state;
}

let idSeq = 0;
const newId = (now: number) => `m${now.toString(36)}${(idSeq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** What the user is about to add, split by surah, minus what is already registered. */
export function previewAdd(state: HifzMemorizedState, segments: readonly Segment[]): { add: Segment[]; alreadyVerses: number } {
  const add: Segment[] = [];
  let already = 0;
  for (const seg of segments) {
    if (!isValidRange(seg.surah, seg.from, seg.to)) continue;
    const parts = uncovered(state.ranges, seg);
    add.push(...parts);
    already += length(seg) - parts.reduce((n, p) => n + length(p), 0);
  }
  return { add, alreadyVerses: already };
}

export type AddDetails = { status: HifzStatus; memorizedAt?: ApproxDate; lastReviewedAt?: ApproxDate; note?: string; addedAs: AddedAs };

/** Adds the not-yet-registered parts of `segments`; returns the new state and how much was new. */
export function addMemorized(state: HifzMemorizedState, segments: readonly Segment[], details: AddDetails, now = Date.now()): { state: HifzMemorizedState; added: number; alreadyVerses: number } {
  if (!isStatus(details.status)) return { state, added: 0, alreadyVerses: 0 };
  const { add, alreadyVerses } = previewAdd(state, segments);
  if (add.length === 0) return { state, added: 0, alreadyVerses };
  const records: MemorizedRange[] = add.map((s) => ({
    id: newId(now),
    surah: s.surah,
    from: s.from,
    to: s.to,
    status: details.status,
    statusHistory: [{ status: details.status, at: now }],
    memorizedAt: details.memorizedAt && isApproxDate(details.memorizedAt) ? details.memorizedAt : { kind: "unknown" },
    lastReviewedAt: details.lastReviewedAt && isApproxDate(details.lastReviewedAt) ? details.lastReviewedAt : { kind: "unknown" },
    ...(details.note?.trim() ? { note: details.note.trim().slice(0, 500) } : {}),
    addedAs: details.addedAs,
    createdAt: now,
    updatedAt: now,
  }));
  const next = { ranges: sortRanges([...state.ranges, ...records]), startingFromZeroAt: null };
  return { state: save(next), added: records.reduce((n, r) => n + length(r), 0), alreadyVerses };
}

export type RangeEdit = Partial<Pick<MemorizedRange, "from" | "to" | "status" | "memorizedAt" | "lastReviewedAt" | "note">>;
export type EditResult = { ok: true; state: HifzMemorizedState } | { ok: false; reason: "invalid" | "overlap" | "missing" };

/** Edits one record. Its verses may not run past the surah or onto another record. */
export function updateMemorized(state: HifzMemorizedState, id: string, edit: RangeEdit, now = Date.now()): EditResult {
  const old = state.ranges.find((r) => r.id === id);
  if (!old) return { ok: false, reason: "missing" };
  const from = edit.from ?? old.from;
  const to = edit.to ?? old.to;
  if (!isValidRange(old.surah, from, to)) return { ok: false, reason: "invalid" };
  if (edit.status !== undefined && !isStatus(edit.status)) return { ok: false, reason: "invalid" };
  if ((edit.memorizedAt && !isApproxDate(edit.memorizedAt)) || (edit.lastReviewedAt && !isApproxDate(edit.lastReviewedAt))) return { ok: false, reason: "invalid" };
  const others = state.ranges.filter((r) => r.id !== id);
  if (others.some((r) => r.surah === old.surah && r.from <= to && from <= r.to)) return { ok: false, reason: "overlap" };
  const status = edit.status ?? old.status;
  const note = edit.note === undefined ? old.note : edit.note.trim().slice(0, 500) || undefined;
  const changed: MemorizedRange = {
    ...old,
    from,
    to,
    status,
    statusHistory: status !== old.status ? [...old.statusHistory, { status, at: now }] : old.statusHistory,
    memorizedAt: edit.memorizedAt ?? old.memorizedAt,
    lastReviewedAt: edit.lastReviewedAt ?? old.lastReviewedAt,
    updatedAt: now,
  };
  if (note) changed.note = note;
  else delete changed.note;
  return { ok: true, state: save({ ...state, ranges: sortRanges([...others, changed]) }) };
}

/** Removes a record entered by mistake. */
export function removeMemorized(state: HifzMemorizedState, id: string): HifzMemorizedState {
  if (!state.ranges.some((r) => r.id === id)) return state;
  return save({ ...state, ranges: state.ranges.filter((r) => r.id !== id) });
}

/** «أبدأ من الصفر»: confirmed with nothing registered. Records already there are kept. */
export function confirmStartingFromZero(state: HifzMemorizedState, now = Date.now()): HifzMemorizedState {
  return save({ ...state, startingFromZeroAt: now });
}
