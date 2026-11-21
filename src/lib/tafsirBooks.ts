// The two Tafsirs, al-Sa'di (lib/saadiTafsir.ts) and al-Muyassar (lib/muyassarTafsir.ts), as the
// interface names and shares them (components/basair/tafsirBooks.tsx). A share is always one book's
// Tafsir, under its own name and source. Nothing here writes or changes a word of Tafsir.
import { basairLabels } from "../data/basairLabels";
import { getSaadiVerse } from "./saadiTafsir";
import { getMuyassarVerse, muyassarTextOutsideApp } from "./muyassarTafsir";
import { saadiTextForCard, saadiTextForSharing, tafsirShareContent } from "./tafsirShare";
import { copyShareText } from "./shareContent";
import type { ShareableContent } from "./shareContent";

export type TafsirBook = "saadi" | "muyassar";
export type Labels = (typeof basairLabels)["ar"] | (typeof basairLabels)["en"];

export const bookName = (t: Labels, book: TafsirBook) => (book === "saadi" ? t.tafsirLabel : t.muyassarLabel);

/** The source as a share names it: the book and its author (al-Sa'di), or the book and its publisher (al-Muyassar). */
export const bookSource = (t: Labels, book: TafsirBook) => (book === "saadi" ? `${t.saadiBook} — ${t.saadiAuthor}` : `${t.muyassarBook} — ${t.muyassarPublisher}`);
/** A long share's closing note: the edition, publisher and licence. */
export const bookColophon = (t: Labels, book: TafsirBook) => (book === "saadi" ? `${t.saadiEdition}. ${t.saadiPublisher}. ${t.saadiLicense}` : `${t.muyassarPublisher}. ${t.muyassarLicense}`);
/** Who a long share's PDF names as its author. */
export const bookAuthor = (t: Labels, book: TafsirBook) => (book === "saadi" ? t.saadiAuthor : t.muyassarPublisher);

/**
 * One book's Tafsir on a verse, ready to share: the verse as the Mushaf shares it, the book's text
 * under its own name and source. Null when the verse or the Tafsir can't be had.
 */
export async function bookShareContent(book: TafsirBook, surah: number, ayah: number, t: Labels, reference: string): Promise<ShareableContent | null> {
  const { markedVerseForSharing } = await import("./quranShareText");
  const verse = markedVerseForSharing(surah, ayah);
  if (!verse) return null;
  const labels = { kind: t.shareKind, reference, tafsirLabel: bookName(t, book), source: bookSource(t, book) };
  if (book === "saadi") {
    const tafsir = await getSaadiVerse(surah, ayah);
    if (tafsir.status !== "found") return null;
    return tafsirShareContent({ surah, ayah, text: verse }, saadiTextForSharing(tafsir.parsed), labels, saadiTextForCard(tafsir.parsed, ayah));
  }
  const tafsir = await getMuyassarVerse(surah, ayah);
  if (tafsir.status !== "found") return null;
  return tafsirShareContent({ surah, ayah, text: verse }, muyassarTextOutsideApp(tafsir.parsed), labels);
}

/** What a share sends: one book, or both (each still under its own name and source). */
export type TafsirShareChoice = TafsirBook | "both";

/**
 * Both Tafsirs on a verse in one share, in the booklet's order (al-Muyassar, then al-Sa'di): the verse
 * once, then each book as its own section, under its own name and source, its text exactly as that
 * book's own share sends it. Never merged. Null unless both can be had.
 */
export async function bothShareContent(surah: number, ayah: number, t: Labels, reference: string): Promise<ShareableContent | null> {
  const [muyassar, saadi] = await Promise.all([bookShareContent("muyassar", surah, ayah, t, reference), bookShareContent("saadi", surah, ayah, t, reference)]);
  if (!muyassar || !saadi) return null;
  return { ...muyassar, sections: [...(muyassar.sections ?? []), ...(saadi.sections ?? [])] };
}

/** The share for [choice]: one book's, or both. */
export const choiceShareContent = (choice: TafsirShareChoice, surah: number, ayah: number, t: Labels, reference: string) =>
  choice === "both" ? bothShareContent(surah, ayah, t, reference) : bookShareContent(choice, surah, ayah, t, reference);

/** Copies one book's Tafsir on a verse, as a share would send it. */
export async function copyBook(book: TafsirBook, surah: number, ayah: number, t: Labels, reference: string, language: "ar" | "en"): Promise<boolean> {
  const content = await bookShareContent(book, surah, ayah, t, reference);
  return !!content && (await copyShareText(content, language)) === "copied";
}

