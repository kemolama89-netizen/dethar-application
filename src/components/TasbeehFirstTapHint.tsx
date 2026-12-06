// The first tap on «السبحة» on a phone that can show the floating counter (2026-12-04):
// the tab keeps its one-word name, so the app says once what it now does before anything
// appears over the screen — and before Android's permission screen, if that is needed.
// «متابعة» shows the floating counter; «داخل التطبيق» opens the in-app counter instead.
// Either way it is never shown again (tasbeehLaunch.markFloatingHintSeen).
import { useEffect, useRef } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { useBackDismiss } from "../lib/backOverlays";
import { TasbihBeadsIcon } from "../icons/CustomIcons";

export function TasbeehFirstTapHint({ needsPermission, onContinue, onInApp, onDismiss }: { needsPermission: boolean; onContinue: () => void; onInApp: () => void; onDismiss: () => void }) {
  const { language } = useLanguage();
  const s = tasbeehSurfaceLabels[language];
  useBackDismiss(true, onDismiss);
  const primaryRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3" style={{ background: "rgba(11, 21, 38, 0.45)" }} role="presentation" onClick={onDismiss} data-tasbeeh-first-tap="">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tasbeeh-first-tap-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm border p-5 pb-4"
        style={{ background: "var(--color-surface)", borderColor: "var(--color-gold-soft)", borderRadius: "var(--card-radius)", boxShadow: "0 20px 50px -20px rgba(var(--color-shadow-rgb), 0.5)" }}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} aria-hidden="true">
          <TasbihBeadsIcon size={22} />
        </span>
        <h2 id="tasbeeh-first-tap-title" className="mt-3 text-[16px] font-bold" style={{ color: "var(--color-text-primary)" }}>
          {s.firstTapTitle}
        </h2>
        <p className="mt-1.5 text-[13px] leading-[1.75]" style={{ color: "var(--color-text-muted)" }}>
          {s.firstTapBody}
        </p>
        {needsPermission && (
          <p className="mt-1.5 text-[12px] leading-[1.6]" style={{ color: "var(--color-text-muted)" }}>
            {s.firstTapPermission}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          <button ref={primaryRef} type="button" onClick={onContinue} className="min-h-[44px] w-full rounded-full text-[13.5px] font-bold" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }}>
            {s.firstTapContinue}
          </button>
          <button type="button" onClick={onInApp} className="min-h-[44px] w-full rounded-full text-[13.5px] font-semibold" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", color: "var(--color-text-primary)" }}>
            {s.firstTapInApp}
          </button>
        </div>
      </div>
    </div>
  );
}
