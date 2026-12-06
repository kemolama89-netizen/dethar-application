// An answer of the «الحفظ والمراجعة» conversation as words (lib/hifzOnboarding.ts):
// for the written record on the screen and its "change" label.
import { hifzLabels } from "../data/hifzLabels";
import { arabicDigits, SURAH_META } from "./quranMeta";
import { QUESTIONS } from "./hifzOnboarding";
import type { Answer, Holdings, QuestionId } from "./hifzOnboarding";

type Lang = "ar" | "en";
const num = (n: number, language: Lang) => (language === "ar" ? arabicDigits(n) : String(n));
const surahName = (n: number, language: Lang) => (language === "ar" ? SURAH_META[n - 1]?.nameAr : SURAH_META[n - 1]?.nameTranslit) ?? String(n);

/** An answer as words, for the record and its "change" label. */
export function answerText(id: QuestionId, value: Answer, language: Lang): string {
  const t = hifzLabels[language];
  const q = QUESTIONS[id];
  if (q.kind === "choice") return t.questions[id].options?.[value as string] ?? String(value);
  if (q.kind === "reach") return value === "unsure" ? t.unsure : t.reachJuz(num(value as number, language));
  if (value === "later") return t.later;
  const h = value as Exclude<Holdings, "later">;
  const parts: string[] = [];
  if (h.juz.length) parts.push(t.juzList(h.juz.map((j) => num(j, language)).join(t.listSep)));
  if (h.surahs.length) parts.push(t.surahList(h.surahs.map((s) => surahName(s, language)).join(t.listSep)));
  return parts.join(" · ");
}

