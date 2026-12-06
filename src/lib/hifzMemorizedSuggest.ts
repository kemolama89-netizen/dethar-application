// Phase 3: what the Phase 1 answers already say about the user's memorization — offered as
// one-tap suggestions on «محفوظي», so nothing is asked twice. Only what was actually answered:
// the juz' and surahs chosen, a continuous reach (from the start or from the end), or the whole
// Qur'an. «لا أذكر» / «لاحقًا» suggest nothing.
import type { Answers, Holdings } from "./hifzOnboarding";

export type HifzSuggestion = { juz: number[]; surahs: number[] };

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function suggestFromAnswers(answers: Answers): HifzSuggestion | null {
  const whole = answers.situation === "whole" || answers.before === "all";
  if (whole) return { juz: range(1, 30), surahs: [] };
  const holdings = answers.holdings as Holdings | undefined;
  if (holdings && holdings !== "later" && (holdings.juz.length || holdings.surahs.length)) {
    return { juz: [...holdings.juz].sort((a, b) => a - b), surahs: [...holdings.surahs].sort((a, b) => a - b) };
  }
  const reach = answers.reach;
  if (answers.situation === "several" && typeof reach === "number" && reach >= 1 && reach <= 30) {
    if (answers.connected === "from-start") return { juz: range(1, reach), surahs: [] };
    // «إلى أي جزء وصل حفظك» is a juz' number: from the end, reaching juz' 26 means 26–30.
    if (answers.connected === "from-end") return { juz: range(reach, 30), surahs: [] };
  }
  return null;
}
