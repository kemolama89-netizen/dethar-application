// Formatting shared by the «محفوظي» screens (Phase 3).
import { arabicDigits, SURAH_META } from "./quranMeta";

export type Lang = "ar" | "en";
export const num = (n: number, language: Lang) => (language === "ar" ? arabicDigits(n) : String(n));
export const surahName = (n: number, language: Lang) => (language === "ar" ? SURAH_META[n - 1]?.nameAr : SURAH_META[n - 1]?.nameTranslit) ?? String(n);

export const fieldStyle = { boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)" } as const;
export const primaryButton = { background: "var(--color-primary)", color: "var(--color-gold-on-primary)" } as const;
