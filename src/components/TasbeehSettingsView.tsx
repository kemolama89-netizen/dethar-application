// Settings → السبحة (2026-12-04). The one place for everything about the Tasbeeh
// now that the floating counter is the Tasbeeh itself:
//
//  - a display-only miniature of the counter, showing the chosen background on the
//    real thing (the dhikr being counted, its count and its target line);
//  - the background: the look's own (default), three deep built-ins, or a gallery photo
//    (Android's photo picker), with restore-default;
//  - «فوق التطبيقات» (the floating counter, and its overlay permission), «التسبيح الصوتي»
//    and, beneath it, «أصوات التعرف على الذكر»;
//  - the ledger of adhkar: each dhikr's count against its target on the same gold
//    hairline as the counter; one row opens at a time to show its virtue and source —
//    from tasbeeh.ts, untouched — its target, and Reset; then Reset All.
//
// Replaces the old «السبحة العائمة» page (its enable/permission flow lives on in
// «فوق التطبيقات») and the controls that sat on the old in-app Tasbeeh screen.
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ImagePlus, RotateCcw } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { useLook } from "../theme/LookContext";
import { settingsLabels } from "../data/settings";
import { navLabels } from "../data/content";
import { dhikrItems, sourceAr, tasbeehLabels } from "../data/tasbeeh";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { featureGuideLabels } from "../data/featureGuideLabels";
import { FirstVisitHint } from "./FirstVisitHint";
import { useBackDismiss } from "../lib/backOverlays";
import { loadTasbeehCounters, saveTasbeehCounters, subscribeTasbeehCounters } from "../lib/tasbeehCounters";
import { loadSelectedDhikrId, loadTasbeehTargets, saveTasbeehTargets, loadCelebratedTargets, saveCelebratedTargets } from "../lib/tasbeehSelection";
import { loadRecognitionSoundsEnabled, saveRecognitionSoundsEnabled } from "../lib/voiceTasbeehSounds";
import { FloatingTasbeeh, isFloatingTasbeehAvailable } from "../lib/floatingTasbeehBridge";
import { pushFloatingDhikrList, readFloatingSelectedDhikr } from "../lib/floatingTasbeehSync";
import {
  BUILT_IN_BACKGROUNDS,
  canPickBackgroundPhoto,
  counterBackgroundCss,
  pickCounterBackgroundPhoto,
  setCounterBackground,
  useCounterBackground,
  type FloatingBackgroundId,
} from "../lib/floatingBackgrounds";
import { loadFloatingPreferred, loadVoicePreferred, saveFloatingPreferred, saveOverlayPermissionDeclined, saveVoicePreferred } from "../lib/tasbeehLaunch";
import { Hairline, MiniVeil } from "./TasbeehCounterParts";
import { counterPalette } from "../lib/counterStyle";

const isKnownDhikrId = (id: number) => dhikrItems.some((d) => d.id === id);
const parseTarget = (input: string | undefined) => (input && /^[1-9]\d*$/.test(input) ? Number(input) : null);

const muted = { color: "var(--color-text-muted)" };
const primary = { color: "var(--color-text-primary)" };

/** The Settings on/off pill (as on every other Settings page), as a switch. */
function SwitchPill({ id, on, onToggle, label, onText, offText, busy = false }: { id: string; on: boolean; onToggle: () => void; label: string; onText: string; offText: string; busy?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      data-switch={id}
      onClick={onToggle}
      disabled={busy}
      className="relative shrink-0 rounded-full border px-4 py-1.5 text-[12.5px] font-medium after:absolute after:inset-x-0 after:-inset-y-2"
      style={{
        borderColor: on ? "var(--color-gold)" : "var(--color-gold-soft)",
        background: on ? "var(--color-primary)" : "var(--color-surface)",
        color: on ? "var(--color-gold-on-primary)" : "var(--color-text-primary)",
        opacity: busy ? 0.6 : 1,
      }}
    >
      {on ? offText : onText}
    </button>
  );
}

export function TasbeehSettingsView({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const { look } = useLook();
  const t = tasbeehLabels[language];
  const s = tasbeehSurfaceLabels[language];
  const st = settingsLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const background = useCounterBackground();

  // ---- Shared Tasbeeh state: the same stores the counters use ----
  const [counts, setCounts] = useState<Record<number, number>>(() => loadTasbeehCounters());
  useEffect(() => subscribeTasbeehCounters(setCounts), []);
  const [targets, setTargets] = useState<Record<number, string>>(() => loadTasbeehTargets(isKnownDhikrId));
  const [selectedId, setSelectedId] = useState<number>(() => loadSelectedDhikrId(isKnownDhikrId) ?? dhikrItems[0]?.id ?? 1);
  useEffect(() => {
    let cancelled = false;
    void readFloatingSelectedDhikr().then((id) => {
      if (!cancelled && id !== null && isKnownDhikrId(id)) setSelectedId(id);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const selected = dhikrItems.find((d) => d.id === selectedId) ?? dhikrItems[0];

  function clearCelebrated(id: number | "all") {
    const celebrated = loadCelebratedTargets(isKnownDhikrId);
    if (id === "all") saveCelebratedTargets({});
    else if (id in celebrated) {
      delete celebrated[id];
      saveCelebratedTargets(celebrated);
    }
  }

  function changeTarget(id: number, value: string) {
    // Digits only, so an invalid value can never break the counter or its target line.
    if (value !== "" && !/^\d*$/.test(value)) return;
    const next = { ...targets, [id]: value };
    setTargets(next);
    saveTasbeehTargets(next);
    pushFloatingDhikrList().catch(() => {}); // the floating counter's «33 من 100» follows at once
    clearCelebrated(id); // a changed target gets its own fresh celebration
  }

  // Reset ≠ delete Statistics: only the counter store (and the floating counter's mirror) are touched.
  function resetOne(id: number) {
    const next = { ...loadTasbeehCounters(), [id]: 0 };
    saveTasbeehCounters(next);
    setCounts(next);
    if (isFloatingTasbeehAvailable()) void FloatingTasbeeh.syncLiveCount({ dhikrId: id, count: 0 }).catch(() => {});
    clearCelebrated(id);
  }
  function resetAll() {
    saveTasbeehCounters({});
    setCounts({});
    if (isFloatingTasbeehAvailable()) void FloatingTasbeeh.resetAllLiveCounts().catch(() => {});
    clearCelebrated("all");
  }
  const [confirming, setConfirming] = useState<{ kind: "one"; id: number } | { kind: "all" } | null>(null);
  useBackDismiss(confirming !== null, () => setConfirming(null));

  // ---- Background ----
  const [photoError, setPhotoError] = useState(false);
  const [busyBackground, setBusyBackground] = useState(false);
  async function chooseBackground(id: Exclude<FloatingBackgroundId, "photo">) {
    setPhotoError(false);
    setBusyBackground(true);
    try {
      await setCounterBackground(id);
    } catch {
      /* unchanged */
    } finally {
      setBusyBackground(false);
    }
  }
  async function choosePhoto() {
    setPhotoError(false);
    setBusyBackground(true);
    try {
      await pickCounterBackgroundPhoto();
    } catch {
      setPhotoError(true);
    } finally {
      setBusyBackground(false);
    }
  }

  // ---- Over other apps (the floating counter) ----
  const floatingAvailable = isFloatingTasbeehAvailable();
  const [floatingOn, setFloatingOn] = useState(() => floatingAvailable && loadFloatingPreferred());
  const [permissionGranted, setPermissionGranted] = useState(true);
  const [floatingBusy, setFloatingBusy] = useState(false);
  useEffect(() => {
    if (!floatingAvailable) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => FloatingTasbeeh.isOverlayPermissionGranted())
      .then(({ granted }) => {
        if (!cancelled) setPermissionGranted(granted);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [floatingAvailable]);
  async function toggleFloating() {
    setFloatingBusy(true);
    try {
      if (floatingOn) {
        saveFloatingPreferred(false);
        setFloatingOn(false);
        await FloatingTasbeeh.setEnabled({ enabled: false }); // a showing counter goes away
        return;
      }
      let granted = permissionGranted;
      if (!granted) granted = (await FloatingTasbeeh.requestOverlayPermission()).granted;
      setPermissionGranted(granted);
      saveOverlayPermissionDeclined(!granted);
      if (!granted) return;
      saveFloatingPreferred(true);
      setFloatingOn(true);
    } catch {
      /* unchanged */
    } finally {
      setFloatingBusy(false);
    }
  }

  // ---- Voice ----
  const [voiceOn, setVoiceOn] = useState(loadVoicePreferred);
  const [soundsOn, setSoundsOn] = useState(loadRecognitionSoundsEnabled);

  // ---- The ledger: one row open at a time ----
  const [openId, setOpenId] = useState<number | null>(null);
  const openRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (openId !== null) openRowRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [openId]);

  const palette = counterPalette(look);
  const swatches: { id: FloatingBackgroundId; label: string }[] = [
    { id: "default", label: s.backgroundDefault },
    ...BUILT_IN_BACKGROUNDS.map((b) => ({ id: b.id, label: { fajr: s.backgroundFajr, maghrib: s.backgroundMaghrib, layl: s.backgroundLayl }[b.id] })),
  ];
  const selectedTarget = parseTarget(targets[selectedId]);

  return (
    <div className="flex flex-1 flex-col pb-4" data-tasbeeh-settings="">
      <div className="dithar-sticky-header mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={st.back}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
        >
          <BackIcon size={18} strokeWidth={1.8} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={primary}>
          {navLabels[language].tasbih}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      <FirstVisitHint id="settings-floating" text={featureGuideLabels[language].hints.floating} />

      {/* The counter in miniature: what the chosen background really looks like. */}
      <div className="mt-3">
        <MiniVeil look={look} background={background} dhikr={selected.dhikr_ar} count={counts[selectedId] ?? 0} target={selectedTarget} ofLabel={s.of} ariaLabel={s.previewAria} />
      </div>

      {/* Background */}
      <section className="mt-4" aria-labelledby="tasbeeh-bg-heading">
        <div className="flex items-center justify-between">
          <h2 id="tasbeeh-bg-heading" className="text-[13px] font-bold" style={primary}>
            {s.background}
          </h2>
          {background.id !== "default" && (
            <button type="button" onClick={() => void chooseBackground("default")} className="-my-2 flex min-h-[44px] items-center gap-1 text-[12px]" style={{ color: "var(--color-gold)" }} data-background-restore="">
              <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" />
              {s.backgroundRestore}
            </button>
          )}
        </div>
        <div className="mt-2 flex gap-2.5" role="radiogroup" aria-labelledby="tasbeeh-bg-heading">
          {swatches.map((sw) => {
            const active = background.id === sw.id;
            return (
              <button
                key={sw.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={busyBackground}
                onClick={() => void chooseBackground(sw.id as Exclude<FloatingBackgroundId, "photo">)}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
                data-background-swatch={sw.id}
              >
                <Swatch css={counterBackgroundCss({ id: sw.id }, look)} gold={palette.gold} active={active} />
                <span className="text-[11px]" style={active ? { color: "var(--color-text-primary)", fontWeight: 700 } : muted}>
                  {sw.label}
                </span>
              </button>
            );
          })}
          {canPickBackgroundPhoto() && (
            <button
              type="button"
              role="radio"
              aria-checked={background.id === "photo"}
              aria-label={s.backgroundPhotoAria}
              disabled={busyBackground}
              onClick={() => void choosePhoto()}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
              data-background-swatch="photo"
            >
              {background.id === "photo" ? (
                <Swatch css={counterBackgroundCss(background, look)} gold={palette.gold} active />
              ) : (
                <span className="flex h-[64px] w-full items-center justify-center rounded-[12px] border border-dashed" style={{ borderColor: "var(--color-gold)", color: "var(--color-gold)" }}>
                  <ImagePlus size={20} strokeWidth={1.6} aria-hidden="true" />
                </span>
              )}
              <span className="text-[11px]" style={background.id === "photo" ? { color: "var(--color-text-primary)", fontWeight: 700 } : muted}>
                {s.backgroundPhoto}
              </span>
            </button>
          )}
        </div>
        {photoError && (
          <p className="mt-2 text-[11.5px]" style={{ color: "#8a3b3b" }} role="status">
            {s.backgroundPhotoError}
          </p>
        )}
      </section>

      {/* Switches, stacked: over other apps; Voice Tasbeeh, with its sounds beneath it. */}
      <section className="mt-4 rounded-2xl border px-4" style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}>
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold" style={primary}>
              {s.floating}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-[1.6]" style={muted}>
              {!floatingAvailable ? s.floatingUnavailable : floatingOn ? s.floatingOn : !permissionGranted ? s.floatingPermission : s.floatingOff}
            </p>
          </div>
          {floatingAvailable && <SwitchPill id="floating" on={floatingOn} onToggle={() => void toggleFloating()} label={s.floating} onText={st.floatingTasbeehEnableLabel} offText={st.floatingTasbeehDisableLabel} busy={floatingBusy} />}
        </div>
        <div className="h-px" style={{ background: "var(--color-gold-soft)" }} aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold" style={primary}>
              {s.voiceRow}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-[1.6]" style={muted}>
              {voiceOn ? s.voiceRowOn : s.voiceRowOff}
            </p>
          </div>
          <SwitchPill
            id="voice"
            on={voiceOn}
            onToggle={() => {
              saveVoicePreferred(!voiceOn);
              setVoiceOn(!voiceOn);
            }}
            label={s.voiceRow}
            onText={st.floatingTasbeehEnableLabel}
            offText={st.floatingTasbeehDisableLabel}
          />
        </div>
        {/* Depends on Voice Tasbeeh: its tones only — listening and counting are unaffected. */}
        <div className="flex items-center justify-between gap-3 border-s-2 pb-3 ps-3" style={{ borderColor: "var(--color-gold-soft)" }}>
          <p className="min-w-0 text-[12.5px]" style={primary}>
            {t.recognitionSounds}
          </p>
          <SwitchPill
            id="recognition-sounds"
            on={soundsOn}
            onToggle={() => {
              saveRecognitionSoundsEnabled(!soundsOn);
              setSoundsOn(!soundsOn);
            }}
            label={t.recognitionSounds}
            onText={st.floatingTasbeehEnableLabel}
            offText={st.floatingTasbeehDisableLabel}
          />
        </div>
        {/* Only when it matters: listening is preferred and the tones are off (as on the old screen). */}
        {!soundsOn && voiceOn && (
          <p className="-mt-1 pb-3 ps-3 text-[10.5px] leading-snug" style={muted} data-recognition-sounds-hint="">
            {t.recognitionSoundsOffHint}
          </p>
        )}
      </section>

      {/* The ledger of adhkar */}
      <section className="mt-5" aria-labelledby="tasbeeh-ledger-heading">
        <h2 id="tasbeeh-ledger-heading" className="text-[13px] font-bold" style={primary}>
          {s.adhkarHeading}
        </h2>
        <div className="mt-1">
          {dhikrItems.map((item) => {
            const count = counts[item.id] ?? 0;
            const target = parseTarget(targets[item.id]);
            const open = openId === item.id;
            const hasVirtue = item.virtue_ar !== "" && item.virtue_en !== "";
            return (
              <div key={item.id} ref={open ? openRowRef : undefined} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }} data-ledger-row={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : item.id)}
                  aria-expanded={open}
                  aria-label={s.expandAria(item.dhikr_ar)}
                  className="flex min-h-[52px] w-full flex-col justify-center py-2.5 text-start"
                >
                  <span className="flex w-full items-baseline gap-3">
                    <span dir="rtl" className={`min-w-0 flex-1 text-[17px] leading-[1.6] ${open ? "" : "line-clamp-2"}`} style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                      {item.id === selectedId && <span className="me-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: "var(--color-gold)" }} aria-hidden="true" />}
                      {item.dhikr_ar}
                    </span>
                    <span className="shrink-0 text-[12.5px] tabular-nums" style={target !== null ? primary : muted} dir={dir} data-ledger-count="">
                      {target !== null ? `${count} ${s.of} ${target}` : count}
                    </span>
                    <ChevronDown size={14} strokeWidth={1.8} className="shrink-0 self-center transition-transform" style={{ color: "var(--color-text-muted)", transform: open ? "rotate(180deg)" : undefined }} aria-hidden="true" />
                  </span>
                  {target !== null && (
                    <span className="mt-1.5 block w-full">
                      <Hairline fraction={count / target} gold={palette.gold} width="100%" />
                    </span>
                  )}
                </button>

                {open && (
                  <div className="pb-3.5" data-ledger-detail="">
                    {language === "en" && (
                      <p className="text-[12px] leading-[1.6]" style={muted}>
                        <i>{item.transliteration_en}</i> — {t.meaning}: {item.dhikr_en}
                      </p>
                    )}
                    {hasVirtue && (
                      <div className="mt-1">
                        <p className="text-[11px] font-bold" style={{ color: "var(--color-gold)" }}>
                          {t.virtueLabel}
                        </p>
                        <p className="mt-0.5 text-[13.5px] leading-[1.85]" style={primary}>
                          {language === "ar" ? item.virtue_ar : item.virtue_en}
                        </p>
                        <p className="mt-1 text-[11px] leading-[1.6]" style={muted}>
                          {t.sourceLabel}: {language === "ar" ? sourceAr[item.id] : item.source}
                        </p>
                      </div>
                    )}
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-[12.5px]" style={muted}>
                        {t.target}
                        <input
                          type="text"
                          inputMode="numeric"
                          value={targets[item.id] ?? ""}
                          onChange={(e) => changeTarget(item.id, e.target.value)}
                          placeholder={t.targetPlaceholder}
                          aria-label={t.target}
                          className="h-9 w-20 rounded-full border px-2 text-center text-[13px]"
                          style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setConfirming({ kind: "one", id: item.id })}
                        aria-label={t.resetAria}
                        className="min-h-[36px] rounded-full px-4 text-[12.5px] font-medium"
                        style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", color: "var(--color-text-primary)" }}
                      >
                        {s.resetOne}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setConfirming({ kind: "all" })}
            aria-label={t.resetAllAria}
            className="min-h-[44px] rounded-full px-5 text-[13px] font-medium"
            style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", color: "var(--color-text-primary)" }}
          >
            {s.resetAllButton}
          </button>
        </div>
      </section>

      {confirming && (
        <div className="fixed inset-0 z-40 flex items-center justify-center px-6 py-4" style={{ background: "rgba(11, 21, 38, 0.45)" }} role="presentation" onClick={() => setConfirming(null)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={confirming.kind === "all" ? s.resetAllTitle : s.resetConfirmTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm border p-5"
            style={{ background: "var(--color-surface)", borderColor: "var(--color-gold-soft)", borderRadius: "var(--card-radius)", boxShadow: "0 20px 50px -20px rgba(var(--color-shadow-rgb), 0.5)" }}
          >
            <h3 className="text-[16px] font-bold" style={primary}>
              {confirming.kind === "all" ? s.resetAllTitle : s.resetConfirmTitle}
            </h3>
            {confirming.kind === "one" && (
              <p dir="rtl" className="mt-1 text-[15px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                {dhikrItems.find((d) => d.id === confirming.id)?.dhikr_ar}
              </p>
            )}
            <p className="mt-2 text-[13px] leading-[1.6]" style={muted}>
              {confirming.kind === "all" ? t.resetAllConfirmBody : s.resetConfirmBody}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirming.kind === "all") resetAll();
                  else resetOne(confirming.id);
                  setConfirming(null);
                }}
                className="w-full rounded-full py-2.5 text-[13.5px] font-bold"
                style={{ background: "#8a3b3b", color: "#fbf2ee" }}
                data-confirm-reset={confirming.kind}
              >
                {confirming.kind === "all" ? s.resetAllConfirm : s.resetConfirm}
              </button>
              <button type="button" onClick={() => setConfirming(null)} className="w-full rounded-full py-2.5 text-[13.5px] font-semibold" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", ...primary }}>
                {confirming.kind === "all" ? t.resetAllConfirmCancel : s.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** A background swatch: a tiny counter veil — the background with its thin gold frame. */
function Swatch({ css, gold, active }: { css: string; gold: string; active: boolean }) {
  return (
    <span
      className="relative block h-[64px] w-full rounded-[12px]"
      style={{ background: css, boxShadow: active ? `0 0 0 2px var(--color-surface), 0 0 0 3.5px var(--color-gold)` : "0 0 0 1px rgba(198, 161, 91, 0.45)" }}
      aria-hidden="true"
    >
      <span className="absolute inset-[3px] rounded-[9px]" style={{ border: `1px solid ${gold}99` }} />
    </span>
  );
}
