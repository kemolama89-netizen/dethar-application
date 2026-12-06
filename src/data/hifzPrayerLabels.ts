// «صلاتك من محفوظك» (Phase 6, 2026-12-06). Wording rules: an optional suggestion only — never an
// obligation, a target or a condition of the prayer; no praise, points or counts; nothing that ties it to
// prayer times. "What needs care" is DITHAR's own ranking and says so.
import type { PrayerMode } from "../lib/hifzPrayer";

export type PrayerLabels = {
  hubTitle: string;
  hubSub: string;
  showCard: string;
  title: string;
  /** One sentence, read before the passage: optional, DITHAR's, not a condition of prayer. */
  intro: string;
  whole: string;
  verses: (from: string, to: string) => string;
  opening: string;
  textError: string;
  another: string;
  notNow: string;
  modeLine: (mode: string) => string;
  modes: Record<PrayerMode, { name: string; desc: string }>;
  afterOpen: string;
  answers: { easy: string; hesitated: string; none: string };
  answersNote: string;
  saved: string;
  savedNone: string;
  next: string;
  back: string;
  empty: string;
  toMemorized: string;
  hideCard: string;
  hideNote: string;
};

const ar: PrayerLabels = {
  hubTitle: "صلاتك من محفوظك",
  hubSub: "اختياري: مقطع مما حفظته لصلاتك",
  showCard: "إظهار «صلاتك من محفوظك»",
  title: "صلاتك من محفوظك",
  intro: "اقتراح اختياري من دِثار مما سجّلته في «محفوظي»، وليس شرطًا في الصلاة.",
  whole: "السورة كاملة",
  verses: (from, to) => (from === to ? `الآية ${from}` : `الآيات ${from}–${to}`),
  opening: "أوله:",
  textError: "تعذّر عرض أول المقطع الآن.",
  another: "اقترح غيره",
  notNow: "ليس الآن",
  modeLine: (mode) => `طريقة الاقتراح: ${mode}`,
  modes: {
    sequential: { name: "بالترتيب", desc: "يتابع من بعد آخر مقطع قرأته، على ترتيب المصحف." },
    care: { name: "ما يحتاج عناية", desc: "ما تعثّرت فيه أو طال عهدك بمراجعته أولًا، بترتيب من دِثار." },
    random: { name: "عشوائي", desc: "مقطع من محفوظك على غير ترتيب." },
  },
  afterOpen: "بعد صلاتك، إن شئت",
  answers: { easy: "قرأته من حفظي بسهولة", hesitated: "تردّدت أو احتجت إلى تصحيح", none: "لم أقرأه" },
  answersNote: "لا يُعدّ هذا مراجعة، ولا يغيّر موعدًا في خطتك ولا حالة حفظك. إن تردّدت، تقدّم المقطع في ترتيب مراجعتك قليلًا.",
  saved: "سُجّل ما ذكرته.",
  savedNone: "لم يُسجَّل شيء.",
  next: "اقتراح آخر",
  back: "عودة",
  empty: "لا يوجد بعدُ محفوظ مسجّل. تأتي الاقتراحات مما سجّلته في «محفوظي» فقط.",
  toMemorized: "إلى محفوظي",
  hideCard: "إخفاء هذه البطاقة",
  hideNote: "يمكنك إظهارها من صفحة «الحفظ والمراجعة». لا إشعارات لهذه الميزة.",
};

const en: PrayerLabels = {
  hubTitle: "Your prayer from your memorization",
  hubSub: "Optional: a passage you know, for your prayer",
  showCard: "Show «Your prayer from your memorization»",
  title: "Your prayer from your memorization",
  intro: "An optional suggestion from DITHAR, from what you registered in «My memorization»; not a condition of prayer.",
  whole: "The whole surah",
  verses: (from, to) => (from === to ? `Verse ${from}` : `Verses ${from}–${to}`),
  opening: "It begins:",
  textError: "The opening of the passage can't be shown right now.",
  another: "Suggest another",
  notNow: "Not now",
  modeLine: (mode) => `Suggestions: ${mode}`,
  modes: {
    sequential: { name: "In order", desc: "Continues after the last passage you recited, in Mushaf order." },
    care: { name: "What needs care", desc: "Passages you found hard or haven't revised for a while first, in DITHAR's ordering." },
    random: { name: "Random", desc: "A passage from your memorization in no particular order." },
  },
  afterOpen: "After your prayer, if you like",
  answers: { easy: "I recited it easily from memory", hesitated: "I hesitated or needed correction", none: "I did not recite it" },
  answersNote: "This is not a revision, and it changes no date in your plan and no memorization status. If you hesitated, the passage moves up your revision order a little.",
  saved: "Noted.",
  savedNone: "Nothing was recorded.",
  next: "Another suggestion",
  back: "Back",
  empty: "No memorization registered yet. Suggestions come only from what you registered in «My memorization».",
  toMemorized: "To My memorization",
  hideCard: "Hide this card",
  hideNote: "You can show it again from «Memorization & Revision». This feature sends no notifications.",
};

export const hifzPrayerLabels: Record<"ar" | "en", PrayerLabels> = { ar, en };
