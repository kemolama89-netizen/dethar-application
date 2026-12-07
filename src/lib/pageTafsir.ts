// The Tafsir for the whole Mushaf page being read (components/MushafPageTafsir.tsx), in the reader's
// vertical side panel: al-Tafsir al-Muyassar (lib/muyassarTafsir.ts) or Tafsir al-Sa'di
// (lib/saadiTafsir.ts), whichever the reader chose — one at a time. The verses come from the page itself
// (lib/quranMeta.ts pageVerses: the 1441H print's page starts), the Tafsir from the app's verified
// copies through their own loaders. Nothing here writes, shortens or rewords a Tafsir: each verse's text
// is the source's own, as the Tafsir booklet and Basa'ir show it.
//
// Every verse on the page appears exactly once, in order. A comment a source stores identically under
// consecutive verses (al-Muyassar's 28:33–34) is shown once under both verses' numbers, so nothing is
// repeated and no verse is left out. A verse whose Tafsir can't be had is shown with a notice, never
// filled in.
import { pageVerses } from "./quranMeta";
import { getMuyassarVerse, type MuyassarParsed, type MuyassarVerse } from "./muyassarTafsir";
import { getSaadiVerse, type SaadiParsed } from "./saadiTafsir";
import type { TafsirBook } from "./tafsirBooks";

export type PageTafsirItem<P = MuyassarParsed> =
  | {
      status: "found";
      surah: number;
      /** The verses this text explains, in order: one, or consecutive verses explained together. */
      ayahs: number[];
      /** The source's text, unchanged. */
      text: string;
      parsed: P;
    }
  | { status: "unavailable"; surah: number; ayahs: [number] };

interface PageBase {
  page: number;
  /** Every verse on the page, in reading order: [surah, ayah]. */
  verses: [number, number][];
}
export type PageTafsir = (PageBase & { book: "muyassar"; items: PageTafsirItem<MuyassarParsed>[] }) | (PageBase & { book: "saadi"; items: PageTafsirItem<SaadiParsed>[] });

/** One verse's Tafsir as either book's loader gives it. */
type VerseResult<P> = { status: "found"; text: string; parsed: P } | { status: "invalid" | "load-failed" };

/**
 * A page's items from its verses and each verse's Tafsir. Consecutive verses of one surah whose
 * texts are identical (one comment the source stores under each of them) become one item.
 */
export function buildPageItems<P>(verses: [number, number][], tafsir: VerseResult<P>[]): PageTafsirItem<P>[] {
  const items: PageTafsirItem<P>[] = [];
  verses.forEach(([surah, ayah], i) => {
    const t = tafsir[i];
    if (!t || t.status !== "found") {
      items.push({ status: "unavailable", surah, ayahs: [ayah] });
      return;
    }
    const prev = items[items.length - 1];
    if (prev?.status === "found" && prev.surah === surah && prev.ayahs[prev.ayahs.length - 1] === ayah - 1 && prev.text === t.text) {
      prev.ayahs.push(ayah);
      return;
    }
    items.push({ status: "found", surah, ayahs: [ayah], text: t.text, parsed: t.parsed });
  });
  return items;
}

/** al-Muyassar's page, built from its verses' results. */
export function buildPageTafsir(page: number, verses: [number, number][], tafsir: MuyassarVerse[]): PageTafsir {
  return { page, book: "muyassar", verses, items: buildPageItems(verses, tafsir) };
}

const cache = new Map<string, Promise<PageTafsir>>();
const failed = { status: "load-failed" } as const;

/** The page's Tafsir from the chosen book. Never rejects: a verse that can't be loaded is an "unavailable" item. */
export function loadPageTafsir(page: number, book: TafsirBook = "muyassar"): Promise<PageTafsir> {
  const key = `${book}:${page}`;
  let pending = cache.get(key);
  if (!pending) {
    const verses = pageVerses(page);
    pending =
      book === "saadi"
        ? Promise.all(verses.map(([s, a]) => getSaadiVerse(s, a).catch(() => failed))).then((r): PageTafsir => ({ page, book, verses, items: buildPageItems(verses, r) }))
        : Promise.all(verses.map(([s, a]) => getMuyassarVerse(s, a).catch((): MuyassarVerse => failed))).then((r) => buildPageTafsir(page, verses, r));
    // A page with a verse that failed to load is tried again next time, not remembered as missing.
    void pending.then((p) => {
      if (p.items.some((it) => it.status === "unavailable")) cache.delete(key);
    });
    cache.set(key, pending);
  }
  return pending;
}

// ---- Which book the panel shows: al-Muyassar (as before) or al-Sa'di, kept on this device. Its own
// choice: Basa'ir and the booklet keep theirs (lib/tafsirMode.ts), which also offers both together. ----
const BOOK_KEY = "dithar:quran:page-tafsir:book:v1";

export function loadPageTafsirBook(): TafsirBook {
  try {
    return localStorage.getItem(BOOK_KEY) === "saadi" ? "saadi" : "muyassar";
  } catch {
    return "muyassar";
  }
}

export function savePageTafsirBook(book: TafsirBook): void {
  try {
    localStorage.setItem(BOOK_KEY, book);
  } catch {
    // Remembered for this visit only.
  }
}

// ---- The panel's text size: its verses and Tafsir only (not the Mushaf's own zoom), kept on this device.
// Steps around 13px Tafsir text: smallest ≈ 11px, largest ≈ 23px. ----
export const PAGE_TAFSIR_FONT_STEPS: readonly number[] = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
export const PAGE_TAFSIR_FONT_DEFAULT = 1;
const FONT_KEY = "dithar:quran:page-tafsir:font:v1";

export function loadPageTafsirFontScale(): number {
  try {
    const v = Number(localStorage.getItem(FONT_KEY));
    return PAGE_TAFSIR_FONT_STEPS.includes(v) ? v : PAGE_TAFSIR_FONT_DEFAULT;
  } catch {
    return PAGE_TAFSIR_FONT_DEFAULT;
  }
}

export function savePageTafsirFontScale(scale: number): void {
  try {
    localStorage.setItem(FONT_KEY, String(scale));
  } catch {
    // Remembered for this visit only.
  }
}

/** The next step up (1) or down (-1) from `scale`, kept within the smallest and largest. */
export function stepPageTafsirFont(scale: number, dir: 1 | -1): number {
  const i = Math.max(0, PAGE_TAFSIR_FONT_STEPS.indexOf(scale));
  return PAGE_TAFSIR_FONT_STEPS[Math.min(PAGE_TAFSIR_FONT_STEPS.length - 1, Math.max(0, i + dir))];
}

// ---- The setting: the page's Tafsir beside the Mushaf, off unless the reader turns it on (this device) ----
const SETTING_KEY = "dithar:quran:page-tafsir:v1";

export function loadPageTafsirOn(): boolean {
  try {
    return localStorage.getItem(SETTING_KEY) === "1";
  } catch {
    return false;
  }
}

export function savePageTafsirOn(on: boolean): void {
  try {
    localStorage.setItem(SETTING_KEY, on ? "1" : "0");
  } catch {
    // Remembered for this visit only.
  }
}

// ---- The panel, while the feature is on: expanded, or collapsed to its small reopen button (this device).
// Independent of the setting above: closing the panel never turns the feature off, and the panel opens
// collapsed after a restart if it was collapsed. Expanded unless the reader collapsed it. ----
const PANEL_OPEN_KEY = "dithar:quran:page-tafsir:panel-open:v1";

export function loadPageTafsirPanelOpen(): boolean {
  try {
    return localStorage.getItem(PANEL_OPEN_KEY) !== "0";
  } catch {
    return true;
  }
}

export function savePageTafsirPanelOpen(open: boolean): void {
  try {
    localStorage.setItem(PANEL_OPEN_KEY, open ? "1" : "0");
  } catch {
    // Remembered for this visit only.
  }
}

// ---- Where the reader moved the panel (2026-12-07; this device) ----
// Kept as a share of the reader's width and height from the panel's own place (the page's left edge,
// level with its top), not in pixels, so it means the same after the screen turns or another device
// size; the panel re-fits it to the screen each time (MushafSidePanel). {0, 0}: its own place.
const PANEL_OFFSET_KEY = "dithar:quran:page-tafsir:panel-offset:v1";

export interface PanelOffset {
  x: number;
  y: number;
}

const finiteShare = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1;

export function loadPageTafsirPanelOffset(): PanelOffset {
  try {
    const v = JSON.parse(localStorage.getItem(PANEL_OFFSET_KEY) ?? "null") as Partial<PanelOffset> | null;
    if (v && finiteShare(v.x) && finiteShare(v.y)) return { x: v.x, y: v.y };
  } catch {
    // Unreadable: its own place.
  }
  return { x: 0, y: 0 };
}

export function savePageTafsirPanelOffset(offset: PanelOffset): void {
  try {
    if (!finiteShare(offset.x) || !finiteShare(offset.y)) return;
    localStorage.setItem(PANEL_OFFSET_KEY, JSON.stringify({ x: offset.x, y: offset.y }));
  } catch {
    // Remembered for this visit only.
  }
}

/**
 * The panel's move (px) kept inside the room it may use: [natural] is where it sits unmoved, [room] the
 * reader's area it must stay within (both in the same coordinates). A panel larger than the room keeps
 * its own place on that axis.
 */
export function clampPanelMove(
  move: { x: number; y: number },
  natural: { left: number; top: number; width: number; height: number },
  room: { left: number; top: number; right: number; bottom: number },
): { x: number; y: number } {
  const axis = (v: number, start: number, size: number, min: number, max: number) => {
    const lo = min - start;
    const hi = max - size - start;
    if (hi < lo) return 0;
    return Math.round(Math.min(hi, Math.max(lo, v)));
  };
  return { x: axis(move.x, natural.left, natural.width, room.left, room.right), y: axis(move.y, natural.top, natural.height, room.top, room.bottom) };
}

// ---- Where the reader moved the closed panel's round icon (2026-12-07; this device) ----
// Kept as a share of the room it may move in (0 = the area's left/top edge, 1 = its right/bottom edge),
// not in pixels, so it means the same after the screen turns. null: never moved — its own place beside the page.
const ICON_PLACE_KEY = "dithar:quran:page-tafsir:icon-place:v1";
const unitShare = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

export function loadPageTafsirIconPlace(): PanelOffset | null {
  try {
    const v = JSON.parse(localStorage.getItem(ICON_PLACE_KEY) ?? "null") as Partial<PanelOffset> | null;
    if (v && unitShare(v.x) && unitShare(v.y)) return { x: v.x, y: v.y };
  } catch {
    // Unreadable: its own place.
  }
  return null;
}

export function savePageTafsirIconPlace(place: PanelOffset): void {
  try {
    if (!unitShare(place.x) || !unitShare(place.y)) return;
    localStorage.setItem(ICON_PLACE_KEY, JSON.stringify({ x: place.x, y: place.y }));
  } catch {
    // Remembered for this visit only.
  }
}

type Rect = { left: number; top: number; right: number; bottom: number };

/** The icon's place as shares of its room, and back (the room: [area] less the icon's own size). */
export function iconPlaceShare(pos: { left: number; top: number }, size: number, area: Rect): PanelOffset {
  const share = (v: number, from: number, span: number) => (span <= 0 ? 0 : Math.min(1, Math.max(0, (v - from) / span)));
  return { x: share(pos.left, area.left, area.right - area.left - size), y: share(pos.top, area.top, area.bottom - area.top - size) };
}
export function iconPlaceFromShare(place: PanelOffset, size: number, area: Rect): { left: number; top: number } {
  return { left: area.left + place.x * Math.max(0, area.right - area.left - size), top: area.top + place.y * Math.max(0, area.bottom - area.top - size) };
}

/**
 * Where the icon may rest: kept inside [area] (never off the screen); and where it would cover the page
 * or anything in [avoid] (the page number, the catchword), moved to the nearest spot just clear of them,
 * if the area has one. Where none exists (a page filling the screen), it stays where it was put, inside the area.
 */
export function settleIcon(pos: { left: number; top: number }, size: number, area: Rect, avoid: readonly Rect[], gap = 4): { left: number; top: number } {
  const clamp = (v: number, lo: number, hi: number) => (hi < lo ? lo : Math.min(hi, Math.max(lo, v)));
  const inArea = (p: { left: number; top: number }) => ({ left: clamp(p.left, area.left, area.right - size), top: clamp(p.top, area.top, area.bottom - size) });
  const hits = (p: { left: number; top: number }) => avoid.filter((b) => p.left < b.right && b.left < p.left + size && p.top < b.bottom && b.top < p.top + size);
  const fits = (p: { left: number; top: number }) => p.left >= area.left - 0.5 && p.top >= area.top - 0.5 && p.left + size <= area.right + 0.5 && p.top + size <= area.bottom + 0.5;
  const here = inArea(pos);
  const covered = hits(here);
  if (!covered.length) return { left: Math.round(here.left), top: Math.round(here.top) };
  const options: { left: number; top: number }[] = [];
  for (const b of avoid) {
    options.push(
      { left: b.left - gap - size, top: here.top },
      { left: b.right + gap, top: here.top },
      { left: here.left, top: b.top - gap - size },
      { left: here.left, top: b.bottom + gap },
    );
  }
  const clear = options.map((o) => ({ left: clamp(o.left, area.left, area.right - size), top: clamp(o.top, area.top, area.bottom - size) })).filter((o) => fits(o) && !hits(o).length);
  if (!clear.length) return { left: Math.round(here.left), top: Math.round(here.top) };
  const dist = (o: { left: number; top: number }) => Math.hypot(o.left - here.left, o.top - here.top);
  const best = clear.reduce((a, o) => (dist(o) < dist(a) ? o : a));
  return { left: Math.round(best.left), top: Math.round(best.top) };
}

/** Test seam. */
export function resetPageTafsirCacheForTesting(): void {
  cache.clear();
}
