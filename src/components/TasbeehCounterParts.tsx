// The floating counter's parts, drawn for the web (2026-12-04): the in-app counter
// (TasbeehScreen) and the Settings preview (TasbeehSettingsView) share them so both
// read as the native one (android/.../floatingtasbeeh/FullScreenCounterView.kt +
// CounterStyle.kt): the same icons, discs, hairline and proportions.
import type { CSSProperties, ReactNode } from "react";
import { COUNTER_COLORS, counterBackgroundCss, type CounterBackground } from "../lib/floatingBackgrounds";
import type { LookId } from "../theme/looks";
import { rgba } from "../lib/counterStyle";

/** CounterIconView's drawings, on the same 24-unit grid. */
export function CounterIcon({ kind, size = 22, color }: { kind: "list" | "close" | "check"; size?: number; color: string }) {
  const common = { fill: "none", stroke: color, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      {kind === "list" && (
        <g {...common} strokeWidth={1.8}>
          {/* Right to left: the bullets on the right, as the list reads. */}
          <path d="M4 6H16M4 12H16M4 18H16" />
          {[6, 12, 18].map((y) => (
            <circle key={y} cx={20} cy={y} r={1.1} fill={color} stroke="none" />
          ))}
        </g>
      )}
      {kind === "close" && <path {...common} strokeWidth={1.8} d="M6 6L18 18M18 6L6 18" />}
      {kind === "check" && <path {...common} strokeWidth={2.2} d="M5 12.5L9.5 17L19 7.5" />}
    </svg>
  );
}

export function MicIcon({ size = 22, color, off = false }: { size?: number; color: string; off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      {off && <path d="M4 4L20 20" />}
    </svg>
  );
}

/** ControlButton: a 54 px disc with its icon and a label beneath. */
export function VeilControl({
  label,
  ariaLabel,
  ink,
  ring,
  onClick,
  pressed,
  active = false,
  gold,
  children,
  dataTour,
}: {
  label: string;
  ariaLabel?: string;
  ink: string;
  ring: string;
  onClick: () => void;
  pressed?: boolean;
  active?: boolean;
  gold: string;
  children: ReactNode;
  dataTour?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      aria-pressed={pressed}
      data-tour={dataTour}
      className="flex min-w-[64px] flex-col items-center"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <span
        className="relative flex h-[54px] w-[54px] items-center justify-center rounded-full"
        style={{ background: active ? rgba(gold, 0.18) : rgba(ink, 0.08), border: `1px solid ${active ? gold : ring}` }}
      >
        {children}
      </span>
      <span className="mt-[7px] text-[12px] leading-none" style={{ color: rgba(ink, 0.85) }}>
        {label}
      </span>
    </button>
  );
}

/** HairlineProgressView: 140 × 2, gold on a 30% gold track, filling from the start of the reading direction. */
export function Hairline({ fraction, gold, width = 140 }: { fraction: number; gold: string; width?: number | string }) {
  return (
    <span className="relative block h-[2px] overflow-hidden rounded-full" style={{ width, background: rgba(gold, 0.3) }} aria-hidden="true">
      <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.min(1, Math.max(0, fraction)) * 100}%`, background: gold }} />
    </span>
  );
}

/** The thin gold frame, 7 px in from the screen's own rounded edge (FullScreenCounterView.dispatchDraw). */
export function VeilFrame({ gold, inset = 7, radius = "calc(var(--screen-radius) - 7px)" }: { gold: string; inset?: number; radius?: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{ inset, borderRadius: radius, border: `1.5px solid ${rgba(gold, 0.6)}` } as CSSProperties}
    />
  );
}

/**
 * The floating counter in miniature, display only (Settings → السبحة's header): the chosen
 * background, the dhikr, its count and its target line, in the look's own colours — so a
 * background is judged on the real thing, not a swatch.
 */
export function MiniVeil({
  look,
  background,
  dhikr,
  count,
  target,
  ofLabel,
  ariaLabel,
}: {
  look: LookId;
  background: CounterBackground;
  dhikr: string;
  count: number;
  target: number | null;
  ofLabel: string;
  ariaLabel: string;
}) {
  const c = COUNTER_COLORS[look];
  return (
    <div
      role="img"
      aria-label={ariaLabel}
      data-mini-veil={background.id}
      className="relative flex h-[168px] flex-col items-center justify-center overflow-hidden rounded-[22px] px-6"
      style={{ background: counterBackgroundCss(background, look) }}
    >
      <VeilFrame gold={c.gold} inset={5} radius="17px" />
      <p dir="rtl" className="line-clamp-2 pt-1 text-center leading-[1.75]" style={{ fontFamily: "var(--font-display)", color: c.ink, fontSize: dhikr.length > 34 ? 17 : 21 }}>
        {dhikr}
      </p>
      <p className="mt-0.5 font-bold leading-none" style={{ fontFamily: "var(--font-display)", color: c.gold, fontSize: 44 }}>
        {count}
      </p>
      {target !== null && (
        <>
          <span className="mt-2">
            <Hairline fraction={count / target} gold={c.gold} width={84} />
          </span>
          <p className="mt-1.5 text-[11px] leading-none" dir={ofLabel === "of" ? "ltr" : "rtl"} style={{ color: rgba(c.ink, 0.8), fontFamily: "var(--font-body)" }} data-preview-target="">
            {`${count} ${ofLabel} ${target}`}
          </p>
        </>
      )}
    </div>
  );
}
