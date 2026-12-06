// Regression (2026-12-04): the widget showed Qur'anic verses without their waqf
// (pause) signs ۚ ۖ ۗ — they had been removed from the shown copy of the
// widget verses. Every Qur'anic text must now reach the widget, the
// notifications and the in-app views with every one of its characters, in
// order: the only changes allowed on the way are whitespace (spacing fixes,
// no-break spaces) and the Qur'anic brackets ﴿ ﴾ the widget adds.
import { describe, expect, it } from "vitest";
import { WIDGET_VERSES } from "../data/widgetVerses";
import { reminderCandidates, findReminderCandidate } from "./reminderContent";
import { nativeReminderItem } from "./remindersSync";
import { isWidgetItem } from "./widgetFeed";
import { bindDetachedMarks } from "./arabicTypography";

const WAQF = /[ۖ-ۜ]/gu;
const waqfCount = (s: string) => s.match(WAQF)?.length ?? 0;
/** Every character but whitespace and the brackets the widget adds, in order. */
const ink = (s: string) => s.replace(/[\s ﴾﴿]/gu, "");
const QURAN_KINDS = new Set(["quran", "quran-dua", "lataif"]);

describe("Qur'anic text through the widget pipeline", () => {
  const items = reminderCandidates().filter((i) => QURAN_KINDS.has(i.kind));

  it("the widget verses keep every waqf sign of their verified source", () => {
    const withSigns = WIDGET_VERSES.filter((v) => waqfCount(v.sourceTextAr) > 0);
    expect(withSigns.length).toBeGreaterThan(0);
    for (const v of withSigns) {
      const item = findReminderCandidate(`lataif:verse:${v.id}`)!;
      const native = nativeReminderItem(item, "ar");
      const drawn = native.widgetText || native.text;
      expect(waqfCount(native.text), v.verseKey).toBe(waqfCount(v.sourceTextAr));
      expect(waqfCount(drawn), v.verseKey).toBe(waqfCount(v.sourceTextAr));
      expect(ink(drawn), v.verseKey).toBe(ink(v.sourceTextAr));
      // Still offered to the widget.
      expect(isWidgetItem(item, "ar"), v.verseKey).toBe(true);
      expect(isWidgetItem(item, "en"), v.verseKey).toBe(true);
    }
  });

  it("no Qur'anic item loses, gains or reorders a character on its way to the widget and notifications", () => {
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      for (const lang of ["ar", "en"] as const) {
        const native = nativeReminderItem(item, lang);
        expect(ink(native.text), item.id).toBe(ink(item.textAr));
        if (native.widgetText) expect(ink(native.widgetText), item.id).toBe(ink(item.textAr));
      }
    }
  });

  it("each waqf sign is bound to its word by a no-break space, never left after an ordinary space", () => {
    for (const v of WIDGET_VERSES) {
      const native = nativeReminderItem(findReminderCandidate(`lataif:verse:${v.id}`)!, "ar");
      for (const s of [native.text, native.widgetText ?? ""]) {
        expect(s, v.verseKey).not.toMatch(/[ \t\n][ۖ-ۜ]/u);
        for (const m of s.matchAll(/[ۖ-ۜ]/gu)) expect(s[m.index! - 1], v.verseKey).toBe(" ");
      }
    }
  });

  it("bindDetachedMarks changes only the space before a waqf sign", () => {
    const verse = "مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا ۚ إِنَّهُ";
    expect(bindDetachedMarks(verse)).toBe(verse.replace(/ (?=ۚ)/gu, " "));
    expect(bindDetachedMarks("بِسْمِ اللَّهِ")).toBe("بِسْمِ اللَّهِ");
  });
});
