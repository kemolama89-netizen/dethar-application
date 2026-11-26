import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { onboardingLabels } from "../data/onboardingLabels";
import { useBackDismiss } from "../lib/backOverlays";
import { setReaderTourState } from "../lib/tourBridge";
import { READER_PAGE, TOUR_STEPS, stepPlace, type TourStep } from "../lib/tourSteps";

const GUTTER = 16;
const RING_PAD = 6;
const STEM = 12;
/** How long a step waits for its control to appear (a screen loading, a card arriving) before it is passed over. */
const WAIT_MS = 4000;
const POLL_MS = 80;

/**
 * The first matching element that is actually on screen: laid out (some markers exist in two layouts)
 * and not inside something hidden — the reader's tools are laid out but hidden (aria-hidden, inert)
 * until shown, and must never be lit then.
 */
function findTarget(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    if (el.closest("[aria-hidden='true'], [inert]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

type Box = { top: number; left: number; width: number; height: number };

/**
 * The first-time guided tour («العتبة»): forty short steps through the real app — Home (prayer times,
 * the two switches, the lamps, «مختارات اليوم», the language), the Adhkar, the Tasbeeh, the Mushaf (the
 * page, its tools, its page controls, a verse's actions, the page Tafsir) and Settings → «جولة داخل
 * التطبيق». Each step dims the app and lights ONE real control with a short note beside it.
 *
 * Steps 16–31 carry straight on into Prayer and Adhan: Location, Prayer notifications, Adhan audio, the
 * Weekly schedule and the scheduled Audio Adhkar, each Settings page opened in turn; then 32–39, Reminders
 * and the home-screen widget, on Settings → «التذكيرات» and «ودجت الشاشة الرئيسية».
 *
 * It explains, never acts: it opens the screen a step is on (App.tsx passes `onNavigate`) and asks the
 * Mushaf reader to show its own controls or mark a verse (lib/tourBridge.ts), but it never presses a
 * control, plays anything, asks for a permission or changes a setting; App.tsx puts the reading position
 * back as it was. The app beneath can't be tapped while it shows. A step whose control doesn't appear in
 * time is passed over — it never points at the wrong thing — and Skip, Finish or Android Back end it
 * (App.tsx then returns Home). Each section's deeper guidance stays a one-line hint on its first visit
 * (FirstVisitHint).
 *
 * Layered above the Mushaf and its Tafsir views, below the share sheet and the launch intro.
 */
export function OnboardingTour({
  onClose,
  place: currentPlace,
  onNavigate,
  steps = TOUR_STEPS,
  waitMs = WAIT_MS,
}: {
  onClose: (how: "finished" | "skipped") => void;
  /**
   * Where the app is now (lib/tourSteps.ts tourPlace: the screen, and on Settings its page); with
   * `onNavigate`, the tour opens each step's place when it isn't already there.
   */
  place?: string;
  onNavigate?: (step: TourStep) => void;
  steps?: readonly TourStep[];
  waitMs?: number;
}) {
  const { language, dir } = useLanguage();
  const t = onboardingLabels[language];
  const [index, setIndex] = useState(0);
  // The step whose control is on screen now (and lit); null while the tour waits for it.
  const [ready, setReady] = useState<number | null>(null);
  const [ring, setRing] = useState<Box | null>(null);
  const [card, setCard] = useState<{ top: number; left: number; below: boolean; stemX: number; centred: boolean } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  // Which way the user is going: a step that can't be shown is passed over in that direction.
  const direction = useRef<1 | -1>(1);
  const shownAny = useRef(false);
  const closed = useRef(false);
  // The latest navigate callback (App.tsx passes a fresh one each render): a step's effect needn't re-run for it.
  const navigateRef = useRef(onNavigate);
  useEffect(() => {
    navigateRef.current = onNavigate;
  });
  const navigates = onNavigate !== undefined;
  const step = steps[index];
  const last = index === steps.length - 1;

  const close = useCallback(
    (how: "finished" | "skipped") => {
      if (closed.current) return;
      closed.current = true;
      setReaderTourState(null);
      onClose(how);
    },
    [onClose],
  );
  const skip = useCallback(() => close("skipped"), [close]);
  useBackDismiss(true, skip);
  // Never left asking the reader for anything after the tour is gone.
  useEffect(() => () => setReaderTourState(null), []);

  const go = useCallback(
    (next: number, way: 1 | -1) => {
      direction.current = way;
      setReady(null);
      setRing(null);
      setCard(null);
      if (next >= steps.length) close(shownAny.current ? "finished" : "skipped");
      else setIndex(Math.max(0, next));
    },
    [steps.length, close],
  );

  // Where the lit control is — and where the note goes: below it if there is room, else above it.
  const place = useCallback(() => {
    if (!step || ready !== index) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ch = cardRef.current?.offsetHeight ?? 190;
    const cw = cardRef.current?.offsetWidth ?? Math.min(340, vw - GUTTER * 2);
    const left = Math.max(GUTTER, (vw - cw) / 2);
    if (!step.target) {
      setRing(null);
      setCard({ top: Math.max(GUTTER, (vh - ch) / 2), left, below: true, stemX: 24, centred: true });
      return;
    }
    const el = findTarget(step.target);
    if (!el) return;
    const own = el.getBoundingClientRect();
    const extra = step.with ? findTarget(step.with)?.getBoundingClientRect() : undefined;
    const r = extra
      ? { top: Math.min(own.top, extra.top), left: Math.min(own.left, extra.left), right: Math.max(own.right, extra.right), bottom: Math.max(own.bottom, extra.bottom) }
      : { top: own.top, left: own.left, right: own.right, bottom: own.bottom };
    // Moved off screen since it was brought into view (content above it finished loading): back into view —
    // the scroll re-places it. Only when the lit area fits on screen, so this never loops.
    const vhNow = window.innerHeight;
    if ((r.top < 0 || r.bottom > vhNow) && r.bottom - r.top < vhNow * 0.8) {
      el.scrollIntoView?.({ block: "center", inline: "nearest" });
      const after = el.getBoundingClientRect();
      if (after.top !== own.top) return;
    }
    const box = { top: r.top - RING_PAD, left: r.left - RING_PAD, width: r.right - r.left + RING_PAD * 2, height: r.bottom - r.top + RING_PAD * 2 };
    setRing(box);
    const spaceBelow = vh - (box.top + box.height);
    const need = ch + STEM + GUTTER;
    // Below when it fits; else above when that fits; else whichever side has more room.
    const below = spaceBelow >= need ? true : box.top >= need ? false : spaceBelow >= box.top;
    const top = below ? box.top + box.height + STEM : box.top - STEM - ch;
    const centre = box.left + box.width / 2;
    // Always centred with the same side margins; only the stem points at the target.
    setCard({ top: Math.max(GUTTER, Math.min(top, vh - ch - GUTTER)), left, below, stemX: Math.min(Math.max(centre - left, 24), cw - 24), centred: false });
  }, [step, ready, index]);

  // Each step: its screen first, then what the reader should show, then its control — waited for.
  useEffect(() => {
    if (!step || closed.current) return;
    if (navigates && currentPlace !== stepPlace(step)) {
      navigateRef.current?.(step);
      return; // runs again once the place has changed
    }
    setReaderTourState(step.screen === "quran" ? (step.reader ?? READER_PAGE) : null);
    if (!step.target) {
      shownAny.current = true;
      setReady(index);
      return;
    }
    let timer = 0;
    const started = Date.now();
    const look = () => {
      const el = findTarget(step.target!);
      if (el) {
        // Off screen (a short phone, a long list): brought into view first — it scrolls, nothing is pressed.
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) el.scrollIntoView?.({ block: "center", inline: "nearest" });
        shownAny.current = true;
        setReady(index);
        return;
      }
      if (Date.now() - started >= waitMs) {
        // Not there (an unusual layout, a card that never came): passed over, never pointed at wrongly.
        const next = index + direction.current;
        if (next < 0) go(index + 1, 1);
        else go(next, direction.current);
        return;
      }
      timer = window.setTimeout(look, POLL_MS);
    };
    look();
    return () => window.clearTimeout(timer);
  }, [step, index, currentPlace, navigates, waitMs, go]);

  // Placed once the control is there, again once the note's own size is known, and once the reader's
  // tools have finished sliding in.
  useLayoutEffect(() => {
    if (ready !== index) return;
    place();
    const frame = window.requestAnimationFrame(place);
    const settle = window.setTimeout(place, 350);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [ready, index, place, language]);

  useEffect(() => {
    const again = () => window.requestAnimationFrame(place);
    window.addEventListener("resize", again);
    window.addEventListener("orientationchange", again);
    window.addEventListener("scroll", again, true);
    return () => {
      window.removeEventListener("resize", again);
      window.removeEventListener("orientationchange", again);
      window.removeEventListener("scroll", again, true);
    };
  }, [place]);

  const shown = ready === index && card !== null;
  // Focus follows the step once its note shows, for keyboards and screen readers.
  useEffect(() => {
    if (shown) primaryRef.current?.focus({ preventScroll: true });
  }, [shown, index]);

  if (!step) return null;
  const copy = t.steps[step.id];
  return (
    <div className="dithar-tour fixed inset-0 z-[88]" dir={dir} data-onboarding-tour={step.id} data-onboarding-ready={shown ? "" : undefined}>
      {/* Blocks taps on the app while the tour shows: the tour points, it never presses. */}
      <div className="absolute inset-0" aria-hidden="true" onClick={(e) => e.stopPropagation()} />
      {/* No ring (a centred note, or waiting for the next control): the whole app dimmed alike. */}
      {!ring && <div className="dithar-tour__veil pointer-events-none absolute inset-0" aria-hidden="true" data-onboarding-veil="" />}
      {ring && (
        <div
          className="dithar-tour__ring pointer-events-none absolute"
          style={{ top: ring.top, left: ring.left, width: ring.width, height: ring.height }}
          aria-hidden="true"
          data-onboarding-ring=""
        />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.dialog}
        aria-describedby="dithar-tour-body"
        className="dithar-tour__card absolute"
        style={{ top: card?.top ?? -9999, left: card?.left ?? 0, visibility: shown ? "visible" : "hidden" }}
        data-onboarding-card=""
      >
        {card && !card.centred && (
          <span
            className="dithar-tour__stem"
            aria-hidden="true"
            style={{ [card.below ? "top" : "bottom"]: -STEM, left: card.stemX - 0.5, height: STEM }}
          />
        )}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="dithar-tour__title" data-onboarding-title="">
            {copy.title}
          </h2>
          <span className="dithar-tour__count" dir="ltr" data-onboarding-count="">
            {t.step(index + 1, steps.length)}
          </span>
        </div>
        <p id="dithar-tour-body" className="dithar-tour__body" aria-live="polite">
          {copy.body}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            ref={primaryRef}
            type="button"
            className="dithar-tour__primary"
            disabled={!shown}
            onClick={() => (last ? close("finished") : go(index + 1, 1))}
            data-onboarding-next=""
          >
            {last ? t.finish : t.next}
          </button>
          {index > 0 && (
            <button type="button" className="dithar-tour__secondary" disabled={!shown} onClick={() => go(index - 1, -1)} data-onboarding-back="">
              {t.back}
            </button>
          )}
          <span className="flex-1" />
          {!last && (
            <button type="button" className="dithar-tour__skip" onClick={skip} data-onboarding-skip="">
              {t.skip}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
