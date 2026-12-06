// The Mushaf page head (2026-12-06): Surah · Juz · Hizb · Quarter, from the page's first verse.
//
// Where a page begins is the edition the reader SHOWS — the 1441H King Fahd print
// (kfqc-hafs-1441-pages.json), which breaks 25 pages differently from the older print Quran.com uses
// (quranText.test.ts pins those 25). So each page's first verse is taken from the 1441H data, and the
// Juz, Hizb and quarter that verse falls in are checked, for all 604 pages, against an independent
// source: Quran.com's first verse of each juz and each quarter-hizb (fixtures of 2026-10-16/19).
import { describe, expect, it } from "vitest";
import quranComPages from "./__fixtures__/quran-com-pages.json";
import mushafPages from "../data/quran/kfqc-hafs-1441-pages.json";
import quranComRub from "./__fixtures__/quran-com-rub-el-hizb.json";
import { SURAH_META, TOTAL_PAGES, hizbOf, juzOf, pageVerses, quarterOf } from "./quranMeta";

type Ref = [number, number];
const parse = (k: string): Ref => k.split(":").map(Number) as Ref;
const pages = (quranComPages as { pageStarts: string[] }).pageStarts.map(parse);
const juzs = (quranComPages as { juzStarts: string[] }).juzStarts.map(parse);
const rubs = (quranComRub as unknown as { quarters: { start: Ref }[] }).quarters.map((q) => q.start);
const atOrBefore = (a: Ref, b: Ref) => a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
/** 1-based index of the last start at or before [v], from the Quran.com lists alone. */
const lastIndex = (starts: Ref[], v: Ref) => starts.reduce((found, s, i) => (atOrBefore(s, v) ? i + 1 : found), 0);

/** What the reader shows above page [p]. */
function head(p: number) {
  const [surah, ayah] = pageVerses(p)[0];
  const q = quarterOf(surah, ayah)!;
  return { surah, juz: juzOf(surah, ayah), hizb: hizbOf(surah, ayah), quarter: q.part + 1, hizbOfQuarter: q.hizb };
}

describe("the Mushaf page head", () => {
  it("begins each page where the 1441H print does (the page images shown)", () => {
    expect((mushafPages as { edition: string }).edition).toBe("King Fahd Complex, Madinah Mushaf (Hafs), 1441H");
    const starts = (mushafPages as unknown as { pageStarts: Ref[] }).pageStarts;
    expect(starts.length).toBeGreaterThanOrEqual(TOTAL_PAGES);
    for (let p = 1; p <= TOTAL_PAGES; p++) expect(pageVerses(p)[0], `page ${p}`).toEqual(starts[p - 1]);
    // The older print (Quran.com) differs only on the 25 known pages (quranText.test.ts).
    expect(pages.filter((s, i) => s.join(":") !== pageVerses(i + 1)[0].join(":"))).toHaveLength(25);
  });

  it("names the Juz, Hizb and quarter of each page's first verse as Quran.com does, on all 604 pages", () => {
    const wrong: string[] = [];
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      const first = pageVerses(p)[0] as Ref;
      const rub = lastIndex(rubs, first);
      const expected = { surah: first[0], juz: lastIndex(juzs, first), hizb: Math.ceil(rub / 4), quarter: ((rub - 1) % 4) + 1, hizbOfQuarter: Math.ceil(rub / 4) };
      const got = head(p);
      if (JSON.stringify(got) !== JSON.stringify(expected)) wrong.push(`page ${p}: ${JSON.stringify(got)} vs ${JSON.stringify(expected)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("representative pages", () => {
    // A page that begins a surah: Aal Imran on page 50.
    expect(pageVerses(50)[0]).toEqual([3, 1]);
    expect(head(50)).toMatchObject({ surah: 3, juz: 3, hizb: 5, quarter: 4 });
    // A page that begins in the middle of a surah, with no division beginning on it: page 23 (al-Baqara 2:146).
    expect(head(23)).toMatchObject({ surah: 2, juz: 2, hizb: 3, quarter: 1 });
    // A page that begins a juz (and so a hizb): page 22, juz 2 at 2:142.
    expect(head(22)).toMatchObject({ surah: 2, juz: 2, hizb: 3, quarter: 1 });
    // A page that begins a hizb inside a juz: page 32, hizb 4 at 2:203.
    expect(pageVerses(32)[0]).toEqual([2, 203]);
    expect(head(32)).toMatchObject({ surah: 2, juz: 2, hizb: 4, quarter: 1 });
    // The last page: an-Nas's page begins with al-Ikhlas.
    expect(head(604)).toMatchObject({ surah: 112, juz: 30, hizb: 60, quarter: 4 });
    expect(SURAH_META[112 - 1].nameAr).toBeTruthy();
  });

  it("quarterOf agrees with hizbOf for every verse that begins a page", () => {
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      const [s, a] = pageVerses(p)[0];
      expect(quarterOf(s, a)!.hizb, `page ${p}`).toBe(hizbOf(s, a));
    }
    expect(quarterOf(0, 1)).toBeNull();
    expect(quarterOf(2, 999)).toBeNull();
  });
});
