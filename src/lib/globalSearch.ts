// Global search (components/GlobalSearchScreen.tsx): one query across the
// content the app actually ships and shows — the Qur'an (surah names and
// Tanzil's verses, through the reader's own search, lib/quranSearch.ts), the
// two Tafsir books, the Written Adhkar the app lists, the PUBLISHED reminder
// pool (duas, Hadiths, virtues of dhikr, poetry, Qur'anic Lataif — audited
// items only, exactly as reminderPool() lets them be shown) and the Settings
// pages. Nothing here writes, rewrites or generates text: every result is the
// source's own characters, at most cut down to an excerpt around the match.
//
// Matching works on throwaway normalised copies: Arabic marks, Qur'anic
// annotation signs and tatweel are dropped; the alef forms, ى/ي, ة/ه and the
// hamza seats (ؤ/ئ) are unified; Latin is lower-cased; runs of spaces count as
// one. An Arabic query searches the Arabic text, a Latin one the English.
import { QURAN_SEARCH_MIN, searchQuran } from "./quranSearch";
import { SURAH_META, arabicDigits, pageOf } from "./quranMeta";
import { writtenAdhkarCategoryLabels, writtenAdhkarItems } from "../data/written-adhkar";
import type { WrittenAdhkarCategoryKey } from "../data/written-adhkar";
import { reminderPool } from "./reminderContent";
import type { ReminderCategory } from "./reminderContent";
import { loadSaadiSurah, parseSaadiText } from "./saadiTafsir";
import { loadMuyassarSurah, muyassarTextOutsideApp, parseMuyassarText } from "./muyassarTafsir";
import type { TafsirBook } from "./tafsirBooks";
import type { SettingsView } from "../components/SettingsScreen";
import { settingsLabels } from "../data/settings";
import { navLabels } from "../data/content";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { favoritesLabels, reminderLabels, summaryLabels } from "../data/reminderLabels";
import { appTourLabels } from "../data/onboardingLabels";
import { contactLabels } from "../data/contactLabels";
import { aboutLabels } from "../data/aboutLabels";
import { quranJourneyLabels } from "../data/quranJourneyLabels";
import { prayerNotificationLabels } from "../data/prayerNotificationLabels";
import { audioAdhkarSettingsLabels } from "../data/audioAdhkarSettingsLabels";
import { weeklyScheduleLabels } from "../data/scheduleLabels";
import { adhanAudioLabels } from "../data/adhanAudioLabels";

export type SearchCategory = "quran" | "tafsir" | "adhkar" | "duas" | "hadith" | "reminders" | "settings";
export const SEARCH_CATEGORIES: readonly SearchCategory[] = ["quran", "tafsir", "adhkar", "duas", "hadith", "reminders", "settings"];

/** Where a result opens (App.tsx openSearchTarget). */
export type SearchTarget =
  | { kind: "quran"; surah: number; ayah: number; found?: string[] }
  | { kind: "tafsir"; surah: number; ayah: number; book: TafsirBook }
  | { kind: "written"; category: WrittenAdhkarCategoryKey; itemId: string }
  | { kind: "reminder"; id: string }
  | { kind: "settings"; view: SettingsView };

/** A piece of a result's text, as written, with how it is drawn. */
export interface Segment {
  text: string;
  style?: "quran";
  /** The part that matched the query. */
  match?: boolean;
}

export interface SearchHit {
  key: string;
  category: SearchCategory;
  /** What it is (the reminder's kind, the Adhkar list, the Tafsir book…), in the interface language. */
  label: string;
  /** A short reference line: a surah and verse, a source, a page title. */
  title?: string;
  /** A Qur'an verse: its words as written, the matched ones marked (the reader's own result). */
  verse?: { words: string[]; matched: number[] };
  /** Any other text: an excerpt of it as written, the match marked; ellipses outside are added by the screen. */
  excerpt?: { segments: Segment[]; cutStart: boolean; cutEnd: boolean };
  /** The excerpt's direction. */
  dir?: "rtl" | "ltr";
  target: SearchTarget;
}

// ---- Normalisation ----------------------------------------------------------

/** Vowel marks, Qur'anic annotation signs, the superscript alef and tatweel: never letters. */
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ࣓-ࣿ]/;
const MARKS_G = new RegExp(MARKS.source, "g");
const ARABIC_LETTER = /[ء-ي]/;

function foldChar(c: string): string {
  switch (c) {
    case "أ":
    case "إ":
    case "آ":
    case "ٱ":
      return "ا";
    case "ى":
    case "ئ":
      return "ي";
    case "ة":
      return "ه";
    case "ؤ":
      return "و";
    default:
      return c.toLowerCase();
  }
}

/** The normalised copy used for matching (fast: no position map). */
export function normalizeForSearch(s: string): string {
  return s
    .replace(MARKS_G, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** The same normalised copy, with each of its characters' position in the original. */
function normalizeWithMap(s: string): { text: string; map: number[] } {
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (MARKS.test(c)) continue;
    if (/\s/.test(c)) {
      if (text.endsWith(" ")) continue;
      text += " ";
      map.push(i);
      continue;
    }
    const f = foldChar(c);
    text += f;
    for (let k = 0; k < f.length; k++) map.push(i);
  }
  return { text, map };
}

export interface PreparedQuery {
  raw: string;
  /** Normalised, trimmed. */
  norm: string;
  arabic: boolean;
  /** Long enough to search. */
  ok: boolean;
}

export function prepareQuery(raw: string): PreparedQuery {
  const norm = normalizeForSearch(raw).trim();
  const arabic = ARABIC_LETTER.test(norm);
  return { raw, norm, arabic, ok: norm.replace(/ /g, "").length >= QURAN_SEARCH_MIN };
}

// ---- Excerpts ---------------------------------------------------------------

const BEFORE = 50;
const AFTER = 110;

/**
 * Where the query first occurs in `pieces` (their texts joined), as an
 * excerpt of the pieces themselves: cut at spaces around the match, the
 * matched characters marked. Null when it doesn't occur.
 */
function excerptOf(pieces: { text: string; style?: "quran" }[], q: PreparedQuery): SearchHit["excerpt"] | null {
  const whole = pieces.map((p) => p.text).join("");
  if (!normalizeForSearch(whole).includes(q.norm)) return null;
  const { text, map } = normalizeWithMap(whole);
  const at = text.indexOf(q.norm);
  if (at < 0) return null;
  const startOrig = map[at];
  const lastOrig = map[at + q.norm.length - 1];
  // The match runs to the end of its last character's marks.
  let endOrig = lastOrig + 1;
  while (endOrig < whole.length && MARKS.test(whole[endOrig])) endOrig++;
  // Window edges at spaces, so no word is cut.
  let from = Math.max(0, startOrig - BEFORE);
  if (from > 0) {
    const space = whole.indexOf(" ", from);
    from = space >= 0 && space < startOrig ? space + 1 : startOrig;
  }
  let to = Math.min(whole.length, endOrig + AFTER);
  if (to < whole.length) {
    const space = whole.lastIndexOf(" ", to);
    to = space > endOrig ? space : endOrig;
  }
  const segments: Segment[] = [];
  let offset = 0;
  for (const p of pieces) {
    const a = Math.max(from, offset);
    const b = Math.min(to, offset + p.text.length);
    if (a < b) {
      for (const [s, e, match] of [
        [a, Math.min(b, Math.max(a, startOrig)), false],
        [Math.max(a, startOrig), Math.min(b, endOrig), true],
        [Math.max(a, endOrig), b, false],
      ] as [number, number, boolean][]) {
        if (s < e) segments.push({ text: whole.slice(s, e), style: p.style, match: match || undefined });
      }
    }
    offset += p.text.length;
  }
  return { segments, cutStart: from > 0, cutEnd: to < whole.length };
}

/** A text's opening, as written, cut at a space (for a result found by its title or source). */
function openingOf(text: string): SearchHit["excerpt"] {
  if (text.length <= BEFORE + AFTER) return { segments: [{ text }], cutStart: false, cutEnd: false };
  const space = text.lastIndexOf(" ", BEFORE + AFTER);
  const to = space > 0 ? space : BEFORE + AFTER;
  return { segments: [{ text: text.slice(0, to) }], cutStart: false, cutEnd: true };
}

// ---- The searched content ---------------------------------------------------

type Lang = "ar" | "en";

function quranHits(q: PreparedQuery, lang: Lang): SearchHit[] {
  const hits: SearchHit[] = [];
  // Surah names: Arabic, or Tanzil's transliteration and English name — also when the word «سورة» / "surah" leads.
  const nameQuery = q.norm.replace(/^(سوره|surah|surat|sura)\s+/, "");
  for (const s of SURAH_META) {
    const names = q.arabic ? [s.nameAr] : [s.nameTranslit, s.nameEn];
    if (nameQuery && names.some((n) => normalizeForSearch(n).includes(nameQuery))) {
      hits.push({
        key: `surah:${s.number}`,
        category: "quran",
        label: lang === "ar" ? "سورة" : "Surah",
        title: lang === "ar" ? `سورة ${s.nameAr}` : `${s.nameTranslit} (${s.nameEn})`,
        target: { kind: "quran", surah: s.number, ayah: 1 },
      });
    }
  }
  if (q.arabic) {
    for (const h of searchQuran(q.raw)) {
      hits.push({
        key: `verse:${h.surah}:${h.ayah}`,
        category: "quran",
        label: lang === "ar" ? "آية" : "Verse",
        verse: { words: h.words, matched: h.matched },
        target: { kind: "quran", surah: h.surah, ayah: h.ayah, found: h.matched.map((i) => h.words[i]) },
      });
    }
  }
  return hits;
}

const WRITTEN_CATEGORIES: WrittenAdhkarCategoryKey[] = ["morning", "evening", "prayer"];

function adhkarHits(q: PreparedQuery, lang: Lang): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const category of WRITTEN_CATEGORIES) {
    for (const item of writtenAdhkarItems[category]) {
      const title = q.arabic ? item.title_ar : item.title_en;
      const fields = q.arabic ? [item.text_ar] : [item.text_en, item.transliteration_en ?? ""];
      let excerpt: SearchHit["excerpt"] | null = null;
      for (const f of fields) if (!excerpt && f) excerpt = excerptOf([{ text: f }], q);
      if (!excerpt && !(title && normalizeForSearch(title).includes(q.norm))) continue;
      hits.push({
        key: `written:${category}:${item.id}`,
        category: "adhkar",
        label: writtenAdhkarCategoryLabels[category][lang],
        title: (lang === "ar" ? item.title_ar : item.title_en) || undefined,
        excerpt: excerpt ?? openingOf(q.arabic ? item.text_ar : item.text_en),
        dir: q.arabic ? "rtl" : "ltr",
        target: { kind: "written", category, itemId: item.id },
      });
    }
  }
  return hits;
}

const REMINDER_CATEGORY_OF: Record<ReminderCategory, SearchCategory> = { dua: "duas", hadith: "hadith", virtue: "reminders", poetry: "reminders", lataif: "reminders" };

function reminderHits(q: PreparedQuery, lang: Lang): SearchHit[] {
  const hits: SearchHit[] = [];
  const t = reminderLabels[lang];
  for (const item of reminderPool()) {
    if (item.timedOnly) continue; // DITHAR's own time-based notices: not content to look up
    const text = q.arabic ? item.textAr : item.meaningEn;
    const source = q.arabic ? item.sourceAr : item.sourceEn;
    const excerpt = text ? excerptOf([{ text }], q) : null;
    if (!excerpt && !(source && normalizeForSearch(source).includes(q.norm))) continue;
    hits.push({
      key: `reminder:${item.id}`,
      category: REMINDER_CATEGORY_OF[item.category],
      label: t.categoryTitle[item.category],
      title: (lang === "ar" ? item.sourceAr : item.sourceEn ?? item.sourceAr) || undefined,
      excerpt: excerpt ?? openingOf(item.textAr),
      dir: excerpt && !q.arabic ? "ltr" : "rtl",
      target: { kind: "reminder", id: item.id },
    });
  }
  return hits;
}

/** The Settings pages, by their own titles and descriptions (the menu's rows, components/SettingsMenu.tsx). */
function settingsPages(lang: Lang): { view: SettingsView; title: string; hint: string }[] {
  const s = settingsLabels[lang];
  return [
    { view: "statistics", title: s.statisticsRow, hint: s.statisticsRowHint },
    { view: "favorites", title: favoritesLabels[lang].row, hint: favoritesLabels[lang].rowHint },
    { view: "location", title: s.locationRow, hint: s.locationRowHint },
    { view: "prayer-notifications", title: prayerNotificationLabels[lang].row, hint: prayerNotificationLabels[lang].rowHint },
    { view: "adhan-audio", title: adhanAudioLabels[lang].row, hint: adhanAudioLabels[lang].rowHint },
    { view: "audio-adhkar", title: audioAdhkarSettingsLabels[lang].row, hint: audioAdhkarSettingsLabels[lang].rowHint },
    { view: "tasbeeh", title: navLabels[lang].tasbih, hint: tasbeehSurfaceLabels[lang].pageRowHint },
    { view: "reminders", title: reminderLabels[lang].row, hint: reminderLabels[lang].rowHint },
    { view: "daily-summary", title: summaryLabels[lang].row, hint: summaryLabels[lang].rowHint },
    { view: "journey-notify", title: quranJourneyLabels[lang].settingsRow, hint: quranJourneyLabels[lang].settingsRowHint },
    { view: "weekly-schedule", title: weeklyScheduleLabels[lang].row, hint: weeklyScheduleLabels[lang].rowHint },
    { view: "audio-settings", title: s.audioSettingsRow, hint: s.audioSettingsRowHint },
    { view: "appearance", title: s.appearanceRow, hint: s.appearanceRowHint },
    { view: "widget", title: reminderLabels[lang].widgetTitle, hint: reminderLabels[lang].background },
    { view: "app-tour", title: appTourLabels[lang].row, hint: appTourLabels[lang].rowHint },
    { view: "contact", title: contactLabels[lang].row, hint: contactLabels[lang].rowHint },
    { view: "about", title: aboutLabels[lang].row, hint: `${aboutLabels[lang].featuresTitle} · ${aboutLabels[lang].disclaimerTitle}` },
  ];
}

function settingsHits(q: PreparedQuery, lang: Lang): SearchHit[] {
  const searched = settingsPages(q.arabic ? "ar" : "en");
  const shown = settingsPages(lang);
  return searched.flatMap((p, i) =>
    normalizeForSearch(`${p.title} ${p.hint}`).includes(q.norm)
      ? [{ key: `settings:${p.view}`, category: "settings" as const, label: lang === "ar" ? "الإعدادات" : "Settings", title: shown[i].title, excerpt: { segments: [{ text: shown[i].hint }], cutStart: false, cutEnd: false }, dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const), target: { kind: "settings" as const, view: p.view } }]
      : [],
  );
}

/** Everything but the Tafsir (which loads surah by surah: searchTafsir), in category order. */
export function searchContent(raw: string, lang: Lang): SearchHit[] {
  const q = prepareQuery(raw);
  if (!q.ok) return [];
  return [...quranHits(q, lang), ...adhkarHits(q, lang), ...reminderHits(q, lang), ...settingsHits(q, lang)];
}

// ---- Tafsir ------------------------------------------------------------------

/** Most Tafsir results gathered for one query. */
export const TAFSIR_MAX_HITS = 300;

type TafsirVerseText = { book: TafsirBook; surah: number; ayah: number; pieces: { text: string; style?: "quran" }[]; norm: string };
const tafsirCache = new Map<TafsirBook, Map<number, TafsirVerseText[]>>();

async function tafsirSurah(book: TafsirBook, surah: number): Promise<TafsirVerseText[]> {
  let byBook = tafsirCache.get(book);
  if (!byBook) tafsirCache.set(book, (byBook = new Map()));
  const cached = byBook.get(surah);
  if (cached) return cached;
  const verses: TafsirVerseText[] = [];
  if (book === "saadi") {
    const data = await loadSaadiSurah(surah);
    for (const v of data?.ayat ?? []) {
      // The book's own words and the Qur'an it quotes; its editor's notes are left out of the search.
      const parsed = parseSaadiText(v.text);
      const pieces: TafsirVerseText["pieces"] = [];
      parsed.paragraphs.forEach((p, i) => {
        if (i > 0) pieces.push({ text: "\n" });
        for (const r of p.runs) {
          if (r.kind === "text" || r.kind === "marker") pieces.push({ text: r.text });
          else if (r.kind === "quote") pieces.push({ text: r.text, style: "quran" });
        }
      });
      verses.push({ book, surah, ayah: v.ayah, pieces, norm: normalizeForSearch(pieces.map((p) => p.text).join("")) });
    }
  } else {
    const data = await loadMuyassarSurah(surah);
    for (const v of data?.ayat ?? []) {
      const parsed = parseMuyassarText(v.text);
      // Its quoted Qur'an as the app writes it outside the Complex's font (lib/muyassarTafsir.ts).
      const pieces = parsed.runs.map((r) => (r.kind === "quran" ? { text: muyassarTextOutsideApp({ runs: [r], verses: [] }), style: "quran" as const } : { text: r.text }));
      verses.push({ book, surah, ayah: v.ayah, pieces, norm: normalizeForSearch(pieces.map((p) => p.text).join("")) });
    }
  }
  byBook.set(surah, verses);
  return verses;
}

/** Surahs loaded ahead of the one being searched. */
const LOAD_AHEAD = 8;

/** Every surah of both books, in Mushaf order (each book's verse in turn), loading a few ahead. */
async function* tafsirInOrder(): AsyncGenerator<TafsirVerseText[]> {
  const order: [TafsirBook, number][] = [];
  for (let surah = 1; surah <= 114; surah++) order.push(["saadi", surah], ["muyassar", surah]);
  const pending: Promise<TafsirVerseText[]>[] = [];
  const load = ([book, surah]: [TafsirBook, number]) => tafsirSurah(book, surah).catch(() => [] as TafsirVerseText[]);
  let next = 0;
  while (next < order.length && pending.length < LOAD_AHEAD * 2) pending.push(load(order[next++]));
  while (pending.length) {
    const verses = await pending.shift()!;
    if (next < order.length) pending.push(load(order[next++]));
    yield verses;
  }
}

let warming: Promise<void> | null = null;
/** Loads both books in the background (the search screen calls it as it opens), so the first Tafsir search is quick. */
export function warmTafsirSearch(): Promise<void> {
  return (warming ??= (async () => {
    for await (const _ of tafsirInOrder()) void _;
  })());
}

/**
 * Both Tafsir books, searched surah by surah in Mushaf order (each surah loads
 * on first use, then stays in memory). `onHits` gets every batch found; it
 * stops early when `cancelled()` turns true or TAFSIR_MAX_HITS is reached.
 * Arabic only.
 */
export async function searchTafsir(raw: string, lang: Lang, onHits: (hits: SearchHit[], done: boolean, capped: boolean) => void, cancelled: () => boolean): Promise<void> {
  const q = prepareQuery(raw);
  if (!q.ok || !q.arabic) {
    onHits([], true, false);
    return;
  }
  let total = 0;
  for await (const verses of tafsirInOrder()) {
    if (cancelled()) return;
    const batch: SearchHit[] = [];
    for (const v of verses) {
      const book = v.book;
      if (!v.norm.includes(q.norm)) continue;
      const excerpt = excerptOf(v.pieces, q);
      if (!excerpt) continue;
      batch.push({
        key: `tafsir:${book}:${v.surah}:${v.ayah}`,
        category: "tafsir",
        label: book === "saadi" ? (lang === "ar" ? "تفسير السعدي" : "Tafsir al-Sa'di") : lang === "ar" ? "التفسير الميسر" : "Al-Tafsir al-Muyassar",
        title: tafsirRef(v.surah, v.ayah, lang),
        excerpt,
        dir: "rtl",
        target: { kind: "tafsir", surah: v.surah, ayah: v.ayah, book },
      });
      if (++total >= TAFSIR_MAX_HITS) {
        onHits(batch, true, true);
        return;
      }
    }
    onHits(batch, false, false);
  }
  onHits([], true, false);
}

function tafsirRef(surah: number, ayah: number, lang: Lang): string {
  const meta = SURAH_META[surah - 1];
  const page = pageOf(surah, ayah);
  return lang === "ar" ? `سورة ${meta.nameAr} · الآية ${arabicDigits(ayah)}${page ? ` · ص ${arabicDigits(page)}` : ""}` : `${meta.nameTranslit} · verse ${ayah}${page ? ` · p. ${page}` : ""}`;
}

export function resetGlobalSearchCacheForTesting(): void {
  tafsirCache.clear();
  warming = null;
}
