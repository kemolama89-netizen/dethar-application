// The boundary cues of «اختبر محفوظك», read from the app's own Tanzil text: the starting verse's exact
// opening words, and a stopping phrase that ends the passage and occurs exactly once in it (two words,
// three when two recur, longer — across verse ends — when even three recur). Never the ending verse
// number. Every expected word below is taken from `verseForSharing`, never typed.
import { describe, expect, it } from "vitest";
import { passageCues } from "./hifzTestCues";
import { verseForSharing } from "./quranText";
import { pageVerses } from "./quranMeta";

const HAS_LETTER = /[ء-يٮ-ۓۺ-ۼ]/;
const MARKS = /[ؐ-ؚـً-ٰٟۖ-ۭ࣓-ࣿ]/g;
const wordsOf = (s: number, a: number) => verseForSharing(s, a)!.split(/\s+/).filter((w) => HAS_LETTER.test(w));
const cues = (s: number, from: number, to: number) => passageCues(verseForSharing, s, from, to)!;
const passageWords = (s: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => wordsOf(s, from + k)).flat();
const bare = (w: string) => w.replace(MARKS, "").replace(/ٱ/g, "ا");
/** Independent of the module: how often `phrase` occurs in the passage, diacritics ignored. */
const occurrences = (stream: string[], phrase: string[]) => {
  const a = stream.map(bare);
  const b = phrase.map(bare);
  let n = 0;
  for (let i = 0; i + b.length <= a.length; i++) if (b.every((w, k) => a[i + k] === w)) n++;
  return n;
};
/** Every one-page passage a test can hold: one surah's verses from..to on one Mushaf page. */
function* allPassages() {
  for (let p = 1; p <= 604; p++) {
    const vs = pageVerses(p);
    for (let i = 0; i < vs.length; i++) for (let j = i; j < vs.length && vs[j][0] === vs[i][0]; j++) yield { s: vs[i][0], from: vs[i][1], to: vs[j][1] };
  }
}

describe("passageCues", () => {
  it("opening words are the starting verse's first words, exactly as stored", () => {
    const c = cues(67, 1, 5);
    expect(c.opening).toEqual(wordsOf(67, 1).slice(0, 3));
    for (const w of c.opening) expect(verseForSharing(67, 1)!.split(" ")).toContain(w);
  });

  it("the stopping cue is the ending verse's final two words when they are unique in the passage", () => {
    const c = cues(67, 1, 5);
    expect(c.ending).toEqual([wordsOf(67, 5).slice(-2)]);
  });

  it("a partial range starts and stops at its own verses, not the surah's", () => {
    const c = cues(2, 255, 257);
    expect(c.opening).toEqual(wordsOf(2, 255).slice(0, 3));
    expect(c.ending).toEqual([wordsOf(2, 257).slice(-2)]);
  });

  it("uses three words when the last two also occur earlier in the passage", () => {
    // Found from the text, not assumed: a passage whose ending pair recurs and whose triple does not.
    let found = null as { s: number; from: number; to: number } | null;
    for (const q of allPassages()) {
      const w = passageWords(q.s, q.from, q.to);
      if (wordsOf(q.s, q.to).length >= 3 && occurrences(w, w.slice(-2)) > 1 && occurrences(w, w.slice(-3)) === 1) {
        found = q;
        break;
      }
    }
    expect(found).not.toBeNull();
    const { s, from, to } = found!;
    expect(cues(s, from, to).ending).toEqual([wordsOf(s, to).slice(-3)]);
  });

  it("a refrain that recurs even in three words: the phrase extends back into the verse before until unique", () => {
    // al-Rahman 13 and 16 are the same refrain (checked from the text, not assumed).
    expect(wordsOf(55, 13)).toEqual(wordsOf(55, 16));
    const c = cues(55, 13, 16);
    const refrain = wordsOf(55, 16);
    expect(c.ending.length).toBe(2); // spans the end of verse 15
    expect(c.ending[1]).toEqual(refrain); // the whole refrain …
    expect(wordsOf(55, 15).slice(-c.ending[0].length)).toEqual(c.ending[0]); // … after verse 15's last word(s)
    expect(occurrences(passageWords(55, 13, 16), c.ending.flat())).toBe(1);
  });

  it("every al-Rahman passage that ends on the refrain gets a unique stop ending with the whole refrain", () => {
    const refrain = wordsOf(55, 13);
    let checked = 0;
    for (const q of allPassages()) {
      if (q.s !== 55 || q.from === q.to || wordsOf(55, q.to).join(" ") !== refrain.join(" ")) continue;
      const c = cues(55, q.from, q.to);
      const w = passageWords(55, q.from, q.to);
      expect(occurrences(w, c.ending.flat())).toBe(1);
      if (occurrences(w, refrain) > 1) expect(c.ending.at(-1)).toEqual(refrain); // recurring refrain: shown whole, plus what precedes it
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("a one-word ending verse is shown with the word(s) before it, across a verse break", () => {
    let found = null as { s: number; from: number; to: number } | null;
    for (const q of allPassages()) if (q.from < q.to && wordsOf(q.s, q.to).length === 1) {
      found = q;
      break;
    }
    expect(found).not.toBeNull();
    const { s, from, to } = found!;
    const c = cues(s, from, to);
    expect(c.ending.at(-1)).toEqual(wordsOf(s, to)); // the one-word verse itself, last
    expect(c.ending.length).toBeGreaterThanOrEqual(2); // never a lone word
    expect(c.ending.flat().length).toBeGreaterThanOrEqual(2);
    expect(wordsOf(s, to - 1).slice(-c.ending[c.ending.length - 2].length)).toEqual(c.ending[c.ending.length - 2]);
  });

  it("a passage that is a single one-word verse: start and stop are that word", () => {
    let found = null as { s: number; a: number } | null;
    for (let s = 1; s <= 114 && !found; s++) for (let a = 1; verseForSharing(s, a); a++) if (wordsOf(s, a).length === 1) {
      found = { s, a };
      break;
    }
    expect(found).not.toBeNull();
    const c = cues(found!.s, found!.a, found!.a);
    expect(c.opening).toEqual(wordsOf(found!.s, found!.a));
    expect(c.ending).toEqual([wordsOf(found!.s, found!.a)]);
  });

  it("a one-verse passage keeps the opening clear of the stopping cue where the verse allows", () => {
    const c = cues(112, 1, 1);
    const w = wordsOf(112, 1);
    expect(c.ending).toEqual([w.slice(-2)]);
    expect(c.opening).toEqual(w.slice(0, w.length - 2));
  });

  it("the basmala heading a surah is not taken as its first verse's opening", () => {
    expect(verseForSharing(67, 1)!.startsWith(cues(67, 1, 2).opening[0])).toBe(true);
  });

  it("standalone pause marks are never shown as words; no digits ever appear in a cue", () => {
    for (const [s, a] of [[2, 2], [2, 255], [18, 1]] as const) {
      const c = cues(s, a, a);
      for (const w of [...c.opening, ...c.ending.flat()]) {
        expect(HAS_LETTER.test(w)).toBe(true);
        expect(/[0-9٠-٩۰-۹]/.test(w)).toBe(false);
      }
    }
  });

  it("missing text gives no cue rather than a partial one", () => {
    expect(passageCues(() => null, 1, 1, 2)).toBeNull();
    expect(passageCues(verseForSharing, 1, 7, 8)).toBeNull();
  });

  it("every possible one-page passage: exact words, a unique stop, as short as the rule allows", () => {
    let total = 0;
    let three = 0;
    let longer = 0;
    let spans = 0;
    let longest = 0;
    for (const { s, from, to } of allPassages()) {
      const c = cues(s, from, to);
      const w = passageWords(s, from, to);
      const stop = c.ending.flat();
      total++;
      // Exact words: the opening starts the first verse; the stop ends the passage, verse by verse.
      expect(c.opening).toEqual(wordsOf(s, from).slice(0, c.opening.length));
      expect(stop).toEqual(w.slice(-stop.length));
      expect(c.ending.at(-1)).toEqual(wordsOf(s, to).slice(-c.ending.at(-1)!.length));
      // Never ambiguous: the phrase occurs exactly once in the passage.
      expect(occurrences(w, stop)).toBe(1);
      // Minimal: two words (or the whole passage if shorter); longer only because one word fewer recurs.
      expect(stop.length).toBeGreaterThanOrEqual(Math.min(2, w.length));
      if (stop.length > 2) expect(occurrences(w, w.slice(-(stop.length - 1)))).toBeGreaterThan(1);
      if (stop.length === 3) three++;
      if (stop.length > 3) longer++;
      if (c.ending.length > 1) spans++;
      longest = Math.max(longest, stop.length);
    }
    expect(total).toBeGreaterThan(6236);
    // For the report (not a pass condition).
    console.info(`[cues] passages=${total} three=${three} longer=${longer} spansVerses=${spans} longest=${longest}`);
  }, 120_000);
});
