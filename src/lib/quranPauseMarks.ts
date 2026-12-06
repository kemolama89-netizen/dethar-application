// The Qur'an's pause (waqf) marks ۖ ۗ ۘ ۙ ۚ ۛ ۜ for verses DITHAR shows whole
// (2026-12-04). The Wamadat verses and the Qur'anic duas were copied from Tanzil's
// Simple text downloaded WITHOUT pause marks, so they had none. Each verse shown
// whole is now swapped for the same verse, verbatim, from the same Tanzil edition
// with pause marks on (data/quranPauseMarks.ts). No mark is placed by DITHAR:
// a verse is replaced only when the stored text holds it exactly (Unicode NFC,
// which only fixes the order of a shadda and its vowel), and a part-verse excerpt
// is left as it is.
import { QURANIC_DUA_VERSE, TANZIL_SIMPLE_PAUSE_MARKED } from "../data/quranPauseMarks";
import type { QuranRef } from "./quranRef";

/** A pause mark as Tanzil writes it: a space, then the sign. */
const PAUSE_MARK = / [ۖ-ۜ](?= |$)/gu;

/** A marked verse without its pause marks: exactly Tanzil's plain Simple text (checked for every verse). */
export function withoutPauseMarks(verse: string): string {
  return verse.replace(PAUSE_MARK, "");
}

/**
 * [text] with each verse of [verseKeys] ("surah:ayah") that it holds whole replaced
 * by Tanzil's marked line. Returned unchanged when no verse is found whole.
 */
export function withTanzilPauseMarks(text: string, verseKeys: readonly string[]): string {
  let out: string | null = null;
  for (const key of verseKeys) {
    const marked = TANZIL_SIMPLE_PAUSE_MARKED[key];
    if (!marked) continue;
    const current: string = out ?? text.normalize("NFC");
    const plain = withoutPauseMarks(marked).normalize("NFC");
    const at = current.indexOf(plain);
    if (at < 0) continue;
    out = current.slice(0, at) + marked + current.slice(at + plain.length);
  }
  return out ?? text;
}

export function verseKeys(ref: QuranRef | null): string[] {
  if (!ref) return [];
  const keys: string[] = [];
  for (let ayah = ref.fromAyah; ayah <= ref.toAyah; ayah++) keys.push(`${ref.surah}:${ayah}`);
  return keys;
}

/** A Qur'anic dua's text with its verse's pause marks, when the dua is that whole verse. */
export function quranicDuaWithPauseMarks(reminderId: string, text: string): string {
  const key = QURANIC_DUA_VERSE[reminderId];
  return key ? withTanzilPauseMarks(text, [key]) : text;
}
