// al-Tafsir al-Muyassar for every verse, from the King Fahd Complex's package on Itqan
// (src/data/tafsir/muyassar-kfgqpc, imported by scripts/tafsir/import-kfgqpc-muyassar.py,
// verified there against Tanzil and the app's own KFGQPC text). Offline: the files ship
// with the app, one chunk per surah, loaded only when opened. Independent of al-Sa'di
// (lib/saadiTafsir.ts): its own files, its own cache.
//
// The licence (CC BY-NC-ND) allows no derivatives and this is a Tafsir, so nothing here
// changes a word. parseMuyassarText only divides a verse's text for layout: the opening
// verse number, the commentary, and the Qur'an it quotes (in the source's
// <span class='aya'>…</span>, set in the Complex's Hafs font). Joined again with that
// markup, the pieces are the source's characters exactly (a test checks all 6,236 verses).
import { isValidVerse } from "./quranMeta";

const FILES = import.meta.glob<{ default: MuyassarSurah }>("../data/tafsir/muyassar-kfgqpc/surah-*.json");

export interface MuyassarSurah {
  surah: number;
  ayat: { ayah: number; text: string }[];
}

export type MuyassarRun =
  /** The opening "[12]" (or "[33، 34]", or "99]" where the source lacks its "["), as written. */
  | { kind: "marker"; text: string; verses: number[] }
  | { kind: "text"; text: string }
  /** The Qur'an the Tafsir quotes: the span's contents, the Complex's bracket glyphs included. */
  | { kind: "quran"; text: string };

export interface MuyassarParsed {
  runs: MuyassarRun[];
  /** The verses the opening number names: more than one when the comment covers them together. */
  verses: number[];
}

const SPAN_OPEN = "<span class='aya'>";
const SPAN_CLOSE = "</span>";

export function parseMuyassarText(text: string): MuyassarParsed {
  const runs: MuyassarRun[] = [];
  let rest = text;
  let verses: number[] = [];
  const marker = /^\[?(\d+)(?:،\s*(\d+))?\]/.exec(rest);
  if (marker) {
    verses = [Number(marker[1]), ...(marker[2] ? [Number(marker[2])] : [])];
    runs.push({ kind: "marker", text: marker[0], verses });
    rest = rest.slice(marker[0].length);
  }
  while (rest) {
    const open = rest.indexOf(SPAN_OPEN);
    const close = open === -1 ? -1 : rest.indexOf(SPAN_CLOSE, open + SPAN_OPEN.length);
    if (open === -1 || close === -1) {
      runs.push({ kind: "text", text: rest });
      break;
    }
    if (open > 0) runs.push({ kind: "text", text: rest.slice(0, open) });
    runs.push({ kind: "quran", text: rest.slice(open + SPAN_OPEN.length, close) });
    rest = rest.slice(close + SPAN_CLOSE.length);
  }
  return { runs, verses };
}

/** A parse joined back into the source's characters, markup included: what the test holds it to. */
export function joinMuyassarParsed(parsed: MuyassarParsed): string {
  return parsed.runs.map((r) => (r.kind === "quran" ? `${SPAN_OPEN}${r.text}${SPAN_CLOSE}` : r.text)).join("");
}

/** The Tafsir as shown and shared: every character of the source except the span markup around its quoted Qur'an. */
export function muyassarTextForSharing(parsed: MuyassarParsed): string {
  return parsed.runs.map((r) => r.text).join("");
}

/**
 * The Tafsir for text that leaves the app (copy, share as text, the share card), where the
 * Complex's Hafs font isn't there to draw its bracket glyphs. The source frames each quoted
 * Qur'an with U+FD61 … U+FD60, code points that only that font draws as ornate brackets; any
 * other font draws them as the ligature «سمج», which would put letters into the Qur'an. So,
 * inside the quoted Qur'an only, those two code points become the standard ornate brackets
 * ﴿ (U+FD3F) and ﴾ (U+FD3E), which draw the same. No other character changes (a test checks).
 */
export function muyassarTextOutsideApp(parsed: MuyassarParsed): string {
  return parsed.runs.map((r) => (r.kind === "quran" ? r.text.replace(/ﵡ/g, "﴿").replace(/ﵠ/g, "﴾") : r.text)).join("");
}

const cache = new Map<number, Promise<MuyassarSurah | null>>();

export function loadMuyassarSurah(surah: number): Promise<MuyassarSurah | null> {
  let entry = cache.get(surah);
  if (!entry) {
    const load = FILES[`../data/tafsir/muyassar-kfgqpc/surah-${surah}.json`];
    entry = load
      ? load().then(
          (m) => m.default,
          () => {
            cache.delete(surah);
            return null;
          },
        )
      : Promise.resolve(null);
    cache.set(surah, entry);
  }
  return entry;
}

export type MuyassarVerse =
  | {
      status: "found";
      text: string;
      parsed: MuyassarParsed;
      /** The verses this comment covers together with this one: [] when it is this verse's alone. */
      together: number[];
    }
  | { status: "invalid" }
  | { status: "load-failed" };

export async function getMuyassarVerse(surah: number, ayah: number): Promise<MuyassarVerse> {
  if (!isValidVerse(surah, ayah)) return { status: "invalid" };
  const data = await loadMuyassarSurah(surah);
  const row = data?.ayat.find((a) => a.ayah === ayah);
  if (!row) return { status: "load-failed" };
  const parsed = parseMuyassarText(row.text);
  return { status: "found", text: row.text, parsed, together: parsed.verses.length > 1 ? parsed.verses : [] };
}

/** Test seam. */
export function resetMuyassarCacheForTesting(): void {
  cache.clear();
}
