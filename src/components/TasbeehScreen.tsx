// The in-app Tasbeeh counter (2026-12-04). The floating counter is DITHAR's primary
// Tasbeeh; this is its equivalent inside the app, wherever the floating one can't
// run (web, iOS, the overlay permission refused, «فوق التطبيقات» turned off) and
// whenever Voice Tasbeeh listens (listening needs the app in the foreground).
//
// It replicates the native counter (android/.../floatingtasbeeh/FullScreenCounterView.kt):
// the look's deep veil (or the chosen background) inside a thin gold frame; the hint
// «المس أي مكان للتسبيح»; the dhikr in Amiri, its count in gold, the 140 px hairline and
// «33 من 100»; a tap anywhere above the controls counts once; the number dims and comes
// back over the dhikr's own pacing time, during which a tap is ignored. The three
// controls are الأذكار · الصوت · إغلاق — تصغير has no meaning inside the app, so its place
// holds Voice Tasbeeh.
//
// Everything that counts is unchanged from the screen it replaces: the same counter
// store, Statistics log, selection sync with the floating counter, per-dhikr pacing,
// targets and their one-time celebration, haptics, and the Voice Tasbeeh path.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { useLook } from "../theme/LookContext";
import type { LookId } from "../theme/looks";
import { DeviceFrame } from "./DeviceFrame";
import { dhikrItems, tasbeehLabels } from "../data/tasbeeh";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { recordTasbeehRepetitions } from "../lib/stats";
import { loadTasbeehCounters, subscribeTasbeehCounters } from "../lib/tasbeehCounters";
import { loadSelectedDhikrId, saveSelectedDhikrId, loadTasbeehTargets, loadCelebratedTargets, saveCelebratedTargets } from "../lib/tasbeehSelection";
import { commitManualTasbeehRepetition, applyVoiceTasbeehCountIncrement } from "../lib/tasbeehCommit";
import { computeTasbeehReadyDurationMs } from "../lib/tasbeehTiming";
import { usePrefersReducedMotion } from "../lib/motion";
import { useVoiceTasbeeh } from "../lib/useVoiceTasbeeh";
import { useBackDismiss } from "../lib/backOverlays";
import { FloatingTasbeeh, isFloatingTasbeehAvailable } from "../lib/floatingTasbeehBridge";
import { pushFloatingSelectedDhikr, readFloatingSelectedDhikr, subscribeFloatingSelectedDhikr } from "../lib/floatingTasbeehSync";
import { counterBackgroundCss, useCounterBackground } from "../lib/floatingBackgrounds";
import { loadFloatingPreferred, saveOverlayPermissionDeclined } from "../lib/tasbeehLaunch";
import { CounterIcon, Hairline, MicIcon, VeilControl } from "./TasbeehCounterParts";
import { counterPalette, dhikrFontPx, rgba } from "../lib/counterStyle";

interface TasbeehScreenProps {
  /** إغلاق, and the system Back: back to wherever the user came from. */
  onClose: () => void;
  /** The Adhkar sheet's «الإعدادات»: Settings → السبحة. */
  onOpenSettings: () => void;
  /** Settings → السبحة → «التسبيح الصوتي» is on: start listening at once (the user chose it). */
  autoListen?: boolean;
}

const isDevBuild = import.meta.env.DEV;

// Haptics — unchanged from the screen this replaces: one short tick per accepted count,
// with a haptic-only guard so a burst never stacks vibrations. Never gates the count.
const TAP_VIBRATION_MS = 28;
const HAPTIC_MIN_INTERVAL_MS = 80;
let lastHapticAt = -Infinity;
function triggerTapHaptic() {
  const now = Date.now();
  if (now - lastHapticAt < HAPTIC_MIN_INTERVAL_MS) return;
  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
      lastHapticAt = now;
      navigator.vibrate(TAP_VIBRATION_MS);
    }
  } catch (error) {
    if (isDevBuild) console.log("[dithar:haptic] navigator.vibrate threw", error);
  }
}

const isKnownDhikrId = (id: number) => dhikrItems.some((d) => d.id === id);
const parseTarget = (input: string | undefined) => (input && /^[1-9]\d*$/.test(input) ? Number(input) : null);

export function TasbeehScreen({ onClose, onOpenSettings, autoListen = false }: TasbeehScreenProps) {
  const { language } = useLanguage();
  const { look } = useLook();
  const t = tasbeehLabels[language];
  const s = tasbeehSurfaceLabels[language];
  const palette = counterPalette(look);
  const background = useCounterBackground();

  // ---- Selection (synced both ways with the floating counter; inert on web/iOS) ----
  const [selectedId, setSelectedId] = useState<number>(() => loadSelectedDhikrId(isKnownDhikrId) ?? dhikrItems[0]?.id ?? 1);
  useEffect(() => {
    saveSelectedDhikrId(selectedId);
  }, [selectedId]);
  const userPickedRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    void readFloatingSelectedDhikr().then((id) => {
      if (!cancelled && id !== null && !userPickedRef.current) setSelectedId(id);
    });
    const unsubscribe = subscribeFloatingSelectedDhikr(setSelectedId);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);
  function selectDhikr(id: number) {
    userPickedRef.current = true;
    setSelectedId(id);
    pushFloatingSelectedDhikr(id);
  }

  // ---- Counts: the shared counter store, followed live (a floating tap, a Settings reset) ----
  const [counts, setCounts] = useState<Record<number, number>>(() => loadTasbeehCounters());
  useEffect(() => subscribeTasbeehCounters(setCounts), []);
  // The latest counts, for the voice path: a voice result can land before React re-renders,
  // and it must build on the newest value (never on a stale render, never inside an updater).
  const latestCountsRef = useRef(counts);
  useLayoutEffect(() => {
    latestCountsRef.current = counts;
  }, [counts]);

  // Targets are edited in Settings → السبحة; read here once per visit.
  const [targetInputs] = useState<Record<number, string>>(() => loadTasbeehTargets(isKnownDhikrId));
  const [celebratedFor, setCelebratedFor] = useState<Record<number, number>>(() => loadCelebratedTargets(isKnownDhikrId));
  useEffect(() => {
    saveCelebratedTargets(celebratedFor);
  }, [celebratedFor]);

  const selected = dhikrItems.find((d) => d.id === selectedId) ?? dhikrItems[0];
  const count = counts[selectedId] ?? 0;
  const targetNum = parseTarget(targetInputs[selectedId]);
  const justReached = targetNum !== null && count === targetNum;

  // ---- Pacing: per dhikr, computed (tasbeehTiming.ts), mandatory, silent ----
  const reducedMotion = usePrefersReducedMotion();
  const readyDurationMs = useMemo(() => computeTasbeehReadyDurationMs(selected?.dhikr_ar ?? ""), [selected?.dhikr_ar]);
  const pacingUntilRef = useRef(0);
  const countRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    pacingUntilRef.current = 0; // a newly chosen dhikr is ready at once
  }, [selectedId]);
  function startPacing() {
    pacingUntilRef.current = performance.now() + readyDurationMs;
    // The number dims to half and returns over the pacing time — the native counter's only motion.
    if (!reducedMotion) countRef.current?.animate?.([{ opacity: 0.5 }, { opacity: 1 }], { duration: readyDurationMs, easing: "linear" });
  }

  // The one-time celebration per target reach: the quiet «تم الوصول للهدف» line and a haptic.
  function celebrateIfReached(id: number, nextCount: number, target: number | null) {
    if (target !== null && nextCount >= target && celebratedFor[id] !== target) {
      setCelebratedFor((prev) => ({ ...prev, [id]: target }));
      triggerTapHaptic();
    }
  }

  // ---- The Adhkar sheet ----
  const [sheetOpen, setSheetOpen] = useState(false);
  useBackDismiss(sheetOpen, () => setSheetOpen(false));

  function handleTap() {
    if (sheetOpen) {
      setSheetOpen(false); // a touch with the list open only closes it — never counts
      return;
    }
    if (performance.now() < pacingUntilRef.current) return; // during pacing: nothing at all
    // Persists synchronously: by the time this returns the counter store and Statistics have it.
    const updated = commitManualTasbeehRepetition(counts, selectedId);
    latestCountsRef.current = updated;
    setCounts(updated);
    triggerTapHaptic();
    celebrateIfReached(selectedId, updated[selectedId] ?? 0, targetNum);
    startPacing();
  }

  // ---- Voice Tasbeeh: its own increment path, credited to the dhikr actually matched ----
  const [voiceEnabled, setVoiceEnabled] = useState(autoListen);
  function applyVoiceRepetitions(times: number, matchedTargetPhrase: string) {
    if (times <= 0) return;
    const credited = dhikrItems.find((d) => d.dhikr_ar === matchedTargetPhrase);
    if (!credited) return;
    const updated = applyVoiceTasbeehCountIncrement(latestCountsRef.current, credited.id, times);
    latestCountsRef.current = updated;
    setCounts(updated);
    celebrateIfReached(credited.id, updated[credited.id] ?? 0, parseTarget(targetInputs[credited.id]));
    recordTasbeehRepetitions(credited.id, times);
  }
  const { status: voiceStatus } = useVoiceTasbeeh({
    enabled: voiceEnabled,
    targetPhrase: selected?.dhikr_ar ?? "",
    onMatch: applyVoiceRepetitions,
    onIdleTimeout: () => setVoiceEnabled(false),
  });
  const voiceActive = voiceEnabled && (voiceStatus === "requesting" || voiceStatus === "listening");

  // ---- Android without the overlay permission: one quiet line offering it ----
  const [needsOverlay, setNeedsOverlay] = useState(false);
  useEffect(() => {
    if (!isFloatingTasbeehAvailable() || !loadFloatingPreferred()) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => FloatingTasbeeh.isOverlayPermissionGranted())
      .then(({ granted }) => {
        if (!cancelled) setNeedsOverlay(!granted);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  async function allowOverlay() {
    try {
      const { granted } = await FloatingTasbeeh.requestOverlayPermission();
      saveOverlayPermissionDeclined(!granted);
      if (!granted) return;
      setNeedsOverlay(false);
      setVoiceEnabled(false);
      const { shown } = await FloatingTasbeeh.activate();
      if (shown) onClose(); // the floating counter takes over, on the same dhikr and count
    } catch {
      /* stays here: counting in the app goes on */
    }
  }

  if (!selected) return null;

  const { ink, gold } = palette;
  const voiceLine = !voiceEnabled
    ? null
    : ({
        listening: t.voiceListening,
        requesting: t.voiceRequesting,
        denied: t.voiceDenied,
        "no-mic": t.voiceNoMic,
        unsupported: t.voiceUnsupported,
        error: t.voiceError,
      } as Record<string, string>)[voiceStatus] ?? null;

  return (
    <DeviceFrame scrollLocked background={counterBackgroundCss(background, look)}>
      <div className="relative flex h-full min-h-full flex-col" data-tasbeeh-counter="" data-background={background.id} style={{ fontFamily: "var(--font-body)" }}>
        {/* The app's own gold screen border is the counter's thin frame here — a second one
            inside it (as drawn natively, where the screen has no border) would read as a double rule. */}

        {/* The whole surface above the controls is the counter: one tap, one count. */}
        <button
          type="button"
          onClick={handleTap}
          aria-label={t.incrementAria}
          data-tour="tasbeeh-counter"
          className="relative flex min-h-0 flex-1 flex-col items-center px-7 pt-10 text-center outline-none"
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          <span className="text-[13px]" style={{ color: rgba(ink, 0.85) }} aria-hidden="true">
            {s.hint}
          </span>

          <span className="flex w-full flex-1 flex-col items-center justify-center py-4">
            <span dir="rtl" className="block max-w-full" style={{ fontFamily: "var(--font-display)", color: ink, fontSize: dhikrFontPx(selected.dhikr_ar.length), lineHeight: 1.5 }}>
              {selected.dhikr_ar}
            </span>
            {language === "en" && (
              <span className="mt-1 block text-[12px] leading-snug" style={{ color: rgba(ink, 0.7) }}>
                <i>{selected.transliteration_en}</i>
                <br />
                {t.meaning}: {selected.dhikr_en}
              </span>
            )}
            <span
              ref={countRef}
              aria-live="polite"
              className="mt-0.5 block font-bold leading-none"
              style={{ fontFamily: "var(--font-display)", color: gold, fontSize: 88 }}
              data-count=""
            >
              {count}
            </span>
            {targetNum !== null && (
              <>
                <span className="mt-2.5">
                  <Hairline fraction={count / targetNum} gold={gold} />
                </span>
                <span className="mt-2 text-[13px]" style={{ color: rgba(ink, 0.8) }} dir={language === "ar" ? "rtl" : "ltr"} data-target-line="">
                  {`${count} ${s.of} ${targetNum}`}
                </span>
              </>
            )}
            {justReached && (
              <span className="mt-1.5 text-[13px] font-medium" style={{ color: gold }}>
                {t.targetReached}
              </span>
            )}
          </span>
        </button>

        {/* Status lines sit between the counter and the controls, never over the dhikr. */}
        {(voiceLine || needsOverlay) && (
          <div className="relative flex flex-col items-center gap-1 px-8 pb-2 text-center text-[12px] leading-snug" style={{ color: rgba(ink, 0.8) }}>
            {voiceLine && (
              <p className="flex items-center gap-1.5" data-voice-status={voiceStatus}>
                {voiceStatus === "listening" && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${reducedMotion ? "" : "dithar-voice-pulse"}`} style={{ background: gold }} aria-hidden="true" />}
                {voiceLine}
              </p>
            )}
            {needsOverlay && (
              <p data-overlay-offer="">
                {s.allowOverlay}{" "}
                <button type="button" onClick={() => void allowOverlay()} className="min-h-[44px] px-1 font-bold underline underline-offset-4" style={{ color: gold }}>
                  {s.allowOverlayAction}
                </button>
              </p>
            )}
          </div>
        )}

        {/* الأذكار · الصوت · إغلاق, right to left as on the floating counter. */}
        <div dir="rtl" className="relative flex justify-center gap-[34px] pb-9 pt-1">
          <VeilControl label={s.adhkar} ink={ink} ring={rgba(gold, 0.6)} gold={gold} onClick={() => setSheetOpen(true)} dataTour="tasbeeh-dhikr">
            <CounterIcon kind="list" color={ink} />
          </VeilControl>
          <VeilControl
            label={s.voice}
            ariaLabel={voiceEnabled ? s.voiceOnAria : s.voiceOffAria}
            ink={ink}
            ring={rgba(gold, 0.6)}
            gold={gold}
            pressed={voiceEnabled}
            active={voiceActive}
            onClick={() => setVoiceEnabled((v) => !v)}
          >
            <MicIcon color={voiceActive ? gold : ink} off={!voiceEnabled} />
          </VeilControl>
          <VeilControl label={s.close} ariaLabel={s.closeAria} ink={ink} ring={rgba(ink, 0.3)} gold={gold} onClick={onClose}>
            <CounterIcon kind="close" size={20} color={ink} />
          </VeilControl>
        </div>

        {sheetOpen && (
          <AdhkarSheet
            look={look}
            selectedId={selectedId}
            counts={counts}
            title={s.sheetTitle}
            closeLabel={s.sheetClose}
            settingsLabel={s.settings}
            onPick={(id) => {
              selectDhikr(id);
              setSheetOpen(false);
            }}
            onClose={() => setSheetOpen(false)}
            onOpenSettings={onOpenSettings}
          />
        )}
      </div>
    </DeviceFrame>
  );
}

/** The native Adhkar sheet: every dhikr with its own count, the one being counted in gold. */
function AdhkarSheet({
  look,
  selectedId,
  counts,
  title,
  closeLabel,
  settingsLabel,
  onPick,
  onClose,
  onOpenSettings,
}: {
  look: LookId;
  selectedId: number;
  counts: Record<number, number>;
  title: string;
  closeLabel: string;
  settingsLabel: string;
  onPick: (id: number) => void;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const { deep, ink, gold } = counterPalette(look);
  const muted = rgba(ink, 0.68);
  const selectedRef = useRef<HTMLButtonElement>(null);
  // Braces matter: Chromium's scrollIntoView now returns a Promise, which React would take for a cleanup.
  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ block: "center" });
  }, []);
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end" data-adhkar-sheet="">
      {/* The veil above the sheet: a touch there only closes it. */}
      <button type="button" aria-label={closeLabel} className="min-h-[15%] flex-1" onClick={onClose} />
      <div role="dialog" aria-label={title} className="flex max-h-[78%] flex-col rounded-t-[28px] px-1.5 pb-4 pt-2.5" style={{ background: deep, borderTop: `1px solid ${rgba(gold, 0.7)}` }}>
        <span className="mx-auto mb-1 block h-1 w-10 rounded-full" style={{ background: rgba(gold, 0.45) }} aria-hidden="true" />
        <div className="flex items-center justify-between ps-3.5">
          <h2 className="text-[16px] font-bold" style={{ color: ink }}>
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="flex h-11 w-11 items-center justify-center">
            <CounterIcon kind="close" size={18} color={muted} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1.5" dir="rtl">
          {dhikrItems.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <button
                key={item.id}
                ref={isSelected ? selectedRef : undefined}
                type="button"
                onClick={() => onPick(item.id)}
                aria-pressed={isSelected}
                className="mb-1 flex min-h-[56px] w-full items-center rounded-2xl px-3.5 py-1.5 text-start"
                style={isSelected ? { background: rgba(gold, 0.14), border: `1px solid ${rgba(gold, 0.55)}` } : { border: "1px solid transparent" }}
              >
                {isSelected && (
                  <span className="me-2.5 shrink-0">
                    <CounterIcon kind="check" size={16} color={gold} />
                  </span>
                )}
                <span className="flex-1 leading-[1.45]" style={{ fontFamily: "var(--font-display)", color: isSelected ? gold : ink, fontSize: item.dhikr_ar.length > 40 ? 18 : 20 }}>
                  {item.dhikr_ar}
                </span>
                <span className="ms-3 shrink-0 text-[14px]" style={{ color: muted }}>
                  {counts[item.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
        {/* A fade over the list's last line: there is more below. */}
        <span className="pointer-events-none relative -mt-8 block h-8" style={{ background: `linear-gradient(${rgba(deep, 0)}, ${deep})` }} aria-hidden="true" />
        <span className="mx-1.5 mb-2.5 block h-px" style={{ background: rgba(gold, 0.25) }} aria-hidden="true" />
        <button type="button" onClick={onOpenSettings} className="mx-1.5 h-[46px] rounded-[23px] text-[14px]" style={{ color: ink, background: rgba(ink, 0.07), border: `1px solid ${rgba(ink, 0.22)}` }}>
          {settingsLabel}
        </button>
      </div>
    </div>
  );
}
