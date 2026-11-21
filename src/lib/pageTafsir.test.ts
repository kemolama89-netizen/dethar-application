// The page's al-Tafsir al-Muyassar (lib/pageTafsir.ts): every verse of the page once, in order, each
// with the app's verified Tafsir exactly as stored; a comment the source gives two verses together is
// shown once under both; a verse without a Tafsir is marked unavailable, never filled in.
import { afterEach, describe, expect, it } from "vitest";
import { buildPageTafsir, loadPageTafsir, resetPageTafsirCacheForTesting } from "./pageTafsir";
import { pageVerses, TOTAL_PAGES, SURAH_META } from "./quranMeta";
import { joinMuyassarParsed, parseMuyassarText, type MuyassarParsed, type MuyassarVerse } from "./muyassarTafsir";
import { joinSaadiParsed, type SaadiParsed } from "./saadiTafsir";
import kfgqpcText from "../data/quran/kfgqpc-hafs-text.json";

const FILES = import.meta.glob<{ surah: number; ayat: { ayah: number; text: string }[] }>("../data/tafsir/muyassar-kfgqpc/surah-*.json", { eager: true, import: "default" });
const stored = (surah: number, ayah: number) => FILES[`../data/tafsir/muyassar-kfgqpc/surah-${surah}.json`].ayat.find((a) => a.ayah === ayah)!.text;
const SAADI = import.meta.glob<{ surah: number; ayat: { ayah: number; text: string }[] }>("../data/tafsir/saadi-itqan/surah-*.json", { eager: true, import: "default" });
const storedSaadi = (surah: number, ayah: number) => SAADI[`../data/tafsir/saadi-itqan/surah-${surah}.json`].ayat.find((a) => a.ayah === ayah)!.text;

afterEach(() => resetPageTafsirCacheForTesting());

/** Each verse an item covers, in order, as "s:a". */
const covered = (items: { surah: number; ayahs: number[] }[]) => items.flatMap((i) => i.ayahs.map((a) => `${i.surah}:${a}`));

describe("which verses a page has", () => {
  it("puts every one of the 6,236 verses on exactly one page, in order, with no gap or repeat", () => {
    const all = Array.from({ length: TOTAL_PAGES }, (_, i) => pageVerses(i + 1)).flat().map(([s, a]) => `${s}:${a}`);
    const expected = SURAH_META.flatMap((m, i) => Array.from({ length: m.ayahCount }, (_, a) => `${i + 1}:${a + 1}`));
    expect(all).toEqual(expected);
  });

  it("agrees, verse by verse, with the King Fahd Complex's own page numbers: no verse runs onto another page", () => {
    const pageOf = new Map<string, number>();
    for (let p = 1; p <= TOTAL_PAGES; p++) for (const [s, a] of pageVerses(p)) pageOf.set(`${s}:${a}`, p);
    const differ = (kfgqpcText as unknown as [number, number, number, string][]).filter(([s, a, page]) => pageOf.get(`${s}:${a}`) !== page);
    expect(differ).toEqual([]);
  });
});

describe("building a page's items", () => {
  const found = (text: string): MuyassarVerse => {
    const parsed = parseMuyassarText(text);
    return { status: "found", text, parsed, together: parsed.verses.length > 1 ? parsed.verses : [] };
  };

  it("keeps the verses' order and each text as given; a verse with no Tafsir is unavailable, not filled in", () => {
    const p = buildPageTafsir(9, [[1, 6], [1, 7], [2, 1]], [found("[6] a"), { status: "load-failed" }, found("[1] c")]);
    expect(p.items).toEqual([
      expect.objectContaining({ status: "found", surah: 1, ayahs: [6], text: "[6] a" }),
      { status: "unavailable", surah: 1, ayahs: [7] },
      expect.objectContaining({ status: "found", surah: 2, ayahs: [1], text: "[1] c" }),
    ]);
  });

  it("shows a comment stored under two consecutive verses once, under both — and never joins different texts", () => {
    const same = "[33، 34] x";
    const p = buildPageTafsir(1, [[28, 32], [28, 33], [28, 34], [28, 35]], [found("[32] w"), found(same), found(same), found("[35] y")]);
    expect(p.items.map((i) => i.ayahs)).toEqual([[32], [33, 34], [35]]);
    expect(covered(p.items)).toEqual(["28:32", "28:33", "28:34", "28:35"]);
    // The same words in two different surahs, or not side by side, stay apart.
    const apart = buildPageTafsir(1, [[1, 7], [2, 1]], [found("z"), found("z")]);
    expect(apart.items).toHaveLength(2);
  });
});

describe("a page's Tafsir from the app's verified copy", () => {
  /** Loads a page and checks it: every verse once, in order, each text byte-for-byte the stored one. */
  const check = async (page: number) => {
    const p = await loadPageTafsir(page);
    expect(covered(p.items)).toEqual(pageVerses(page).map(([s, a]) => `${s}:${a}`));
    for (const item of p.items) {
      expect(item.status).toBe("found");
      if (item.status !== "found") continue;
      for (const a of item.ayahs) expect(item.text).toBe(stored(item.surah, a));
      expect(joinMuyassarParsed(item.parsed as MuyassarParsed)).toBe(item.text);
    }
    return p;
  };

  it("page 1 (al-Fatiha): its seven verses", async () => {
    const p = await check(1);
    expect(p.items.map((i) => i.ayahs[0])).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("a page of many verses, and a page that ends one surah and begins the next (2:1–5 on page 2; page 106)", async () => {
    expect((await check(2)).items).toHaveLength(5);
    const p = await check(106);
    expect(new Set(p.items.map((i) => i.surah)).size).toBe(2);
  });

  it("page 389: 28:33 and 28:34, explained together by the source, appear once under both numbers", async () => {
    const p = await check(389);
    const together = p.items.filter((i) => i.ayahs.length > 1);
    expect(together.map((i) => `${i.surah}:${i.ayahs.join(",")}`)).toEqual(["28:33,34"]);
  });

  it("page 565: 68:21 and 68:22 have different texts in the source, so each keeps its own", async () => {
    const p = await check(565);
    expect(p.items.find((i) => i.ayahs.includes(21))!.ayahs).toEqual([21]);
    expect(p.items.find((i) => i.ayahs.includes(22))!.ayahs).toEqual([22]);
  });

  it("the last page, 604 (al-Ikhlas, al-Falaq, al-Nas)", async () => {
    const p = await check(604);
    expect([...new Set(p.items.map((i) => i.surah))]).toEqual([112, 113, 114]);
  });

  it("every page of the Mushaf: all 6,236 verses, each once, with its stored text", async () => {
    const seen: string[] = [];
    for (let page = 1; page <= TOTAL_PAGES; page++) {
      const p = await loadPageTafsir(page);
      for (const item of p.items) {
        expect(item.status).toBe("found");
        if (item.status === "found") for (const a of item.ayahs) expect(item.text).toBe(stored(item.surah, a));
      }
      seen.push(...covered(p.items));
    }
    expect(seen).toHaveLength(6236);
    expect(new Set(seen).size).toBe(6236);
  });
});

describe("a page's Tafsir al-Sa'di from the app's verified copy", () => {
  const check = async (page: number) => {
    const p = await loadPageTafsir(page, "saadi");
    expect(p.book).toBe("saadi");
    expect(covered(p.items)).toEqual(pageVerses(page).map(([s, a]) => `${s}:${a}`));
    for (const item of p.items) {
      expect(item.status).toBe("found");
      if (item.status !== "found") continue;
      for (const a of item.ayahs) expect(item.text).toBe(storedSaadi(item.surah, a));
      expect(joinSaadiParsed(item.parsed as SaadiParsed)).toBe(item.text);
    }
    return p;
  };

  it("page 1, page 2, a page with two surahs (106) and the last page (604)", async () => {
    expect((await check(1)).items.map((i) => i.ayahs[0])).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect((await check(2)).items).toHaveLength(5);
    expect(new Set((await check(106)).items.map((i) => i.surah)).size).toBe(2);
    expect([...new Set((await check(604)).items.map((i) => i.surah))]).toEqual([112, 113, 114]);
  });

  it("is never mixed with al-Muyassar: the same page, each book's own text", async () => {
    const [m, s] = await Promise.all([loadPageTafsir(2, "muyassar"), loadPageTafsir(2, "saadi")]);
    expect(m.book).toBe("muyassar");
    expect(s.book).toBe("saadi");
    for (let i = 0; i < m.items.length; i++) {
      const a = m.items[i], b = s.items[i];
      if (a.status === "found" && b.status === "found") {
        expect(a.text).toBe(stored(a.surah, a.ayahs[0]));
        expect(b.text).toBe(storedSaadi(b.surah, b.ayahs[0]));
        expect(a.text).not.toBe(b.text);
      }
    }
  });

  it("every page of the Mushaf: all 6,236 verses, each once, with its stored text", async () => {
    const seen: string[] = [];
    for (let page = 1; page <= TOTAL_PAGES; page++) {
      const p = await loadPageTafsir(page, "saadi");
      for (const item of p.items) {
        expect(item.status).toBe("found");
        if (item.status === "found") for (const a of item.ayahs) expect(item.text).toBe(storedSaadi(item.surah, a));
      }
      seen.push(...covered(p.items));
    }
    expect(seen).toHaveLength(6236);
    expect(new Set(seen).size).toBe(6236);
  });
});

describe("the panel's text size", () => {
  it("steps between the smallest and largest, and starts at the default", async () => {
    const { PAGE_TAFSIR_FONT_STEPS, PAGE_TAFSIR_FONT_DEFAULT, loadPageTafsirFontScale, stepPageTafsirFont } = await import("./pageTafsir");
    expect(PAGE_TAFSIR_FONT_STEPS[0]).toBe(0.85);
    expect(PAGE_TAFSIR_FONT_STEPS[PAGE_TAFSIR_FONT_STEPS.length - 1]).toBe(1.75);
    expect(stepPageTafsirFont(1, 1)).toBe(1.15);
    expect(stepPageTafsirFont(1, -1)).toBe(0.85);
    expect(stepPageTafsirFont(0.85, -1)).toBe(0.85);
    expect(stepPageTafsirFont(1.75, 1)).toBe(1.75);
    // Without storage (this environment has none), the default; saving is covered by the reader's UI test.
    expect(loadPageTafsirFontScale()).toBe(PAGE_TAFSIR_FONT_DEFAULT);
  });
});
