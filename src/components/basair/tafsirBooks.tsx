// The two Tafsirs side by side (Basa'ir and the Tafsir booklet): the choice of which to show
// (lib/tafsirMode.ts), each book's name set in a gap in a gold rule with its own copy and share,
// al-Muyassar's words as the screen shows them, and the choice of book when sharing with both shown.
// Nothing here writes or changes a word of Tafsir.
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, Share2, X } from "lucide-react";
import { useLanguage } from "../../theme/LanguageContext";
import { basairLabels } from "../../data/basairLabels";
import { muyassarTextOutsideApp } from "../../lib/muyassarTafsir";
import type { MuyassarRun } from "../../lib/muyassarTafsir";
import { TAFSIR_MODES } from "../../lib/tafsirMode";
import type { TafsirMode } from "../../lib/tafsirMode";
import { bookName } from "../../lib/tafsirBooks";
import type { Labels, TafsirBook, TafsirShareChoice } from "../../lib/tafsirBooks";

const modeName = (t: Labels, mode: TafsirMode) => (mode === "saadi" ? t.saadiShort : mode === "muyassar" ? t.muyassarShort : t.bothShort);

/** al-Muyassar's words as shown: its opening verse number, its text, and the Qur'an it quotes in the Complex's font. */
export function MuyassarRuns({ runs, kfgqpc }: { runs: readonly MuyassarRun[]; kfgqpc: boolean }) {
  return (
    <>
      {runs.map((run, i) => {
        if (run.kind === "marker") return <span key={i} className="dithar-saadi-marker" data-muyassar-marker={run.verses.join(",")}>{run.text}</span>;
        if (run.kind === "text") return <span key={i}>{run.text}</span>;
        // Its brackets are the Complex's own glyphs, drawn only by its font. Should that font be
        // unavailable, the standard ornate brackets stand in (lib/muyassarTafsir.ts muyassarTextOutsideApp).
        return kfgqpc ? (
          <span key={i} className="dithar-muyassar-quran dithar-kfgqpc" data-muyassar-quran="">
            <BoundBrackets text={run.text} />
          </span>
        ) : (
          <span key={i} className="dithar-tafsir-quran" data-muyassar-quran="fallback">
            <BoundBrackets text={muyassarTextOutsideApp({ runs: [run], verses: [] })} />
          </span>
        );
      })}
    </>
  );
}

/**
 * A quotation's opening bracket kept on one line with its first word, and its closing bracket with
 * its last (the source sometimes has a space after the opening bracket, as in 1:1). Layout only:
 * the pieces are the text's own characters, in order.
 */
function BoundBrackets({ text }: { text: string }) {
  const head = /^\S*\s?\S+/u.exec(text)?.[0] ?? "";
  const rest = text.slice(head.length);
  const tail = /\S+$/u.exec(rest)?.[0] ?? "";
  const middle = rest.slice(0, rest.length - tail.length);
  return (
    <>
      <span className="dithar-nowrap">{head}</span>
      {middle}
      {tail && <span className="dithar-nowrap">{tail}</span>}
    </>
  );
}

/**
 * The choice of Tafsir, as a quiet row: three words, the current one gold and underlined. Each is a
 * full-size touch target (44px tall, 56px wide at least), and the row is a radio group.
 */
export function TafsirModeRow({ mode, onChange }: { mode: TafsirMode; onChange: (mode: TafsirMode) => void }) {
  const { language } = useLanguage();
  const t = basairLabels[language];
  return (
    <div className="dithar-tafsir-modes" role="radiogroup" aria-label={t.chooseTafsir} data-tafsir-modes="">
      <span className="dithar-tafsir-modes-label" aria-hidden="true">
        {t.tafsirChoice}
      </span>
      {TAFSIR_MODES.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => onChange(m)} data-tafsir-mode-option={m}>
          {modeName(t, m)}
        </button>
      ))}
    </div>
  );
}

/** A copy that says it copied (or couldn't), for a moment, in place of its icon. */
function useCopyState() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = async (copy: () => Promise<boolean>) => {
    const ok = await copy().catch(() => false);
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };
  return [state, run] as const;
}

/** A book's copy and share: icon buttons (44px), with the copy's outcome announced. */
export function TafsirActions({ book, onShare, onCopy }: { book: TafsirBook; onShare: () => void; onCopy: () => Promise<boolean> }) {
  const { language } = useLanguage();
  const t = basairLabels[language];
  const name = bookName(t, book);
  const [copy, runCopy] = useCopyState();
  return (
    <span className="dithar-tafsir-actions" data-tafsir-actions={book}>
      <button type="button" onClick={() => void runCopy(onCopy)} aria-label={t.copyTafsir(name)} data-tafsir-copy={book} data-copy-state={copy}>
        {copy === "copied" ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
      </button>
      <button type="button" onClick={onShare} aria-label={t.shareTafsir(name)} data-tafsir-share-book={book}>
        <Share2 size={18} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status">
        {copy === "copied" ? t.copied : copy === "failed" ? t.copyFailed : ""}
      </span>
    </span>
  );
}

/** A book's name, set in a gap in a gold rule, with its copy and share at the row's end. */
export function TafsirSectionHead({ book, onShare, onCopy }: { book: TafsirBook; onShare: () => void; onCopy: () => Promise<boolean> }) {
  const { language } = useLanguage();
  const t = basairLabels[language];
  return (
    <div className="dithar-tafsir-section-head" data-tafsir-section-head={book}>
      <span className="dithar-tafsir-section-rule" aria-hidden="true" />
      <h3 className="dithar-tafsir-section-name">{bookName(t, book)}</h3>
      <span className="dithar-tafsir-section-rule" aria-hidden="true" />
      <TafsirActions book={book} onShare={onShare} onCopy={onCopy} />
    </div>
  );
}

/**
 * With both shown, a share asks which book. [withBoth] (the booklet) adds a third choice after a rule:
 * both together, each still under its own name and source, never merged into one text.
 */
type ShareWhichProps = { onClose: () => void } & ({ withBoth: true; onChoose: (choice: TafsirShareChoice) => void } | { withBoth?: false; onChoose: (book: TafsirBook) => void });
export function ShareWhich(props: ShareWhichProps) {
  const { onClose, withBoth = false } = props;
  const onChoose = props.onChoose as (choice: TafsirShareChoice) => void;
  const { language, dir } = useLanguage();
  const t = basairLabels[language];
  const title = withBoth ? t.shareWhat : t.shareWhich;
  return (
    <div className="dithar-share-which-layer" data-share-which="">
      <div className="dithar-share-which-scrim" onClick={onClose} aria-hidden="true" />
      <div className="dithar-share-which" dir={dir} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dithar-share-which-top">
          <p>{title}</p>
          <button type="button" onClick={onClose} aria-label={t.close} data-share-which-close="">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {(["muyassar", "saadi"] as const).map((book) => (
          <button key={book} type="button" className="dithar-share-which-option" onClick={() => onChoose(book)} data-share-which-option={book}>
            <BookOpen size={17} aria-hidden="true" />
            <span>{withBoth ? t.shareAlone(book === "saadi" ? t.saadiShort : t.muyassarShort) : bookName(t, book)}</span>
          </button>
        ))}
        {withBoth && (
          <>
            <span className="dithar-share-which-rule" aria-hidden="true" />
            <button type="button" className="dithar-share-which-option" onClick={() => onChoose("both")} data-share-which-option="both">
              <BookOpen size={17} aria-hidden="true" />
              <span className="dithar-share-which-both">
                <span>{t.shareBoth}</span>
                <small>{t.shareBothNote}</small>
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** The booklet's choice of Tafsir: a chip naming the current one, opening the three choices under the bar. */
export function BookletModeChip({ mode, onChange }: { mode: TafsirMode; onChange: (mode: TafsirMode) => void }) {
  const { language } = useLanguage();
  const t = basairLabels[language];
  const [open, setOpen] = useState(false);
  return (
    <span className="dithar-booklet-modes">
      <button type="button" className="dithar-booklet-mode-chip" aria-haspopup="true" aria-expanded={open} aria-label={`${t.chooseTafsir}: ${modeName(t, mode)}`} onClick={() => setOpen((o) => !o)} data-booklet-mode-chip={mode}>
        <span className="dithar-booklet-mode-pill">
          <BookOpen size={15} aria-hidden="true" />
          <span>{modeName(t, mode)}</span>
        </span>
      </button>
      {open && (
        <span className="dithar-booklet-mode-menu" role="radiogroup" aria-label={t.chooseTafsir} data-booklet-mode-menu="">
          {TAFSIR_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => {
                setOpen(false);
                onChange(m);
              }}
              data-booklet-mode-option={m}
            >
              <span>{m === "both" ? t.bothShort : bookName(t, m)}</span>
              {mode === m && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
