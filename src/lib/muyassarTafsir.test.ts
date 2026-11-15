import { describe, expect, it } from "vitest";
import manifest from "../data/tafsir/muyassar-kfgqpc/manifest.json";
import saadiManifest from "../data/tafsir/saadi-itqan/manifest.json";
import samples from "./__fixtures__/muyassar-source-samples.json";
import { getMuyassarVerse, joinMuyassarParsed, loadMuyassarSurah, muyassarTextForSharing, muyassarTextOutsideApp, parseMuyassarText } from "./muyassarTafsir";
import { surahMeta } from "./quranMeta";

const sha256 = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The source's own exceptions, kept unchanged (scripts/tafsir/import-kfgqpc-muyassar.py lists the same). */
const NO_OPENING_BRACKET = ["26:99", "38:83", "50:44", "82:8", "95:3"];
const SHARED: Record<string, number[]> = { "28:33": [33, 34], "28:34": [33, 34], "68:22": [21, 22] };

describe("al-Tafsir al-Muyassar from the King Fahd Complex (Itqan asset 144)", () => {
  it("is the package's own file, and every surah is the imported text", () => {
    expect(manifest.sourceSha256).toBe("443a6927dbbf9df0fb63792dc83b83511f7d308f3ec322c9230fbebfe3c69c86");
    expect(Object.keys(manifest.surahs)).toHaveLength(114);
  });

  it("has all 6,236 verses, each joining back to its exact characters and naming its own verse", async () => {
    let verses = 0;
    const noBracket: string[] = [];
    const shared: Record<string, number[]> = {};
    for (let surah = 1; surah <= 114; surah++) {
      const data = (await loadMuyassarSurah(surah))!;
      const entry = (manifest.surahs as Record<string, { verses: number; contentSha256: string }>)[surah];
      expect(data.surah).toBe(surah);
      expect(data.ayat).toHaveLength(entry.verses);
      expect(data.ayat).toHaveLength(surahMeta(surah)!.ayahCount);
      expect(data.ayat.map((a) => a.ayah)).toEqual(Array.from({ length: entry.verses }, (_, i) => i + 1));
      expect(await sha256(data.ayat.map((a) => a.text).join(""))).toBe(entry.contentSha256);
      for (const { ayah, text } of data.ayat) {
        verses++;
        const parsed = parseMuyassarText(text);
        if (joinMuyassarParsed(parsed) !== text) throw new Error(`${surah}:${ayah} did not join back`);
        if (!parsed.verses.includes(ayah)) throw new Error(`${surah}:${ayah} does not name its own verse`);
        if (parsed.runs[0].kind !== "marker") throw new Error(`${surah}:${ayah} has no opening number`);
        if (!parsed.runs[0].text.startsWith("[")) noBracket.push(`${surah}:${ayah}`);
        if (parsed.verses.length > 1) shared[`${surah}:${ayah}`] = parsed.verses;
        if (!muyassarTextForSharing(parsed).replace(parsed.runs[0].text, "").trim()) throw new Error(`${surah}:${ayah} is empty`);
      }
    }
    expect(verses).toBe(6236);
    expect(noBracket).toEqual(NO_OPENING_BRACKET);
    expect(shared).toEqual(SHARED);
  }, 60_000);

  it("sets the quoted Qur'an apart without losing a character", () => {
    const source = "[3] <span class='aya'>ﵡٱلرَّحۡمَٰنِﵠ</span> ذي الرحمة";
    const parsed = parseMuyassarText(source);
    expect(parsed.runs.map((r) => r.kind)).toEqual(["marker", "text", "quran", "text"]);
    expect(parsed.verses).toEqual([3]);
    expect(joinMuyassarParsed(parsed)).toBe(source);
    expect(muyassarTextForSharing(parsed)).toBe("[3] ﵡٱلرَّحۡمَٰنِﵠ ذي الرحمة");
  });

  it("for text leaving the app, swaps only the Complex's two bracket glyphs for the standard ornate brackets", async () => {
    let swapped = 0;
    for (let surah = 1; surah <= 114; surah++) {
      for (const { ayah, text } of (await loadMuyassarSurah(surah))!.ayat) {
        const parsed = parseMuyassarText(text);
        const shown = muyassarTextForSharing(parsed);
        const outside = muyassarTextOutsideApp(parsed);
        if (shown.length !== outside.length || /[ﵠﵡ]/.test(outside)) throw new Error(`${surah}:${ayah}`);
        for (let i = 0; i < shown.length; i++) {
          if (shown[i] === outside[i]) continue;
          const pair = shown[i] + outside[i];
          if (pair !== "ﵡ﴿" && pair !== "ﵠ﴾") throw new Error(`${surah}:${ayah} changed U+${shown.charCodeAt(i).toString(16)}`);
          swapped++;
        }
      }
    }
    // 47 quotations, each opened and closed.
    expect(swapped).toBe(94);
  }, 60_000);

  it("keeps the source's slips rather than repairing them", async () => {
    const v = await getMuyassarVerse(26, 99);
    expect(v.status === "found" && v.text.startsWith("99]")).toBe(true);
    expect(v.status === "found" && v.parsed.runs[0].text).toBe("99]");
  });

  it("says when a comment covers verses together, and refuses verses that don't exist", async () => {
    const both = await getMuyassarVerse(28, 34);
    expect(both.status === "found" && both.together).toEqual([33, 34]);
    const alone = await getMuyassarVerse(68, 21);
    expect(alone.status === "found" && alone.together).toEqual([]);
    expect((await getMuyassarVerse(1, 8)).status).toBe("invalid");
    expect((await getMuyassarVerse(115, 1)).status).toBe("invalid");
  });

  it("matches the Complex's XML copy, read separately from the zip, for sample verses (9:118 is the one the CSV misquotes)", async () => {
    for (const [key, source] of Object.entries(samples.verses)) {
      const [surah, ayah] = key.split(":").map(Number);
      const v = await getMuyassarVerse(surah, ayah);
      expect(v.status === "found" && v.text, key).toBe(source);
    }
    expect(Object.keys(samples.verses)).toHaveLength(7);
  });

  it("leaves al-Sa'di's data as it was", () => {
    expect(saadiManifest.sourceSha256).toBe("619759cf37bd69b94a54bb3595cbcb9910200785b581299a69a52ba498f2db89");
  });
});
