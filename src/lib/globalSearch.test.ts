// @vitest-environment jsdom
// Global search (lib/globalSearch.ts): it finds what the app ships, opens each
// result's own place, and never changes a character of the text it shows.
import { describe, expect, it } from "vitest";
import { normalizeForSearch, prepareQuery, searchContent, searchTafsir, TAFSIR_MAX_HITS } from "./globalSearch";
import type { SearchHit } from "./globalSearch";
import { writtenAdhkarItems } from "../data/written-adhkar";
import { reminderCandidates, reminderPool } from "./reminderContent";
import { searchQuran } from "./quranSearch";
import { loadSaadiSurah } from "./saadiTafsir";

const joined = (h: SearchHit) => h.excerpt!.segments.map((s) => s.text).join("");
const matched = (h: SearchHit) => h.excerpt!.segments.filter((s) => s.match).map((s) => s.text).join("");

describe("normalisation", () => {
  it("drops marks and tatweel and unifies the letter forms people type alike", () => {
    expect(normalizeForSearch("أَسْتَغْفِرُ ٱللَّهَ")).toBe("استغفر الله");
    expect(normalizeForSearch("مُوسَىٰ")).toBe("موسي");
    expect(normalizeForSearch("الصلاة")).toBe(normalizeForSearch("الصلاه"));
    expect(normalizeForSearch("مؤمن رئيس")).toBe("مومن رييس");
    expect(normalizeForSearch("Morning  ADHKAR")).toBe("morning adhkar");
  });

  it("needs two letters, and tells Arabic from Latin", () => {
    expect(prepareQuery("ا").ok).toBe(false);
    expect(prepareQuery("الله")).toMatchObject({ ok: true, arabic: true });
    expect(prepareQuery("dua")).toMatchObject({ ok: true, arabic: false });
  });
});

describe("the Qur'an", () => {
  it("finds a surah by its Arabic name, its transliteration or its English name, opening at its first verse", () => {
    for (const q of ["الكهف", "سورة الكهف", "kahf", "Surah Kahf", "the cave"]) {
      const hit = searchContent(q, "ar").find((h) => h.key === "surah:18");
      expect(hit, q).toBeDefined();
      expect(hit!.target).toEqual({ kind: "quran", surah: 18, ayah: 1 });
    }
  });

  it("finds verses exactly as the reader's own search does, opening the verse with its matched words", () => {
    const verses = searchContent("الصلاة", "ar").filter((h) => h.verse);
    const reader = searchQuran("الصلاة");
    expect(verses.map((h) => h.key)).toEqual(reader.map((h) => `verse:${h.surah}:${h.ayah}`));
    const first = verses[0];
    expect(first.target).toEqual({ kind: "quran", surah: reader[0].surah, ayah: reader[0].ayah, found: reader[0].matched.map((i) => reader[0].words[i]) });
    expect(first.verse!.words).toBe(reader[0].words); // the verse's own words, untouched
  });
});

describe("the Adhkar, duas, Hadiths and reminders", () => {
  it("finds a Written Adhkar card without its vowel marks, and opens that very card", () => {
    const item = writtenAdhkarItems.morning[0];
    const word = normalizeForSearch(item.text_ar).split(" ").find((w) => w.length >= 4)!;
    const hit = searchContent(word, "ar").find((h) => h.key === `written:morning:${item.id}`);
    expect(hit).toBeDefined();
    expect(hit!.target).toEqual({ kind: "written", category: "morning", itemId: item.id });
    // The excerpt is the card's own text, character for character.
    expect(item.text_ar.includes(joined(hit!))).toBe(true);
    expect(normalizeForSearch(matched(hit!))).toBe(word);
  });

  it("shows only the published, audited reminder items — every excerpt the source's own characters", () => {
    const published = new Set(reminderPool().map((i) => i.id));
    const unpublished = reminderCandidates().filter((i) => !published.has(i.id) && i.category === "hadith");
    for (const q of ["الله", "النبي", "رسول"]) {
      for (const h of searchContent(q, "ar").filter((x) => x.target.kind === "reminder")) {
        const id = (h.target as { id: string }).id;
        expect(published.has(id), id).toBe(true);
        const item = reminderPool().find((i) => i.id === id)!;
        expect(item.textAr.includes(joined(h)), id).toBe(true);
      }
    }
    // An unpublished Hadith's own wording finds nothing that opens it.
    for (const item of unpublished.slice(0, 5)) {
      const phrase = normalizeForSearch(item.textAr).split(" ").slice(0, 4).join(" ");
      expect(searchContent(phrase, "ar").some((h) => h.target.kind === "reminder" && (h.target as { id: string }).id === item.id)).toBe(false);
    }
  });

  it("files duas, Hadiths and the other reminders under their own filters", () => {
    const pool = reminderPool();
    const dua = pool.find((i) => i.category === "dua")!;
    const hadith = pool.find((i) => i.category === "hadith")!;
    const phrase = (t: string) => normalizeForSearch(t).split(" ").slice(0, 3).join(" ");
    expect(searchContent(phrase(dua.textAr), "ar").find((h) => h.key === `reminder:${dua.id}`)?.category).toBe("duas");
    expect(searchContent(phrase(hadith.textAr), "ar").find((h) => h.key === `reminder:${hadith.id}`)?.category).toBe("hadith");
  });
});

describe("Settings", () => {
  it("finds a Settings page by its title or description, in Arabic or English, and opens that page", () => {
    expect(searchContent("الموقع", "ar").find((h) => h.category === "settings")?.target).toEqual({ kind: "settings", view: "location" });
    expect(searchContent("adhan", "en").filter((h) => h.category === "settings").map((h) => (h.target as { view: string }).view)).toContain("adhan-audio");
    expect(searchContent("widget", "en").filter((h) => h.category === "settings").map((h) => (h.target as { view: string }).view)).toContain("widget");
  });
});

describe("the Tafsir", () => {
  it("searches both books, opening the verse's Tafsir in the book the words are in, the excerpt as written", async () => {
    const surah = await loadSaadiSurah(112);
    const text = surah!.ayat[0].text;
    const hits: SearchHit[] = [];
    let finished = false;
    await searchTafsir("انحصرت فيه الأحدية", "ar", (batch, done) => {
      hits.push(...batch);
      finished = done;
    }, () => false);
    expect(finished).toBe(true);
    const hit = hits.find((h) => h.key === "tafsir:saadi:112:1");
    expect(hit).toBeDefined();
    expect(hit!.target).toEqual({ kind: "tafsir", surah: 112, ayah: 1, book: "saadi" });
    expect(text.includes(joined(hit!).replace(/\n/g, "\n"))).toBe(true);
    expect(normalizeForSearch(matched(hit!))).toBe(normalizeForSearch("انحصرت فيه الأحدية"));
  }, 60_000);

  it("stops at its limit for a very common word, and skips a Latin query", async () => {
    let count = 0;
    let capped = false;
    await searchTafsir("الله", "ar", (batch, _done, c) => {
      count += batch.length;
      capped = capped || c;
    }, () => false);
    expect(count).toBe(TAFSIR_MAX_HITS);
    expect(capped).toBe(true);
    let latin = -1;
    await searchTafsir("mercy", "en", (batch) => (latin = batch.length), () => false);
    expect(latin).toBe(0);
  }, 60_000);
});
