// «اختبر محفوظك» boundary cues (Phase 5, 2026-12-04). Before the text is revealed, a test shows where
// to start and where to stop without the ending verse number:
//   - the starting verse number and its exact opening words;
//   - the stopping phrase: the final TWO words of the passage (the ending verse's last words), or the
//     final THREE when two also occur earlier in the selected passage, and — when even three recur (a
//     refrain such as al-Rahman's) — extended back one word at a time, across verse ends if needed,
//     until the phrase occurs exactly once in the passage. The cue is therefore never ambiguous;
//   - an ending verse of one word is shown with the word before it (the previous verse's last word,
//     with a verse break between), so the stop is never a lone word that could be anywhere.
// The ending verse number is never part of the cue.
//
// Every word is a token of the verse text that `verse` returns (the app's Tanzil text through
// lib/quranText.ts `verseForSharing`), byte for byte: nothing is typed, normalised or rebuilt for
// display. Normalisation (diacritics stripped) is used only to decide whether a phrase recurs, which is
// stricter than exact matching: words that differ only in their marks still count as a repeat.

export interface PassageCues {
  /** Exact opening words of the starting verse. */
  opening: string[];
  /**
   * The exact stopping phrase, in reading order, split where a verse ends: each group is the words of
   * one verse, and the last group ends the passage. It occurs exactly once in the passage.
   */
  ending: string[][];
}

export const OPENING_WORDS = 3;

/** A word as written, not a standalone annotation sign (pause or sajdah mark, ۞) — as in quranText. */
const HAS_LETTER = /[ء-يٮ-ۓۺ-ۼ]/;
const MARKS = /[ؐ-ؚـً-ٰٟۖ-ۭ࣓-ࣿ]/g;

const words = (text: string) => text.split(/\s+/).filter((w) => HAS_LETTER.test(w));
const bare = (w: string) => w.replace(MARKS, "").replace(/ٱ/g, "ا");

/**
 * The exact opening words of a verse (whole words, marks kept, byte for byte from `verse`), for
 * «صلاتك من محفوظك». Null when the text is unavailable.
 */
export function openingWords(verse: (surah: number, ayah: number) => string | null, surah: number, ayah: number, count = OPENING_WORDS): string[] | null {
  const text = verse(surah, ayah);
  const w = text ? words(text) : [];
  return w.length ? w.slice(0, count) : null;
}

/** How often the last `n` words of `stream` occur in it (at least once: at its end). */
function suffixCount(stream: string[], n: number): number {
  const cue = stream.slice(-n);
  let count = 0;
  for (let i = 0; i + n <= stream.length; i++) if (cue.every((w, k) => stream[i + k] === w)) count++;
  return count;
}

/**
 * The cues for verses `from`–`to` of `surah`. Null when a verse's text is unavailable (the caller then
 * shows its text error rather than a partial cue).
 */
export function passageCues(verse: (surah: number, ayah: number) => string | null, surah: number, from: number, to: number): PassageCues | null {
  const perVerse: string[][] = [];
  for (let a = from; a <= to; a++) {
    const text = verse(surah, a);
    if (!text) return null;
    const w = words(text);
    if (!w.length) return null;
    perVerse.push(w);
  }
  const tokens = perVerse.flatMap((w, v) => w.map((word) => ({ word, v })));
  const stream = tokens.map((t) => bare(t.word));

  // Two words, then three, then one more at a time until the phrase is unique in the passage. The whole
  // passage is always unique, so this ends; it never reaches before the passage's first verse.
  let n = Math.min(2, stream.length);
  while (n < stream.length && suffixCount(stream, n) > 1) n++;

  const tail = tokens.slice(-n);
  const ending: string[][] = [];
  tail.forEach((t, i) => (i > 0 && tail[i - 1].v === t.v ? ending[ending.length - 1].push(t.word) : ending.push([t.word])));

  // A one-verse passage: the opening stops before the stopping phrase where the verse allows it.
  const first = perVerse[0];
  const room = from === to ? first.length - n : first.length;
  const opening = first.slice(0, Math.max(1, Math.min(OPENING_WORDS, room)));

  return { opening, ending };
}
