// The Qur'an's pause (waqf) marks on the verses DITHAR shows whole (2026-12-04).
// Regression: the Wamadat verses (e.g. al-Ma'idah 13, an-Nisa' 141) were shown
// without any — they were copied from Tanzil's Simple text downloaded without
// pause marks. They now come, verbatim, from the same edition with the marks on.
import { describe, expect, it } from "vitest";
import tanzilRaw from "./__fixtures__/tanzil-simple-cited.txt?raw";
import { QURANIC_DUA_VERSE, TANZIL_SIMPLE_PAUSE_MARKED } from "../data/quranPauseMarks";
import { WAMDAT, getWamdaQuranRef, getWamdaVerseText } from "../data/wamdat";
import { reminderCandidates, findReminderCandidate } from "./reminderContent";
import { nativeReminderItem } from "./remindersSync";
import { verseKeys, withTanzilPauseMarks, withoutPauseMarks } from "./quranPauseMarks";

const nfc = (s: string) => s.normalize("NFC");
const signs = (s: string) => [...s].filter((c) => /[ۖ-ۜ]/u.test(c)).map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`);
/** Tanzil's plain Simple text (verbatim lines; the SHA-256 of the full file is recorded in the fixture). */
const TANZIL = new Map<string, string>();
for (const line of tanzilRaw.split("\n")) {
  const m = /^(\d+)\|(\d+)\|(.*)$/u.exec(line);
  if (m) TANZIL.set(`${m[1]}:${m[2]}`, m[3]);
}

describe("the pause-marked verses (data/quranPauseMarks.ts)", () => {
  const entries = Object.entries(TANZIL_SIMPLE_PAUSE_MARKED);

  it("differ from the plain Tanzil text DITHAR copied ONLY by «space + pause mark»", () => {
    expect(entries.length).toBeGreaterThan(100);
    for (const [key, marked] of entries) {
      expect(TANZIL.has(key), key).toBe(true);
      expect(withoutPauseMarks(marked), key).toBe(TANZIL.get(key));
      expect(signs(marked).length, key).toBeGreaterThan(0);
      // Tanzil's form: every sign stands between a space and a space (or the verse's end).
      expect(marked, key).not.toMatch(/[^ ][ۖ-ۜ]|[ۖ-ۜ][^ ]/u);
    }
  });

  it("the Qur'anic dua verses are in the table", () => {
    for (const [id, key] of Object.entries(QURANIC_DUA_VERSE)) expect(TANZIL_SIMPLE_PAUSE_MARKED[key], id).toBeDefined();
  });
});

describe("al-Ma'idah 13 and an-Nisa' 141, as reported", () => {
  const cases = [
    { id: "lataif:w152", key: "5:13", expected: ["U+06D6", "U+06D9", "U+06DA", "U+06D6", "U+06DA"] },
    { id: "lataif:w137", key: "4:141", expected: ["U+06DA", "U+06D7"] },
  ];
  for (const c of cases) {
    it(`${c.key}: the reminder text is Tanzil's marked line verbatim, every sign in order`, () => {
      const item = findReminderCandidate(c.id)!;
      expect(item.textAr).toBe(TANZIL_SIMPLE_PAUSE_MARKED[c.key]);
      expect(signs(item.textAr)).toEqual(c.expected);
      // …and they reach the widget and notification strings.
      const native = nativeReminderItem(item, "ar");
      expect(signs(native.text)).toEqual(c.expected);
      if (native.widgetText) expect(signs(native.widgetText)).toEqual(c.expected);
    });
  }
});

describe("nothing but the pause marks changes", () => {
  it("every Wamada verse: the stored text, once its pause marks are taken out (and NFC), letter for letter", () => {
    let withMarks = 0;
    for (const w of WAMDAT) {
      const shown = findReminderCandidate(`lataif:w${w.id}`)?.textAr;
      if (shown === undefined) continue;
      if (signs(shown).length) withMarks++;
      expect(nfc(withoutPauseMarks(shown)), String(w.id)).toBe(nfc(getWamdaVerseText(w)));
    }
    expect(withMarks).toBeGreaterThan(150);
  });

  it("every Qur'anic dua: the same", () => {
    const duas = reminderCandidates().filter((i) => i.kind === "quran-dua");
    expect(duas.length).toBeGreaterThan(0);
    for (const d of duas) {
      if (!signs(d.textAr).length) continue;
      expect(d.id in QURANIC_DUA_VERSE, d.id).toBe(true);
      expect(nfc(withoutPauseMarks(d.textAr)).replace(/[.۔]+$/u, ""), d.id).toBe(nfc(TANZIL.get(QURANIC_DUA_VERSE[d.id])!));
    }
  });

  it("a part-verse excerpt, or a text without the whole verse, is returned unchanged", () => {
    const marked = TANZIL_SIMPLE_PAUSE_MARKED["5:13"];
    const plain = TANZIL.get("5:13")!;
    const excerpt = plain.slice(0, plain.indexOf(" يُحَرِّفُونَ"));
    expect(withTanzilPauseMarks(excerpt, ["5:13"])).toBe(excerpt);
    expect(withTanzilPauseMarks(plain, ["5:13"])).toBe(marked);
    expect(withTanzilPauseMarks(plain, [])).toBe(plain);
    expect(verseKeys(getWamdaQuranRef(WAMDAT.find((w) => w.id === 152)!))).toEqual(["5:13"]);
  });
});
