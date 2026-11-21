// Word meanings beside the Mushaf (components/MushafWordMeanings.tsx): a page's difficult words with
// short meanings, in the page's outer margin as in a printed «مصحف مع معاني الكلمات», or in a
// collapsible panel on a phone. The Mushaf page itself is never touched.
//
// THE UI ONLY. No meanings ship with the app: there is no licensed, audited source yet, so the
// production build has no source (`wordMeaningsAvailable()` is false and the setting isn't offered).
// The development server alone may read the unlicensed one-page prototype in prototypes/word-margin/
// (README there), clearly labelled as such, so the design can be judged in the real reader. That
// branch is behind `import.meta.env.DEV` and is removed from production builds.
//
// Nothing here writes, rewrites or approves a meaning: entries are shown exactly as their source gives
// them. Placement is by line only (each word's line on its page); no word's horizontal position is
// guessed.

/** One meaning, for one word or phrase on the page, exactly as its source gives it. */
export interface WordMeaningEntry {
  surah: number;
  ayah: number;
  /** The word or phrase as the source prints it (shown in the Mushaf's script). */
  headword: string;
  /** The source's meaning, unchanged. */
  meaning: string;
  /** The exact words it explains, as "surah:ayah:word" (word positions within the verse, from 1). */
  words: string[];
  /** The page line (1–15) of its first word. */
  line: number;
  /** Every line its words are on (a phrase can cross a line break). */
  lines?: number[];
}

export interface WordMeaningsSourceInfo {
  titleAr: string;
  publisherAr?: string;
  license?: string;
  /** Set while the data is not cleared for release (e.g. "Prototype – Unverified – Permission Pending"). */
  status?: string;
}

/** A page's meanings, in Qur'an reading order, and where its 15 lines lie on the page. */
export interface PageWordMeanings {
  page: number;
  source: WordMeaningsSourceInfo;
  entries: WordMeaningEntry[];
  /** The 16 boundaries of the page's 15 lines, top to bottom, in the page's own (quran-svg) y units. */
  lineBounds: number[];
}

export type WordMeaningsSource = (page: number) => Promise<PageWordMeanings | null>;

// ---- The setting: off unless the reader turns it on (kept on this device) ----------------------------
const SETTING_KEY = "dithar:quran:word-meanings:v1";

export function loadWordMeaningsOn(): boolean {
  try {
    return localStorage.getItem(SETTING_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveWordMeaningsOn(on: boolean): void {
  try {
    localStorage.setItem(SETTING_KEY, on ? "1" : "0");
  } catch {
    // Remembered for this visit only.
  }
}

// ---- The source ---------------------------------------------------------------------------------------
/** Development only: the unlicensed one-page prototype (prototypes/word-margin/README.md). Never shipped. */
function prototypeSource(): WordMeaningsSource {
  const files: Record<number, string> = { 22: "prototypes/word-margin/page-022.json" };
  return async (page) => {
    const file = files[page];
    if (!file) return null;
    const res = await fetch(`${import.meta.env.BASE_URL}${file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parsePageWordMeanings(await res.json());
  };
}

let source: WordMeaningsSource | null = import.meta.env.DEV && import.meta.env.MODE !== "test" ? prototypeSource() : null;
const cache = new Map<number, Promise<PageWordMeanings | null>>();

/** Whether any meanings can be shown at all (false in production until a licensed, audited source exists). */
export function wordMeaningsAvailable(): boolean {
  return source !== null;
}

/** Tests only: put a source in place (or none). */
export function setWordMeaningsSource(next: WordMeaningsSource | null): void {
  source = next;
  cache.clear();
}

/** The Mushaf to check a dataset against: the 1441H print's verses per page, and Tanzil's verse text. */
async function mushafReference(): Promise<MushafReference> {
  const [{ pageVerses }, { QURAN_VERSES }] = await Promise.all([import("./quranMeta"), import("./quranText")]);
  return { pageVerses, verseText: (surah, ayah) => QURAN_VERSES[surah - 1]?.[ayah - 1] };
}

/**
 * A page's meanings, or null when there are none for it. Whatever the source, a page is shown only if
 * it passes wordMeaningsProblems against the Mushaf; a page with any problem shows no meanings at all.
 */
export function loadPageWordMeanings(page: number): Promise<PageWordMeanings | null> {
  if (!source) return Promise.resolve(null);
  let pending = cache.get(page);
  if (!pending) {
    const from = source;
    pending = from(page).then(async (data) => {
      if (!data) return null;
      const problems = wordMeaningsProblems(data, page, await mushafReference());
      if (problems.length) {
        console.warn(`Word meanings for page ${page} rejected:`, problems);
        return null;
      }
      return data;
    });
    pending.catch(() => cache.delete(page));
    cache.set(page, pending);
  }
  return pending;
}

/** Checks a page's data and keeps only what the UI uses; anything malformed makes the page empty. */
export function parsePageWordMeanings(raw: unknown): PageWordMeanings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const lineBounds = r.lineBounds;
  if (typeof r.page !== "number" || !Array.isArray(r.entries) || !Array.isArray(lineBounds) || lineBounds.length !== 16) return null;
  if (!lineBounds.every((y, i) => typeof y === "number" && (i === 0 || y > (lineBounds[i - 1] as number)))) return null;
  const s = (r.source ?? {}) as Record<string, unknown>;
  if (typeof s.titleAr !== "string") return null;
  const entries: WordMeaningEntry[] = [];
  for (const e of r.entries as Record<string, unknown>[]) {
    const ok =
      typeof e?.surah === "number" &&
      typeof e.ayah === "number" &&
      typeof e.headword === "string" &&
      typeof e.meaning === "string" &&
      typeof e.line === "number" &&
      e.line >= 1 &&
      e.line <= 15 &&
      Array.isArray(e.words);
    if (!ok) return null;
    const lines = Array.isArray(e.lines) ? (e.lines as unknown[]).filter((n): n is number => typeof n === "number" && n >= 1 && n <= 15) : [];
    entries.push({
      surah: e.surah as number,
      ayah: e.ayah as number,
      headword: e.headword as string,
      meaning: e.meaning as string,
      words: (e.words as unknown[]).map(String),
      line: e.line as number,
      lines: lines.length ? lines : [e.line as number],
    });
  }
  return {
    page: r.page,
    source: {
      titleAr: s.titleAr,
      publisherAr: typeof s.publisherAr === "string" ? s.publisherAr : undefined,
      license: typeof s.license === "string" ? s.license : undefined,
      status: typeof s.status === "string" ? s.status : undefined,
    },
    entries: sortReadingOrder(entries),
    lineBounds: lineBounds as number[],
  };
}

/** Qur'an reading order: by verse, then by the first word's place in it. */
export function sortReadingOrder(entries: WordMeaningEntry[]): WordMeaningEntry[] {
  const firstWord = (e: WordMeaningEntry) => Number(e.words[0]?.split(":")[2] ?? 0);
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.surah - b.e.surah || a.e.ayah - b.e.ayah || firstWord(a.e) - firstWord(b.e) || a.i - b.i)
    .map(({ e }) => e);
}

/** A stable id for an entry on its page. */
export const entryId = (e: WordMeaningEntry) => `${e.surah}:${e.ayah}:${e.words.join("+") || e.headword}`;

/** The outer margin of a printed Mushaf page: odd pages are right-hand pages, so theirs is on the right. */
export const outerSide = (page: number): "right" | "left" => (page % 2 === 1 ? "right" : "left");

/** The y-range (page units) of the lines an entry's words are on. */
export function entryBand(e: WordMeaningEntry, lineBounds: number[]): { top: number; bottom: number } {
  const lines = e.lines?.length ? e.lines : [e.line];
  const first = Math.min(...lines);
  const last = Math.max(...lines);
  return { top: lineBounds[first - 1], bottom: lineBounds[last] };
}

/**
 * Margin layout: each note wants to start level with its line's top (`want`, px). Notes that would
 * collide form a cluster centred on where its notes want to be (the shift is shared above and below),
 * kept within [head, foot]. Notes keep reading order. Returns each note's top and whether all fit.
 */
export function layoutMarginNotes(want: number[], heights: number[], head: number, foot: number, gap = 4): { tops: number[]; fits: boolean } {
  const height = (a: number, b: number) => heights.slice(a, b + 1).reduce((x, y) => x + y, 0) + gap * (b - a);
  const place = (a: number, b: number) => {
    let off = 0;
    let sum = 0;
    for (let i = a; i <= b; i++) {
      sum += want[i] - off;
      off += heights[i] + gap;
    }
    return Math.min(Math.max(sum / (b - a + 1), head), foot - height(a, b));
  };
  const clusters: [number, number, number][] = [];
  for (let i = 0; i < want.length; i++) {
    clusters.push([i, i, place(i, i)]);
    while (clusters.length > 1) {
      const [a1, b1, t1] = clusters[clusters.length - 2];
      const [, b2, t2] = clusters[clusters.length - 1];
      if (t1 + height(a1, b1) + gap <= t2) break;
      clusters.splice(-2, 2, [a1, b2, place(a1, b2)]);
    }
  }
  const tops: number[] = [];
  for (const [a, b, t] of clusters) {
    let y = t;
    for (let i = a; i <= b; i++) {
      tops.push(y);
      y += heights[i] + gap;
    }
  }
  const fits = clusters.every(([a, b, t]) => t >= head - 0.5 && t + height(a, b) <= foot + 0.5);
  return { tops, fits };
}

// ---- The closed list's small book icon (phones) ----------------------------------------------------
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where the small book icon can sit without touching the page: its top outer corner first (the room
 * above the page), then the room below the page number, then an empty stretch of the page-number row. Every
 * spot is checked against everything it must never cover (the page itself, the next page's catchword
 * and the page number) and must lie inside the reader's area. Null when there is no such spot (e.g. a
 * page wider than the screen in landscape): then no icon is drawn, and the reading tools reopen the list.
 */
export function findWordIconSpot({
  area,
  page,
  folio,
  avoid,
  side,
  size,
  inset = 8,
}: {
  /** The reader's area (inside the safe area). */
  area: Box;
  /** The page (its sheet). */
  page: Box;
  /** The row under the page (page number and catchword), if shown. */
  folio: Box | null;
  /** Everything else that must stay uncovered (catchword, page number). */
  avoid: Box[];
  side: "left" | "right";
  size: number;
  inset?: number;
}): { left: number; top: number } | null {
  const outerX = side === "left" ? area.left + inset : area.right - inset - size;
  const innerX = side === "left" ? area.right - inset - size : area.left + inset;
  const centred = (from: number, to: number) => from + (to - from - size) / 2;
  const below = folio ? folio.bottom : page.bottom;
  const candidates: [number, number][] = [
    [outerX, Math.max(area.top + inset, centred(area.top, page.top))],
    [outerX, Math.min(area.bottom - inset - size, centred(below, area.bottom))],
  ];
  if (folio) {
    const y = centred(folio.top, folio.bottom);
    candidates.push([innerX, y], [outerX, y]);
    // Otherwise the empty stretch of that row between the page number and the catchword, at its outer end.
    const taken = avoid.filter((b) => b.top < folio.bottom && folio.top < b.bottom).sort((a, b) => a.left - b.left);
    const edges = [area.left, ...taken.flatMap((b) => [b.left, b.right]), area.right];
    const gaps: [number, number][] = [];
    for (let i = 0; i + 1 < edges.length; i += 2) if (edges[i + 1] - edges[i] >= size + 2 * inset) gaps.push([edges[i], edges[i + 1]]);
    if (side === "right") gaps.reverse();
    for (const [from, to] of gaps) candidates.push([side === "left" ? from + inset : to - inset - size, y]);
  }
  const forbidden = [page, ...avoid];
  for (const [left, top] of candidates) {
    const icon = { left, top, right: left + size, bottom: top + size };
    const inside = icon.left >= area.left && icon.right <= area.right && icon.top >= area.top && icon.bottom <= area.bottom;
    if (inside && !forbidden.some((f) => overlaps(icon, f))) return { left, top };
  }
  return null;
}

// ---- The floating list's width (phones): Narrow, Medium (the default) or Wide — or anything between,
// dragged by its free edge — kept on this device. Only the list changes; the page never moves. -------
export type WordPanelWidthName = "narrow" | "medium" | "wide";
export type WordPanelWidthPref = { preset: WordPanelWidthName } | { px: number };
export interface WordPanelWidths {
  narrow: number;
  medium: number;
  wide: number;
}

const WIDTH_KEY = "dithar:quran:word-meanings:panel-width:v1";
/** Letting go this close (px) to one of the three widths settles on it. */
export const WORD_PANEL_SNAP = 10;
const clampTo = (lo: number, v: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * The three widths for a screen `vw` px wide. Medium is the approved default; Narrow is as slim as the
 * list's own words allow (`contentMin`, measured on the list, with room for one more letter and some
 * air); Wide never takes more than 60% of the screen, so most of the page always shows beside the list.
 */
export function wordPanelWidths(vw: number, contentMin: number): WordPanelWidths {
  const baseMedium = Math.round(clampTo(130, vw * 0.338, 157));
  // What the words need always wins: Narrow never cuts a word, and Medium and Wide are never narrower.
  const narrow = Math.max(Math.ceil(contentMin), Math.round(Math.min(vw * 0.2, baseMedium - 20)));
  const medium = Math.max(baseMedium, narrow);
  const wide = Math.max(Math.round(Math.min(clampTo(180, vw * 0.5, 230), vw * 0.6)), medium);
  return { narrow, medium, wide };
}

export function loadWordPanelWidth(): WordPanelWidthPref {
  try {
    const v = JSON.parse(localStorage.getItem(WIDTH_KEY) ?? "null") as Record<string, unknown> | null;
    if (v && (v.preset === "narrow" || v.preset === "medium" || v.preset === "wide")) return { preset: v.preset };
    if (v && typeof v.px === "number" && Number.isFinite(v.px) && v.px > 0) return { px: v.px };
  } catch {
    // Nothing saved, or unreadable: the default.
  }
  return { preset: "medium" };
}

export function saveWordPanelWidth(pref: WordPanelWidthPref): void {
  try {
    localStorage.setItem(WIDTH_KEY, JSON.stringify(pref));
  } catch {
    // Remembered for this visit only.
  }
}

/** A saved preference as a width on this screen, always within Narrow…Wide. */
export function wordPanelPx(pref: WordPanelWidthPref, w: WordPanelWidths): number {
  return Math.round(clampTo(w.narrow, "preset" in pref ? w[pref.preset] : pref.px, w.wide));
}

/** Where a dragged width settles: within Narrow…Wide, on one of the three if within the snap distance. */
export function settleWordPanelWidth(px: number, w: WordPanelWidths): { px: number; pref: WordPanelWidthPref } {
  const clamped = Math.round(clampTo(w.narrow, px, w.wide));
  const names: WordPanelWidthName[] = ["narrow", "medium", "wide"];
  const near = names.find((n) => Math.abs(w[n] - clamped) <= WORD_PANEL_SNAP);
  return near ? { px: w[near], pref: { preset: near } } : { px: clamped, pref: { px: clamped } };
}

/** The next of the three widths after `px` (a tap on the handle): Narrow → Medium → Wide → Narrow. */
export function nextWordPanelWidth(px: number, w: WordPanelWidths): WordPanelWidthName {
  const names: WordPanelWidthName[] = ["narrow", "medium", "wide"];
  return names.find((n) => w[n] > px + 1) ?? "narrow";
}

// ---- Checking a meanings dataset against the Mushaf (for any licensed source, all 604 pages) --------
// A page's data is accepted only if every entry points at real words of a verse that is on that page,
// in order, with its headword spelling those very words. Nothing is filled in or corrected: a problem
// is reported, and a page with problems shows no meanings.

/** A word's letters only (no diacritics, Qur'anic marks or tatweel; alef and yaa forms unified), to compare spellings across editions. */
export function arabicSkeleton(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[ً-ٰٟۖ-ۭـ]/g, "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, "");
}

export interface MushafReference {
  /** The verses on a page of the 1441H print, in order: [surah, ayah]. */
  pageVerses: (page: number) => readonly (readonly [number, number])[];
  /** A verse's text (Tanzil Uthmani), its words separated by single spaces. */
  verseText: (surah: number, ayah: number) => string | undefined;
}

/** Everything wrong with one page's meanings, measured against the Mushaf. Empty means the page is sound. */
export function wordMeaningsProblems(data: PageWordMeanings, page: number, ref: MushafReference): string[] {
  const problems: string[] = [];
  if (data.page !== page) problems.push(`page is ${data.page}, expected ${page}`);
  const onPage = new Set(ref.pageVerses(page).map(([s, a]) => `${s}:${a}`));
  const seen = new Set<string>();
  let last = "";
  for (const e of data.entries) {
    const at = `${e.surah}:${e.ayah}`;
    const label = `${at} «${e.headword}»`;
    if (!onPage.has(at)) problems.push(`${label}: verse ${at} is not on page ${page}`);
    if (!e.headword.trim() || !e.meaning.trim()) problems.push(`${label}: empty headword or meaning`);
    if (e.line < 1 || e.line > 15) problems.push(`${label}: line ${e.line} outside 1–15`);
    const text = ref.verseText(e.surah, e.ayah);
    const words = text ? text.split(" ") : [];
    const positions = e.words.map((k) => {
      const [s, a, w] = k.split(":").map(Number);
      if (s !== e.surah || a !== e.ayah) problems.push(`${label}: word ${k} belongs to another verse`);
      return w;
    });
    if (positions.some((w) => !Number.isInteger(w) || w < 1 || w > words.length)) problems.push(`${label}: word position outside the verse`);
    else if (positions.some((w, i) => i > 0 && w !== positions[i - 1] + 1)) problems.push(`${label}: words are not consecutive`);
    else if (arabicSkeleton(positions.map((w) => words[w - 1]).join(" ")) !== arabicSkeleton(e.headword))
      problems.push(`${label}: headword does not spell the words it points to («${positions.map((w) => words[w - 1]).join(" ")}»)`);
    const key = entryId(e);
    if (seen.has(key)) problems.push(`${label}: duplicate entry`);
    seen.add(key);
    const order = `${String(e.surah).padStart(3, "0")}:${String(e.ayah).padStart(3, "0")}:${String(positions[0] ?? 0).padStart(3, "0")}`;
    if (order < last) problems.push(`${label}: out of reading order`);
    last = order;
  }
  return problems;
}

export interface WordMeaningsCoverage {
  pages: number;
  covered: number[];
  missing: number[];
  rejected: { page: number; problems: string[] }[];
  entries: number;
}

/**
 * Coverage of a dataset over the whole Mushaf: which pages have sound meanings, which have none, and
 * which were rejected (and why). Missing pages are reported, never filled.
 */
export function wordMeaningsCoverage(byPage: (page: number) => PageWordMeanings | null, totalPages: number, ref: MushafReference): WordMeaningsCoverage {
  const result: WordMeaningsCoverage = { pages: totalPages, covered: [], missing: [], rejected: [], entries: 0 };
  for (let page = 1; page <= totalPages; page++) {
    const data = byPage(page);
    if (!data || data.entries.length === 0) {
      result.missing.push(page);
      continue;
    }
    const problems = wordMeaningsProblems(data, page, ref);
    if (problems.length) result.rejected.push({ page, problems });
    else {
      result.covered.push(page);
      result.entries += data.entries.length;
    }
  }
  return result;
}
