import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { quranLabels } from "../data/quranLabels";
import { basairLabels } from "../data/basairLabels";
import { arabicDigits, surahMeta } from "../lib/quranMeta";
import { loadKfgqpcText, whenKfgqpcFontReady } from "../lib/kfgqpcText";
import {
  loadPageTafsirFontScale,
  loadPageTafsirPanelOffset,
  savePageTafsirPanelOffset,
  PAGE_TAFSIR_FONT_DEFAULT,
  PAGE_TAFSIR_FONT_STEPS,
  savePageTafsirFontScale,
  stepPageTafsirFont,
  type PageTafsir,
} from "../lib/pageTafsir";
import type { SaadiParsed, SaadiRun } from "../lib/saadiTafsir";
import type { MuyassarParsed } from "../lib/muyassarTafsir";
import { bookColophon, bookName, bookSource, type TafsirBook } from "../lib/tafsirBooks";
import { MushafSidePanel, type SidePanelLabels } from "./MushafWordMeanings";
import { MuyassarRuns } from "./basair/tafsirBooks";
import { NoteText, VerseWords, type VerseLine } from "./basair/TafsirReadingView";
import "./quran/kfgqpc-font.css";
import "./wordMeanings.css";

// The page's Tafsir in the reader's vertical side panel (lib/pageTafsir.ts): every verse on the page,
// in order, each under its number, with its whole Tafsir as the app's verified copy has it — from the
// book the reader chose, al-Muyassar or al-Sa'di, one at a time. al-Muyassar is drawn by the same
// MuyassarRuns as the Tafsir booklet; al-Sa'di as Basa'ir draws it (its quoted Qur'an, verse markers
// and the editor's notes after the text). The panel itself is the reader's existing one
// (MushafWordMeanings.tsx MushafSidePanel): same width, translucency, ×, icon and own scrolling.

const BOOKS: readonly TafsirBook[] = ["muyassar", "saadi"];

/**
 * The page's verses as the Mushaf has them, for al-Muyassar's verse headings (al-Sa'di prints its own):
 * the Complex's Unicode text with its verse-number glyph, drawn only once its font can draw it
 * (lib/kfgqpcText.ts), else Tanzil's text — the same rule as Basa'ir (TafsirReadingView useSurahText).
 * Keyed "surah:ayah". Read only; nothing is retyped.
 */
type PageVerseText = { kfgqpc: boolean; verses: Map<string, VerseLine> };
function usePageVerseText(verses: readonly (readonly [number, number])[] | null): PageVerseText | null {
  const key = verses?.map(([s, a]) => `${s}:${a}`).join(" ") ?? "";
  const [text, setText] = useState<{ key: string; value: PageVerseText } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    const wanted = key.split(" ").map((k) => k.split(":").map(Number) as [number, number]);
    void Promise.all([loadKfgqpcText(), whenKfgqpcFontReady()]).then(async ([all, font]) => {
      const map = new Map<string, VerseLine>();
      if (font && all) {
        const want = new Set(key.split(" "));
        for (const v of all) if (want.has(`${v.surah}:${v.ayah}`)) map.set(`${v.surah}:${v.ayah}`, { ayah: v.ayah, words: v.words, mark: v.mark });
      }
      if (map.size === wanted.length) {
        if (live) setText({ key, value: { kfgqpc: true, verses: map } });
        return;
      }
      const m = await import("../lib/quranShareText");
      const fallback = new Map<string, VerseLine>();
      for (const [s, a] of wanted) fallback.set(`${s}:${a}`, { ayah: a, words: m.markedVerseForSharing(s, a) ?? "" });
      if (live) setText({ key, value: { kfgqpc: false, verses: fallback } });
    });
    return () => {
      live = false;
    };
  }, [key]);
  return text?.key === key ? text.value : null;
}

/**
 * al-Muyassar's verse heading, laid out as al-Sa'di's printed heading (the verse first, in the
 * heading's colour, then the Tafsir): each verse it explains, complete, with its number — the
 * Complex's verse-number glyph, or (in Tanzil's text) the number in the heading's own style.
 */
function MuyassarVerses({ surah, ayahs, text }: { surah: number; ayahs: number[]; text: PageVerseText | null }) {
  if (!text) return null;
  const lines = ayahs.map((a) => text.verses.get(`${surah}:${a}`)).filter((v): v is VerseLine => !!v && !!v.words);
  if (lines.length === 0) return null;
  return (
    <p className={`dithar-pt-saadi-heading dithar-pt-verse ${text.kfgqpc ? "dithar-kfgqpc" : "dithar-tafsir-quran"}`} dir="rtl" lang="ar" data-pt-verse={`${surah}:${ayahs.join(",")}`}>
      {lines.map((v, i) => (
        <span key={v.ayah}>
          {i > 0 && " "}
          {text.kfgqpc ? (
            <VerseWords verse={v} />
          ) : (
            <>
              {v.words} <span className="dithar-pt-verse-num">({arabicDigits(v.ayah)})</span>
            </>
          )}
        </span>
      ))}
    </p>
  );
}

/** al-Sa'di's pieces as Basa'ir shows them: the editor's note numbers in place (the notes follow the text), a stray mark not drawn. */
function SaadiPieces({ runs }: { runs: readonly SaadiRun[] }) {
  return (
    <>
      {runs.map((run, i) => {
        if (run.kind === "stray") return null;
        if (run.kind === "note") return <sup key={i} className="dithar-pt-noteref" data-pt-noteref={run.index}>{arabicDigits(run.index + 1)}</sup>;
        if (run.kind === "marker") return <span key={i} className="dithar-saadi-marker" data-saadi-marker={run.verse}>{run.text}</span>;
        if (run.kind === "quote") return <span key={i} className="dithar-tafsir-quran">{run.text}</span>;
        return <span key={i}>{run.text}</span>;
      })}
    </>
  );
}

function SaadiText({ parsed, notesLabel }: { parsed: SaadiParsed; notesLabel: string }) {
  return (
    <div className="dithar-pt-text dithar-pt-saadi" dir="rtl" lang="ar" data-pt-text="">
      {parsed.paragraphs.map((p, i) => (
        <p key={i} className={p.heading ? "dithar-pt-saadi-heading" : undefined} data-pt-paragraph="">
          <SaadiPieces runs={p.runs} />
        </p>
      ))}
      {parsed.notes.length > 0 && (
        <aside className="dithar-pt-notes" aria-label={notesLabel} data-pt-notes="">
          {parsed.notes.map((note, i) => (
            <p key={i} data-pt-note={i}>
              <span className="dithar-pt-noteref">{arabicDigits(i + 1)}</span> <NoteText note={note} />
            </p>
          ))}
        </aside>
      )}
    </div>
  );
}

/**
 * `data` is the last page loaded: when the reader turns the page (or changes the book), it stays
 * until the new Tafsir arrives (no flash), then the list starts again at its top. `box` places the
 * panel level with the page: its top edge and height (px, in the reader); null keeps the CSS placement.
 */
export function PageTafsirFloat({
  data,
  page,
  book,
  onBook,
  box,
  side,
  onClose,
  savedScroll,
  onScrolled,
}: {
  data: PageTafsir | null;
  /** The page the reader shows. */
  page: number;
  /** The book chosen, and choosing another. */
  book: TafsirBook;
  onBook: (book: TafsirBook) => void;
  box: { top: number; height: number } | null;
  side: "left" | "right";
  onClose: () => void;
  savedScroll?: () => number;
  onScrolled?: (top: number) => void;
}) {
  const { language } = useLanguage();
  const t = quranLabels[language];
  const b = basairLabels[language];
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const surahName = (n: number) => {
    const meta = surahMeta(n);
    return meta ? (language === "en" ? meta.nameTranslit : meta.nameAr) : String(n);
  };
  const scroller = useRef<HTMLDivElement>(null);
  const verseText = usePageVerseText(data?.book === "muyassar" ? data.verses : null);

  // The text size of the verses and Tafsir (lib/pageTafsir.ts), kept on the device.
  const [scale, setScale] = useState(loadPageTafsirFontScale);
  const chooseScale = (next: number) => {
    setScale(next);
    savePageTafsirFontScale(next);
  };
  const smallest = PAGE_TAFSIR_FONT_STEPS[0];
  const largest = PAGE_TAFSIR_FONT_STEPS[PAGE_TAFSIR_FONT_STEPS.length - 1];

  // The Qur'an al-Muyassar quotes is drawn in the Complex's font once it can draw; until then (or
  // without it) MuyassarRuns shows the standard ornate brackets, as the booklet does.
  const [kfgqpc, setKfgqpc] = useState(false);
  useEffect(() => {
    let live = true;
    void whenKfgqpcFontReady().then((ok) => live && setKfgqpc(ok));
    return () => {
      live = false;
    };
  }, []);

  // A new page or book: back to the top of its list.
  const shown = useRef(data ? `${data.book}:${data.page}` : null);
  useLayoutEffect(() => {
    if (!data || `${data.book}:${data.page}` === shown.current) return;
    shown.current = `${data.book}:${data.page}`;
    if (scroller.current) scroller.current.scrollTop = 0;
    onScrolled?.(0);
  }, [data, onScrolled]);

  const labels: SidePanelLabels = {
    title: bookName(b, book),
    close: t.close,
    empty: t.pageTafsirLoading,
    holdHint: t.wordMeaningsHoldHint,
    gripHint: t.wordMeaningsGripHint,
    width: t.pageTafsirWidth,
    widthNames: t.wordMeaningsWidthNames,
  };
  const multiSurah = !!data && new Set(data.items.map((i) => i.surah)).size > 1;

  return (
    <MushafSidePanel
      side={side}
      labels={labels}
      page={data?.page ?? ""}
      empty={!data}
      contentKey={data}
      fonts={[['13px "Tajawal"', "التفسير"], ['14px "KFGQPC Hafs"', "ب"]]}
      onClose={onClose}
      savedScroll={savedScroll}
      onScrolled={onScrolled}
      scrollRef={scroller}
      box={box}
      move={{ load: loadPageTafsirPanelOffset, save: savePageTafsirPanelOffset, hint: t.pageTafsirMoveHint }}
      toolbar={
        <>
          <div className="dithar-pt-books" role="radiogroup" aria-label={b.chooseTafsir} data-pt-books="">
            {BOOKS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={book === k} onClick={() => book !== k && onBook(k)} data-pt-book-option={k}>
                {k === "saadi" ? b.saadiShort : b.muyassarShort}
              </button>
            ))}
          </div>
          <div className="dithar-pt-font" role="group" aria-label={t.pageTafsirFont} data-pt-font={scale}>
            <button type="button" onClick={() => chooseScale(stepPageTafsirFont(scale, -1))} disabled={scale <= smallest} aria-label={t.pageTafsirFontSmaller} title={t.pageTafsirFontSmaller} data-pt-font-smaller="">
              <Minus size={15} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => chooseScale(PAGE_TAFSIR_FONT_DEFAULT)} disabled={scale === PAGE_TAFSIR_FONT_DEFAULT} aria-label={t.pageTafsirFontReset} title={t.pageTafsirFontReset} data-pt-font-reset="">
              <RotateCcw size={14} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => chooseScale(stepPageTafsirFont(scale, 1))} disabled={scale >= largest} aria-label={t.pageTafsirFontLarger} title={t.pageTafsirFontLarger} data-pt-font-larger="">
              <Plus size={15} aria-hidden="true" />
            </button>
          </div>
        </>
      }
    >
      {data && (
        <div aria-busy={data.page !== page || data.book !== book} data-pt-page={data.page} data-pt-book={data.book} style={{ ["--pt-scale" as string]: scale }}>
          <ol className="dithar-wm-list dithar-pt-list">
            {data.items.map((item, i) => {
              const key = `${item.surah}:${item.ayahs.join(",")}`;
              const newSurah = i === 0 || data.items[i - 1].surah !== item.surah;
              const ref = item.ayahs.length > 1 ? t.pageTafsirAyahs(item.ayahs.map(digits)) : t.ayah(digits(item.ayahs[0]));
              return (
                <li key={key} className="dithar-pt-entry" data-pt-item={key} data-pt-status={item.status}>
                  {newSurah && (multiSurah || i === 0) && (
                    <p className="dithar-pt-surah" data-pt-surah={item.surah}>
                      {t.surah(surahName(item.surah))}
                    </p>
                  )}
                  <article className="dithar-pt-item">
                    <h3 className="dithar-pt-ref" data-pt-ref={item.ayahs.join(",")}>
                      {ref}
                    </h3>
                    {item.status !== "found" ? (
                      <p className="dithar-pt-missing" role="note" data-pt-missing="">
                        {t.pageTafsirUnavailable}
                      </p>
                    ) : data.book === "saadi" ? (
                      <SaadiText parsed={item.parsed as SaadiParsed} notesLabel={b.editorNotes} />
                    ) : (
                      <div className="dithar-pt-muyassar">
                        <MuyassarVerses surah={item.surah} ayahs={item.ayahs} text={verseText} />
                        <p className="dithar-pt-text" dir="rtl" lang="ar" data-pt-text="">
                          <MuyassarRuns runs={(item.parsed as MuyassarParsed).runs} kfgqpc={kfgqpc} />
                        </p>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
          <p className="dithar-wm-source" data-wm-source="">
            <span>{bookSource(b, data.book)}</span>
            <span className="dithar-wm-license">{bookColophon(b, data.book)}</span>
          </p>
        </div>
      )}
    </MushafSidePanel>
  );
}
