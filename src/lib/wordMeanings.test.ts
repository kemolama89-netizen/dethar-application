// @vitest-environment jsdom
// Word meanings beside the Mushaf (lib/wordMeanings.ts): the off-by-default setting, no source (and no
// data) outside the development server, parsing, reading order and margin placement.
import { afterEach, describe, expect, it } from "vitest";
import { TOTAL_PAGES, pageVerses } from "./quranMeta";
import { QURAN_VERSES } from "./quranText";
// The one-page development prototype lives in prototypes/, which is local only (never committed): its
// tests run where it exists and are skipped elsewhere (CI, a clean checkout).
const prototypePages = import.meta.glob<{ default: unknown }>("../../prototypes/word-margin/page-022.json", { eager: true });
const page22: unknown = Object.values(prototypePages)[0]?.default ?? null;
import {
  arabicSkeleton,
  entryBand,
  wordMeaningsCoverage,
  wordMeaningsProblems,
  type PageWordMeanings,
  findWordIconSpot,
  loadWordPanelWidth,
  nextWordPanelWidth,
  saveWordPanelWidth,
  settleWordPanelWidth,
  wordPanelPx,
  wordPanelWidths,
  layoutMarginNotes,
  loadPageWordMeanings,
  loadWordMeaningsOn,
  outerSide,
  parsePageWordMeanings,
  saveWordMeaningsOn,
  setWordMeaningsSource,
  wordMeaningsAvailable,
} from "./wordMeanings";

// Placeholder strings only: these tests never carry religious text.
const bounds = Array.from({ length: 16 }, (_, i) => 10 + i * 35);
const raw = (entries: unknown[]) => ({ page: 22, source: { titleAr: "مصدر تجريبي" }, lineBounds: bounds, entries });
const entry = (ayah: number, word: number, line: number) => ({ surah: 2, ayah, headword: `h${ayah}-${word}`, meaning: `m${ayah}-${word}`, words: [`2:${ayah}:${word}`], line });

afterEach(() => {
  localStorage.clear();
  setWordMeaningsSource(null);
});

describe("the setting", () => {
  it("is off by default and remembered when turned on or off", () => {
    expect(loadWordMeaningsOn()).toBe(false);
    saveWordMeaningsOn(true);
    expect(loadWordMeaningsOn()).toBe(true);
    saveWordMeaningsOn(false);
    expect(loadWordMeaningsOn()).toBe(false);
  });
});

describe("the source", () => {
  it("is absent outside the development server, so nothing is offered or loaded", async () => {
    expect(wordMeaningsAvailable()).toBe(false);
    expect(await loadPageWordMeanings(22)).toBeNull();
  });

  it("ships no meanings data in public/ or src/", () => {
    const files = Object.keys({
      ...import.meta.glob("/public/**/*word*mean*.json"),
      ...import.meta.glob("/public/**/page-0*.json"),
      ...import.meta.glob("/src/**/*word-mean*.json"),
    });
    expect(files).toEqual([]);
  });

  it("reads the development prototype only behind import.meta.env.DEV", async () => {
    const src = (await import("./wordMeanings.ts?raw")).default as string;
    const refs = src.split("\n").filter((l) => l.includes("prototypes/word-margin/page-"));
    expect(refs.length).toBe(1);
    expect(src).toMatch(/import\.meta\.env\.DEV && import\.meta\.env\.MODE !== "test" \? prototypeSource\(\) : null/);
  });
});

describe("parsing a page", () => {
  it("keeps the source's text unchanged and puts entries in reading order", () => {
    const page = parsePageWordMeanings(raw([entry(143, 4, 3), entry(142, 20, 2), entry(142, 2, 1)]))!;
    expect(page.entries.map((e) => e.headword)).toEqual(["h142-2", "h142-20", "h143-4"]);
    expect(page.entries[0].meaning).toBe("m142-2");
  });

  it("refuses malformed data", () => {
    expect(parsePageWordMeanings(null)).toBeNull();
    expect(parsePageWordMeanings({ ...raw([]), lineBounds: [1, 2, 3] })).toBeNull();
    expect(parsePageWordMeanings(raw([{ ...entry(142, 2, 1), line: 16 }]))).toBeNull();
    expect(parsePageWordMeanings({ ...raw([]), source: {} })).toBeNull();
  });
});

describe("placement", () => {
  it("puts the margin on the page's outer side: right on odd pages, left on even", () => {
    expect(outerSide(21)).toBe("right");
    expect(outerSide(22)).toBe("left");
  });

  it("marks only the lines an entry's words are on", () => {
    const e = { ...parsePageWordMeanings(raw([entry(142, 2, 4)]))!.entries[0], lines: [4, 5] };
    expect(entryBand(e, bounds)).toEqual({ top: bounds[3], bottom: bounds[5] });
  });

  it("keeps notes level with their lines when there is room, in reading order and never overlapping", () => {
    const { tops, fits } = layoutMarginNotes([10, 100, 200], [20, 20, 20], 0, 500);
    expect(fits).toBe(true);
    expect(tops).toEqual([10, 100, 200]);
  });

  it("shares the shift when notes crowd, inside the page's height", () => {
    const { tops, fits } = layoutMarginNotes([100, 100, 100], [30, 30, 30], 0, 500, 4);
    expect(fits).toBe(true);
    for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThanOrEqual(tops[i - 1] + 34);
    expect(tops[0]).toBeLessThan(100);
    expect(tops[2]).toBeGreaterThan(100);
  });

  it("reports when the notes cannot all fit", () => {
    expect(layoutMarginNotes([0, 0, 0], [100, 100, 100], 0, 200).fits).toBe(false);
  });
});

describe("the closed list's small book icon", () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
  const hits = (s: { left: number; top: number }, b: { left: number; top: number; right: number; bottom: number }, size = 28) =>
    s.left < b.right && b.left < s.left + size && s.top < b.bottom && b.top < s.top + size;

  it("sits in the top outer corner when there is room above the page", () => {
    const page = box(7, 100, 383, 709);
    const left = findWordIconSpot({ area: box(0, 0, 390, 844), page, folio: box(7, 709, 383, 739), avoid: [], side: "left", size: 28 })!;
    expect(left).toEqual({ left: 8, top: 36 });
    const right = findWordIconSpot({ area: box(0, 0, 390, 844), page, folio: box(7, 709, 383, 739), avoid: [], side: "right", size: 28 })!;
    expect(right.left).toBe(390 - 8 - 28);
    expect(hits(right, page)).toBe(false);
  });

  it("on a short screen, finds an empty stretch of the page-number row, clear of the catchword and the number", () => {
    const page = box(7, 22, 313, 517);
    const folio = box(7, 517, 313, 547);
    const number = box(290, 520, 306, 545);
    const catchword = box(20, 520, 120, 545);
    const spot = findWordIconSpot({ area: box(0, 0, 320, 568), page, folio, avoid: [number, catchword], side: "right", size: 28 })!;
    expect(spot).not.toBeNull();
    for (const b of [page, number, catchword]) expect(hits(spot, b)).toBe(false);
    expect(spot.top).toBeGreaterThanOrEqual(folio.top);
  });

  it("draws no icon where it could only cover the page (a page wider than the screen)", () => {
    expect(findWordIconSpot({ area: box(0, 0, 844, 390), page: box(-10, -200, 854, 1200), folio: null, avoid: [], side: "left", size: 28 })).toBeNull();
  });
});

describe("the floating list's width", () => {
  it("has Narrow, Medium and Wide for each screen, Wide never over 60% of it", () => {
    expect(wordPanelWidths(320, 103)).toEqual({ narrow: 103, medium: 130, wide: 180 });
    expect(wordPanelWidths(390, 103)).toEqual({ narrow: 103, medium: 132, wide: 195 });
    expect(wordPanelWidths(430, 103)).toEqual({ narrow: 103, medium: 145, wide: 215 });
    for (const vw of [320, 360, 390, 430, 768, 1024]) expect(wordPanelWidths(vw, 103).wide).toBeLessThanOrEqual(vw * 0.6);
  });

  it("never lets Narrow go below what the list's own words need", () => {
    expect(wordPanelWidths(390, 118).narrow).toBe(118);
    // Even wider than Medium would be: Medium and Wide grow with it.
    const w = wordPanelWidths(320, 150);
    expect(w.narrow).toBe(150);
    expect(w.medium).toBeGreaterThanOrEqual(150);
    expect(w.wide).toBeGreaterThanOrEqual(w.medium);
  });

  it("is Medium by default and remembers the reader's choice", () => {
    expect(loadWordPanelWidth()).toEqual({ preset: "medium" });
    saveWordPanelWidth({ preset: "wide" });
    expect(loadWordPanelWidth()).toEqual({ preset: "wide" });
    saveWordPanelWidth({ px: 160 });
    expect(loadWordPanelWidth()).toEqual({ px: 160 });
  });

  it("keeps a saved width within this screen's Narrow…Wide", () => {
    const w = wordPanelWidths(320, 103);
    expect(wordPanelPx({ px: 400 }, w)).toBe(180);
    expect(wordPanelPx({ px: 20 }, w)).toBe(103);
    expect(wordPanelPx({ preset: "medium" }, w)).toBe(130);
  });

  it("settles on one of the three when let go near it, anywhere else in between as it is", () => {
    const w = wordPanelWidths(390, 103);
    expect(settleWordPanelWidth(138, w)).toEqual({ px: 132, pref: { preset: "medium" } });
    expect(settleWordPanelWidth(160, w)).toEqual({ px: 160, pref: { px: 160 } });
    expect(settleWordPanelWidth(500, w)).toEqual({ px: 195, pref: { preset: "wide" } });
  });

  it("steps Narrow → Medium → Wide → Narrow on a tap", () => {
    const w = wordPanelWidths(390, 103);
    expect(nextWordPanelWidth(103, w)).toBe("medium");
    expect(nextWordPanelWidth(132, w)).toBe("wide");
    expect(nextWordPanelWidth(195, w)).toBe("narrow");
  });
});

describe("checking a meanings dataset against the Mushaf", () => {
  const ref = { pageVerses, verseText: (s: number, a: number) => QURAN_VERSES[s - 1]?.[a - 1] };
  const proto = page22 ? parsePageWordMeanings(page22) : null;
  // A page's own words, read from the app's Qur'an text (never typed here); meanings are placeholders.
  const w = (s: number, a: number, n: number) => QURAN_VERSES[s - 1][a - 1].split(" ")[n - 1];
  const page = (entries: PageWordMeanings["entries"], p = 22): PageWordMeanings => ({ page: p, source: { titleAr: "اختبار" }, lineBounds: bounds, entries });
  const e = (s: number, a: number, n: number, extra: Partial<PageWordMeanings["entries"][number]> = {}) => ({ surah: s, ayah: a, headword: w(s, a, n), meaning: "m", words: [`${s}:${a}:${n}`], line: 1, lines: [1], ...extra });

  it("maps all 604 pages: every page has verses, and every one of the 6,236 verses is on exactly one page", () => {
    expect(TOTAL_PAGES).toBe(604);
    const seen = new Map<string, number>();
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      const verses = pageVerses(p);
      expect(verses.length).toBeGreaterThan(0);
      for (const [s, a] of verses) {
        expect(seen.has(`${s}:${a}`)).toBe(false);
        seen.set(`${s}:${a}`, p);
      }
    }
    expect(seen.size).toBe(6236);
    expect(QURAN_VERSES.reduce((n, v) => n + v.length, 0)).toBe(6236);
  });

  it.skipIf(!proto)("accepts the one page there is (22): every headword spells the very words it points to, on that page", () => {
    expect(wordMeaningsProblems(proto!, 22, ref)).toEqual([]);
    expect(proto!.entries).toHaveLength(18);
  });

  it.skipIf(!proto)("compares spellings by their letters only", () => {
    expect(arabicSkeleton(w(2, 142, 2))).toBe(arabicSkeleton(proto!.entries[0].headword));
  });

  it("rejects an entry whose verse is not on the page", () => {
    expect(wordMeaningsProblems(page([e(2, 146, 1)]), 22, ref).join()).toMatch(/not on page 22/);
  });

  it("rejects a headword that does not spell the words it points to", () => {
    expect(wordMeaningsProblems(page([e(2, 142, 2, { words: ["2:142:3"] })]), 22, ref).join()).toMatch(/does not spell/);
  });

  it("rejects word positions outside the verse, from another verse, or not consecutive", () => {
    expect(wordMeaningsProblems(page([e(2, 142, 2, { words: ["2:142:999"] })]), 22, ref).join()).toMatch(/outside the verse/);
    expect(wordMeaningsProblems(page([e(2, 142, 2, { words: ["2:143:2"] })]), 22, ref).join()).toMatch(/another verse/);
    expect(wordMeaningsProblems(page([e(2, 142, 2, { words: ["2:142:2", "2:142:4"] })]), 22, ref).join()).toMatch(/not consecutive/);
  });

  it("rejects duplicates, entries out of reading order, empty meanings and impossible lines", () => {
    expect(wordMeaningsProblems(page([e(2, 142, 2), e(2, 142, 2)]), 22, ref).join()).toMatch(/duplicate/);
    expect(wordMeaningsProblems(page([e(2, 143, 4), e(2, 142, 2)]), 22, ref).join()).toMatch(/reading order/);
    expect(wordMeaningsProblems(page([e(2, 142, 2, { meaning: " " })]), 22, ref).join()).toMatch(/empty/);
    expect(wordMeaningsProblems(page([e(2, 142, 2, { line: 16 })]), 22, ref).join()).toMatch(/line 16/);
  });

  it("reports coverage over all 604 pages, listing missing pages and never filling them", () => {
    const none = wordMeaningsCoverage(() => null, TOTAL_PAGES, ref);
    expect(none).toMatchObject({ pages: 604, covered: [], entries: 0 });
    expect(none.missing).toHaveLength(604);
    // With the local prototype page (where it exists): one page covered.
    if (proto) {
      const one = wordMeaningsCoverage((p) => (p === 22 ? proto : null), TOTAL_PAGES, ref);
      expect(one.covered).toEqual([22]);
      expect(one.entries).toBe(18);
      expect(one.missing).toHaveLength(603);
      expect(one.rejected).toEqual([]);
    }
    const bad = wordMeaningsCoverage((p) => (p === 22 ? page([e(2, 146, 1)]) : null), TOTAL_PAGES, ref);
    expect(bad.covered).toEqual([]);
    expect(bad.rejected[0].page).toBe(22);
  });
});
