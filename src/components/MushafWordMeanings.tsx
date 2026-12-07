import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpenText, X } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { quranLabels } from "../data/quranLabels";
import { arabicDigits } from "../lib/quranMeta";
import {
  entryId,
  layoutMarginNotes,
  loadWordPanelWidth,
  nextWordPanelWidth,
  saveWordPanelWidth,
  settleWordPanelWidth,
  wordPanelPx,
  wordPanelWidths,
  type PageWordMeanings,
  type WordMeaningEntry,
  type WordPanelWidthPref,
} from "../lib/wordMeanings";
import { clampPanelMove, type PanelOffset } from "../lib/pageTafsir";
import "./quran/kfgqpc-font.css";
import "./wordMeanings.css";

// Word meanings beside the Mushaf page (lib/wordMeanings.ts). The page image is never drawn on here:
// the margin sits outside the page, and on phones a slim list floats over it without resizing or moving it,
// and the word a meaning belongs to is marked by the reader (QuranReaderScreen.tsx MushafSheet), on the
// verse's own line. Meanings are shown exactly as their source gives them, in reading order.

type Labels = (typeof quranLabels)["ar"];

function NoteBody({ e, showAyah, t, digits }: { e: WordMeaningEntry; showAyah: boolean; t: Labels; digits: (n: number) => string }) {
  return (
    <>
      {showAyah && (
        <span className="dithar-wm-ayah" data-wm-ayah={e.ayah}>
          {digits(e.ayah)}
        </span>
      )}
      <span className="dithar-wm-head dithar-kfgqpc" dir="rtl" lang="ar">
        {e.headword}
      </span>
      <span className="dithar-wm-meaning" dir="rtl" lang="ar">
        {e.meaning}
      </span>
      <span className="sr-only">{` · ${t.ayah(digits(e.ayah))} · ${t.wordMeaningsLine(digits(e.line))}`}</span>
    </>
  );
}

function SourceNote({ data, t }: { data: PageWordMeanings; t: Labels }) {
  const s = data.source;
  return (
    <p className="dithar-wm-source" data-wm-source="">
      {s.status && (
        <strong className="dithar-wm-flag" data-wm-flag="">
          {t.wordMeaningsPrototype}
        </strong>
      )}
      <span dir="rtl" lang="ar">
        {t.wordMeaningsSource} «{s.titleAr}»{s.publisherAr ? `، ${s.publisherAr}` : ""}
      </span>
      {s.license && (
        <bdi dir="ltr" className="dithar-wm-license">
          {s.license}
        </bdi>
      )}
    </p>
  );
}

/**
 * Wide screens with room beside the page: the meanings in a margin on its left, each level with the line its word is on,
 * stacked in reading order where they crowd (smaller type, a step at a time, only if they can't fit).
 */
export function WordMeaningsMargin({
  data,
  side,
  width,
  gap,
  height,
  pageTop,
  scale,
  active,
  onActivate,
}: {
  data: PageWordMeanings;
  side: "left" | "right";
  /** The column's width, its gap to the page, and its height (the page's artwork) in px. */
  width: number;
  gap: number;
  height: number;
  /** The page's y (page units) at the column's top, and px per page unit. */
  pageTop: number;
  scale: number;
  active: string | null;
  onActivate: (id: string | null) => void;
}) {
  const { language } = useLanguage();
  const t = quranLabels[language];
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const ref = useRef<HTMLElement>(null);
  const [k, setK] = useState(1);
  const [tops, setTops] = useState<number[] | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const notes = [...el.querySelectorAll<HTMLElement>("[data-wm-note]")];
    const y = (u: number) => (u - pageTop) * scale;
    const want = data.entries.map((e) => y(data.lineBounds[e.line - 1]));
    const head = Math.max(0, y(data.lineBounds[0]));
    const foot = Math.min(height, y(data.lineBounds[15]));
    const { tops: next, fits } = layoutMarginNotes(want, notes.map((n) => n.offsetHeight), head, foot);
    if (!fits && k > 0.8) {
      setK((v) => Math.round((v - 0.05) * 100) / 100);
      return;
    }
    setTops(next);
  }, [data, height, width, pageTop, scale, k]);

  return (
    <aside
      ref={ref}
      className="dithar-wm-margin"
      data-side={side}
      data-wm-margin={data.page}
      aria-label={t.wordMeanings}
      dir="rtl"
      style={{ [side === "left" ? "right" : "left"]: `calc(100% + ${gap}px)`, width, height, ["--wm-k" as string]: k }}
      onClick={(e) => e.stopPropagation()}
    >
      {data.entries.map((e, i) => {
        const id = entryId(e);
        return (
          <button
            key={id}
            type="button"
            className="dithar-wm-note"
            data-wm-note={id}
            data-wm-line={e.line}
            data-active={active === id ? "" : undefined}
            aria-pressed={active === id}
            style={{ top: tops?.[i] ?? 0, visibility: tops ? undefined : "hidden" }}
            onClick={() => onActivate(active === id ? null : id)}
          >
            <NoteBody e={e} showAyah={false} t={t} digits={digits} />
          </button>
        );
      })}
      <SourceNote data={data} t={t} />
    </aside>
  );
}

/** Holding the header or the handle this long (ms), without moving more than HOLD_SLOP px, sees through the list. */
const HOLD_MS = 350;
const HOLD_SLOP = 6;
/** Narrower than these (px): the count gives way; then the title (the × stays); the list keeps more room at its sides. */
const COMPACT_BELOW = 128;
const TITLE_MIN = 104;
const TIGHT_BELOW = 124;
/** Room kept beyond the list's widest unbreakable word: about one more Arabic letter at the words' size, and some air. */
const ONE_LETTER = Math.ceil(17 * 0.6);
const AIR = 6;
/** The width squeezed to, for an instant, to measure the list's widest unbreakable word (px). */
const PROBE = 40;
/** A moved panel keeps this far (px) from the reader's sides and bottom. */
const MOVE_EDGE = 4;

/** What the side panel says, in the reader's language (word meanings, or the page's Tafsir). */
export interface SidePanelLabels {
  title: string;
  close: string;
  empty: string;
  holdHint: string;
  gripHint: string;
  width: string;
  widthNames: Record<"narrow" | "medium" | "wide", string>;
}

/**
 * A slim vertical list floating over the page, always on the screen's left. The page keeps its full size
 * and place beneath it. Its free edge (towards the page) is a handle: dragged, the list narrows or
 * widens between Narrow, Medium (the default) and Wide (lib/wordMeanings.ts wordPanelWidths), settling
 * on one of the three when let go near it, and the width is kept on the device. Held still — the
 * handle, or the header — the whole list fades almost away (no blur) so the Qur'an text beneath reads
 * clearly; let go and it is back at once. The × leaves only the small book icon. Its list scrolls on
 * its own. What it lists is the caller's (WordMeaningsFloat; MushafPageTafsir.tsx PageTafsirFloat).
 */
export function MushafSidePanel({
  side,
  labels,
  page,
  count,
  empty,
  contentKey,
  fonts,
  onClose,
  savedScroll,
  onScrolled,
  scrollRef,
  box,
  toolbar,
  move,
  children,
}: {
  side: "left" | "right";
  labels: SidePanelLabels;
  /** The page shown (data-wm-float), or "" before it is known. */
  page: number | "";
  /** Shown beside the title when set. */
  count?: number;
  /** Nothing to list: the empty notice instead of the list and its handle. */
  empty: boolean;
  /** Changes when the list's content changes (it is measured again). */
  contentKey: unknown;
  /** Fonts the list draws with, as [CSS font, sample text]: measured again once they are in. */
  fonts?: [string, string][];
  onClose: () => void;
  /** Where the list was scrolled to when it closed (kept by the reader): it reopens there. */
  savedScroll?: () => number;
  onScrolled?: (top: number) => void;
  /** The list's scrolling element, for a caller that scrolls it (e.g. back to the top on a new page). */
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  /**
   * Level with the page: the panel's top edge and height (px, in the reader). Without it the panel sits
   * as the CSS places it (centred, only as tall as its list).
   */
  box?: { top: number; height: number } | null;
  /** A row under the header (e.g. the choice of Tafsir). */
  toolbar?: React.ReactNode;
  /**
   * The panel can be moved (the page's Tafsir, 2026-12-07): dragged by its header, or with the arrow
   * keys on the focused header, anywhere in the reader below the page's top edge — never off the screen.
   * Where it was moved to is kept by the caller as a share of the reader's size, and re-fitted whenever
   * the screen, the page or the panel changes size.
   */
  move?: { load: () => PanelOffset; save: (offset: PanelOffset) => void; hint: string };
  /** The list, with its rows (.dithar-wm-row or .dithar-pt-item) and source note (.dithar-wm-source). */
  children: React.ReactNode;
}) {
  const { language } = useLanguage();
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const t = labels;
  const panel = useRef<HTMLElement>(null);
  const ownScroller = useRef<HTMLDivElement>(null);
  const scroller = scrollRef ?? ownScroller;

  // ---- Width ----
  const [pref, setPref] = useState<WordPanelWidthPref>(loadWordPanelWidth);
  const [contentMin, setContentMin] = useState(96);
  const [vw, setVw] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 390));
  const [dragPx, setDragPx] = useState<number | null>(null);
  const widths = wordPanelWidths(vw, contentMin);
  const width = dragPx ?? wordPanelPx(pref, widths);
  const widthsRef = useRef(widths);
  widthsRef.current = widths;
  const choose = (next: WordPanelWidthPref) => {
    setPref(next);
    saveWordPanelWidth(next);
  };
  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /**
   * The narrowest the list can be without cutting anything: squeezed for an instant (in the same
   * frame, so never seen, and with the side room it keeps when slim), how far its widest unbreakable
   * word overflows its row — plus one letter and some air.
   */
  const measure = useCallback(() => {
    const el = panel.current;
    const list = scroller.current;
    if (!el || !list) return;
    const attrs = ["data-compact", "data-slim", "data-tight"] as const;
    const before = { width: el.style.width, attrs: attrs.map((a) => el.hasAttribute(a)) };
    el.setAttribute("data-measuring", "");
    el.style.width = `${PROBE}px`;
    for (const a of attrs) el.setAttribute(a, "");
    const rows = [...list.querySelectorAll<HTMLElement>(".dithar-wm-row, .dithar-wm-source, .dithar-pt-item")];
    const over = Math.max(0, ...rows.map((r) => r.scrollWidth - r.clientWidth));
    el.style.width = before.width;
    attrs.forEach((a, i) => el.toggleAttribute(a, before.attrs[i]));
    void el.offsetWidth;
    el.removeAttribute("data-measuring");
    setContentMin(Math.max(72, Math.ceil(PROBE + over) + ONE_LETTER + AIR));
  }, [scroller]);
  // Measured before the list is scrolled back (below), and again once its fonts are in.
  useLayoutEffect(() => {
    measure();
  }, [measure, contentKey]);
  const fontKey = JSON.stringify(fonts ?? []);
  useEffect(() => {
    const faces = typeof document !== "undefined" ? document.fonts : undefined;
    const wanted = JSON.parse(fontKey) as [string, string][];
    if (!faces || !wanted.length) return;
    let live = true;
    void Promise.all(wanted.map(([font, sample]) => faces.load(font, sample)))
      .catch(() => {})
      .then(() => live && measure());
    const late = () => live && measure();
    faces.addEventListener?.("loadingdone", late);
    return () => {
      live = false;
      faces.removeEventListener?.("loadingdone", late);
    };
  }, [measure, fontKey]);

  // Reopened: straight back to where the list was, before it is painted.
  useLayoutEffect(() => {
    if (scroller.current && savedScroll) scroller.current.scrollTop = savedScroll();
    // Only as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- See-through (press and hold) ----
  const [peeking, setPeeking] = useState(false);
  useEffect(() => {
    // Never left faded: leaving the app or the window ends it.
    const end = () => setPeeking(false);
    const onVisibility = () => document.hidden && end();
    window.addEventListener("blur", end);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", end);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const hold = useRef<{ id: number; x: number; y: number; timer: number } | null>(null);
  const endHold = (e: React.PointerEvent) => {
    if (!hold.current || e.pointerId !== hold.current.id) return;
    window.clearTimeout(hold.current.timer);
    hold.current = null;
    setPeeking(false);
  };

  // ---- Moving (only with `move`): dragged by the header past HOLD_SLOP, or the arrow keys ----
  // `moved` is the panel's move from its own place, in px; `share` the same as a share of the reader's
  // size, which is what is kept — so it is re-fitted to the screen whenever anything changes size.
  const moveOpt = useRef(move);
  moveOpt.current = move;
  const movable = !!move;
  const [moved, setMovedState] = useState({ x: 0, y: 0 });
  const movedRef = useRef(moved);
  const setMoved = (next: { x: number; y: number }) => {
    movedRef.current = next;
    setMovedState((cur) => (cur.x === next.x && cur.y === next.y ? cur : next));
  };
  const share = useRef<PanelOffset | null>(null);
  const moveDrag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const [moving, setMoving] = useState(false);
  /** The unmoved panel and the room it may use, in the reader's px; null before it is laid out. */
  const geometry = useCallback(() => {
    const el = panel.current;
    const reader = el?.offsetParent as HTMLElement | null | undefined;
    if (!el || !reader) return null;
    const p = reader.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (p.width <= 0 || p.height <= 0) return null;
    const natural = { left: r.left - p.left - movedRef.current.x, top: r.top - p.top - movedRef.current.y, width: r.width, height: r.height };
    // Never above the page's top edge (the page head and the toolbar stay clear), never off the screen.
    return { natural, room: { left: MOVE_EDGE, top: natural.top, right: p.width - MOVE_EDGE, bottom: p.height - MOVE_EDGE }, size: { w: p.width, h: p.height } };
  }, []);
  const keepShare = () => {
    const g = geometry();
    if (!g) return;
    share.current = { x: movedRef.current.x / g.size.w, y: movedRef.current.y / g.size.h };
    moveOpt.current?.save(share.current);
  };
  // Re-fitted as it opens, and whenever the screen, the page's box, the panel's width or its content change.
  useLayoutEffect(() => {
    if (!movable || moveDrag.current) return;
    share.current ??= moveOpt.current!.load();
    const g = geometry();
    if (!g) return;
    setMoved(clampPanelMove({ x: share.current.x * g.size.w, y: share.current.y * g.size.h }, g.natural, g.room));
  }, [movable, geometry, vw, box?.top, box?.height, width, contentKey]);
  const endMove = (e: React.PointerEvent) => {
    const m = moveDrag.current;
    if (!m || e.pointerId !== m.id) return;
    moveDrag.current = null;
    setMoving(false);
    keepShare();
  };
  const onMoveKey = (e: React.KeyboardEvent) => {
    if (!movable || e.target !== e.currentTarget) return;
    // Physical directions, in Arabic as in English: ← moves it left.
    const step = e.shiftKey ? 64 : 16;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    const g = geometry();
    if (!g || (!by && e.key !== "Home")) return;
    e.preventDefault();
    setMoved(by ? clampPanelMove({ x: movedRef.current.x + by[0], y: movedRef.current.y + by[1] }, g.natural, g.room) : { x: 0, y: 0 });
    keepShare();
  };

  // ---- The handle: drag to resize, tap to step, hold to see through ----
  const drag = useRef<{ id: number; x: number; w: number; next: number | null; moved: boolean; peek: boolean; timer: number; frame: number } | null>(null);
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    window.clearTimeout(d.timer);
    cancelAnimationFrame(d.frame);
    setDragPx(null);
    if (d.peek) {
      // A hold, not a resize: the width stays exactly as it was.
      setPeeking(false);
      return;
    }
    const w = widthsRef.current;
    if (!d.moved) {
      if (e.type === "pointerup") choose({ preset: nextWordPanelWidth(d.w, w) });
      return;
    }
    choose(settleWordPanelWidth(d.next ?? d.w, w).pref);
  };
  const widthName = (["narrow", "medium", "wide"] as const).find((n) => widths[n] === width);
  const noMenu = (e: React.SyntheticEvent) => e.preventDefault();

  return (
    <section
      ref={panel}
      className={`dithar-wm-float${dragPx !== null ? " is-resizing" : ""}${peeking ? " is-peeking" : ""}${moving ? " is-moving" : ""}`}
      style={{ ...(box ? { width, top: box.top, height: box.height } : { width }), ...(moved.x || moved.y ? { translate: `${moved.x}px ${moved.y}px` } : {}) }}
      data-aligned={box ? "" : undefined}
      data-movable={movable ? "" : undefined}
      data-moved={moved.x || moved.y ? `${moved.x},${moved.y}` : undefined}
      data-side={side}
      data-width={widthName ?? "custom"}
      data-compact={width < COMPACT_BELOW ? "" : undefined}
      data-slim={width < TITLE_MIN ? "" : undefined}
      data-tight={width < TIGHT_BELOW ? "" : undefined}
      data-wm-float={page}
      aria-label={t.title}
      onClick={(e) => e.stopPropagation()}
    >
      <header
        className="dithar-wm-float-head"
        title={move ? `${move.hint} · ${t.holdHint}` : t.holdHint}
        tabIndex={move ? 0 : undefined}
        aria-description={move ? move.hint : undefined}
        onKeyDown={onMoveKey}
        onContextMenu={noMenu}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest("[data-wm-close]")) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => setPeeking(true), HOLD_MS) };
        }}
        onPointerMove={(e) => {
          const m = moveDrag.current;
          if (m && e.pointerId === m.id) {
            const g = geometry();
            if (g) setMoved(clampPanelMove({ x: m.ox + e.clientX - m.x, y: m.oy + e.clientY - m.y }, g.natural, g.room));
            return;
          }
          const h = hold.current;
          if (!h || e.pointerId !== h.id || peeking) return;
          if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP) {
            window.clearTimeout(h.timer);
            hold.current = null;
            // Moved, not held: a movable panel follows the finger from where it was pressed.
            if (movable) {
              moveDrag.current = { id: e.pointerId, x: h.x, y: h.y, ox: movedRef.current.x, oy: movedRef.current.y };
              setMoving(true);
            }
          }
        }}
        onPointerUp={(e) => {
          endMove(e);
          endHold(e);
        }}
        onPointerCancel={(e) => {
          endMove(e);
          endHold(e);
        }}
        onLostPointerCapture={(e) => {
          endMove(e);
          endHold(e);
        }}
        data-wm-hold=""
      >
        <h2 className="dithar-wm-float-title">
          {t.title}
          {!!count && <span className="dithar-wm-count">{digits(count)}</span>}
        </h2>
        <button type="button" className="dithar-wm-close" onClick={onClose} aria-label={t.close} data-wm-close="">
          <X size={17} aria-hidden="true" />
        </button>
      </header>
      {toolbar}
      {empty ? (
        <p className="dithar-wm-float-empty">{t.empty}</p>
      ) : (
        <>
          <div ref={scroller} className="dithar-wm-float-scroll" dir="rtl" onScroll={(e) => onScrolled?.(e.currentTarget.scrollTop)} data-wm-float-scroll="">
            {children}
          </div>
          <div
            className="dithar-wm-grip"
            role="separator"
            aria-orientation="vertical"
            aria-label={t.width}
            aria-valuemin={widths.narrow}
            aria-valuemax={widths.wide}
            aria-valuenow={width}
            aria-valuetext={widthName ? t.widthNames[widthName] : `${width}px`}
            title={t.gripHint}
            tabIndex={0}
            onContextMenu={noMenu}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              const d = { id: e.pointerId, x: e.clientX, w: width, next: null, moved: false, peek: false, timer: 0, frame: 0 };
              // Held still on the handle: see through instead of resizing.
              d.timer = window.setTimeout(() => {
                if (drag.current === d && !d.moved) {
                  d.peek = true;
                  setPeeking(true);
                }
              }, HOLD_MS);
              drag.current = d;
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || e.pointerId !== d.id || d.peek) return;
              const dx = e.clientX - d.x;
              if (Math.abs(dx) <= 3 && !d.moved) return;
              d.moved = true;
              window.clearTimeout(d.timer);
              // The free edge follows the finger; the edge against the screen stays put.
              d.next = d.w + (side === "left" ? dx : -dx);
              if (!d.frame) {
                d.frame = requestAnimationFrame(() => {
                  d.frame = 0;
                  if (drag.current === d && d.next !== null) {
                    const w = widthsRef.current;
                    setDragPx(Math.round(Math.min(Math.max(d.next, w.narrow), w.wide)));
                  }
                });
              }
            }}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onKeyDown={(e) => {
              // The arrow keys move the free edge (towards the page widens); Home and End give Narrow and Wide.
              const widen = side === "left" ? "ArrowRight" : "ArrowLeft";
              const narrow = side === "left" ? "ArrowLeft" : "ArrowRight";
              let next: number | null = null;
              if (e.key === widen) next = width + 8;
              else if (e.key === narrow) next = width - 8;
              else if (e.key === "Home") next = widths.narrow;
              else if (e.key === "End") next = widths.wide;
              if (next === null) return;
              e.preventDefault();
              e.stopPropagation(); // not a page turn
              choose(settleWordPanelWidth(next, widths).pref);
            }}
            data-wm-grip=""
          >
            <span />
          </div>
        </>
      )}
    </section>
  );
}

/** The word meanings in the side panel (kept for a licensed source; the reader now lists the page's Tafsir there). Choosing a meaning marks its word's line on the page and keeps the list open. */
export function WordMeaningsFloat({
  data,
  side,
  active,
  onActivate,
  onClose,
  savedScroll,
  onScrolled,
}: {
  data: PageWordMeanings | null;
  side: "left" | "right";
  active: string | null;
  onActivate: (id: string | null) => void;
  onClose: () => void;
  savedScroll?: () => number;
  onScrolled?: (top: number) => void;
}) {
  const { language } = useLanguage();
  const t = quranLabels[language];
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const entries = data?.entries ?? [];
  const labels: SidePanelLabels = {
    title: t.wordMeanings,
    close: t.close,
    empty: t.wordMeaningsNone,
    holdHint: t.wordMeaningsHoldHint,
    gripHint: t.wordMeaningsGripHint,
    width: t.wordMeaningsWidth,
    widthNames: t.wordMeaningsWidthNames,
  };
  return (
    <MushafSidePanel
      side={side}
      labels={labels}
      page={data?.page ?? ""}
      count={entries.length}
      empty={entries.length === 0}
      contentKey={data}
      fonts={entries.length ? [['17px "KFGQPC Hafs"', entries.map((e) => e.headword).join(" ")], ['12px "Tajawal"', entries[0].meaning]] : []}
      onClose={onClose}
      savedScroll={savedScroll}
      onScrolled={onScrolled}
    >
      <ol className="dithar-wm-list">
        {entries.map((e) => {
          const id = entryId(e);
          return (
            <li key={id}>
              <button
                type="button"
                className="dithar-wm-row"
                data-wm-note={id}
                data-wm-line={e.line}
                data-active={active === id ? "" : undefined}
                aria-pressed={active === id}
                onClick={() => onActivate(active === id ? null : id)}
              >
                <NoteBody e={e} showAyah t={t} digits={digits} />
              </button>
            </li>
          );
        })}
      </ol>
      {data && <SourceNote data={data} t={t} />}
    </MushafSidePanel>
  );
}

/**
 * The closed list, on a phone: a small, quiet book icon in a spot that touches nothing of the page
 * (lib/wordMeanings.ts findWordIconSpot). A tap brings the list back as it was.
 */
/** How far a finger must travel on the icon before it is a drag rather than a tap. */
export const WORD_ICON_DRAG_PX = 8;
const ICON_KEY_STEP = 16;

export function WordMeaningsIcon({
  left,
  top,
  size,
  ring = true,
  onOpen,
  onMoved,
  label,
  title,
}: {
  left: number;
  top: number;
  size: number;
  /** Its invisible 44 px tap ring (off where only the icon itself fits beside the page). */
  ring?: boolean;
  onOpen: () => void;
  /** Where it was dragged (or moved with the arrow keys) to, in the same coordinates as [left]/[top]. Without it, it stays put. */
  onMoved?: (left: number, top: number) => void;
  label?: string;
  title?: string;
}) {
  const { language } = useLanguage();
  const t = quranLabels[language];
  // A finger on it: a tap until it travels WORD_ICON_DRAG_PX; then it follows the finger, and the click that ends it opens nothing.
  const press = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const swallowClick = useRef(false);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const within = (el: HTMLElement, dx: number, dy: number) => {
    const room = el.offsetParent as HTMLElement | null;
    if (!room) return { dx, dy };
    const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    return { dx: clamp(dx, -left, room.clientWidth - size - left), dy: clamp(dy, -top, room.clientHeight - size - top) };
  };
  return (
    <button
      type="button"
      className={ring ? "dithar-wm-icon" : "dithar-wm-icon dithar-wm-icon--tight"}
      style={{ left, top, width: size, height: size, transform: drag ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined, touchAction: onMoved ? "none" : undefined }}
      data-wm-icon-dragging={drag ? "" : undefined}
      onPointerDown={(e) => {
        if (!onMoved || (e.pointerType === "mouse" && e.button !== 0)) return;
        press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
        swallowClick.current = false;
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (!p || p.id !== e.pointerId) return;
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        if (!p.dragging) {
          if (Math.hypot(dx, dy) < WORD_ICON_DRAG_PX) return;
          p.dragging = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Not captured: it still follows while the finger stays on it.
          }
        }
        e.stopPropagation();
        setDrag(within(e.currentTarget, dx, dy));
      }}
      onPointerUp={(e) => {
        const p = press.current;
        press.current = null;
        if (!p || p.id !== e.pointerId || !p.dragging) return;
        e.stopPropagation();
        swallowClick.current = true;
        const d = within(e.currentTarget, e.clientX - p.x, e.clientY - p.y);
        setDrag(null);
        onMoved?.(left + d.dx, top + d.dy);
      }}
      onPointerCancel={() => {
        press.current = null;
        setDrag(null);
      }}
      onKeyDown={(e) => {
        if (!onMoved) return;
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        onMoved(left + step[0] * ICON_KEY_STEP, top + step[1] * ICON_KEY_STEP);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        onOpen();
      }}
      aria-label={label ?? t.wordMeaningsOpen}
      title={title ?? t.wordMeanings}
      data-wm-icon=""
    >
      <BookOpenText size={Math.round(size * 0.47)} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
