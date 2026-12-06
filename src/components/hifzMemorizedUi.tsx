// Shared pieces of «محفوظي» (Phase 3): the status bar along a surah or juz', the status key,
// the status and date pickers. Every status is shown as colour AND a written label/pattern.
import { Check } from "lucide-react";
import { fieldStyle } from "../lib/hifzMemorizedFormat";
import type { Lang } from "../lib/hifzMemorizedFormat";
import { HIFZ_STATUSES } from "../lib/hifzMemorized";
import type { ApproxDate, HifzStatus } from "../lib/hifzMemorized";
import { STATUS_COLOR, statusFill } from "../lib/hifzMapModel";
import type { Run } from "../lib/hifzMapModel";
import { segmentsWeight } from "../lib/hifzPlanModel";
import { hifzMemorizedLabels, hifzStatusLabels } from "../data/hifzMemorizedLabels";


/** One bar along the verses: each run's width is its share of verses. Partial stays partial. */
export function RunsBar({ runs, height = 10, label }: { runs: readonly Run[]; height?: number; label?: string }) {
  const total = runs.reduce((n, r) => n + r.to - r.from + 1, 0) || 1;
  return (
    <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="flex w-full overflow-hidden rounded-full" style={{ height, background: STATUS_COLOR.none }} data-hifz-bar="">
      {runs.map((r) => (
        <span key={`${r.surah}:${r.from}`} style={{ width: `${((r.to - r.from + 1) / total) * 100}%`, background: r.status ? statusFill(r.status) : "transparent" }} data-hifz-run={r.status ?? "none"} />
      ))}
    </span>
  );
}

/**
 * One Mushaf page as a small upright leaf (2026-12-05): its verses run from top to bottom in reading
 * order, each band as tall as its verses' share of the page. Only registered verses take a status
 * colour; the rest stay pale, so a partial page looks partial and a gap between two passages shows as
 * a blank stripe. A band is never thinner than 5 px (its pattern stays readable), a gap never thinner
 * than 3 px (it never closes up). The words under the leaf say the status; colour is never alone.
 */
export function PageLeaf({ runs, height = 84 }: { runs: readonly Run[]; height?: number }) {
  // Unregistered stretches next to each other (across a surah's end) are one blank area, not seams.
  const bands: Run[][] = [];
  for (const r of runs) {
    const last = bands[bands.length - 1];
    if (last && !r.status && !last[0].status) last.push(r);
    else bands.push([r]);
  }
  return (
    <span aria-hidden="true" className="flex w-full flex-col overflow-hidden" style={{ height, padding: 4, borderRadius: 6, background: "var(--color-surface)", boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }} data-hifz-leaf="">
      {bands.map((band) => ({ ...band[0], weight: segmentsWeight(band) })).map((r) => (
        <span
          key={`${r.surah}:${r.from}`}
          style={{ flex: `${r.weight} 1 0px`, minHeight: r.status ? 5 : 3, borderRadius: 2, background: r.status ? statusFill(r.status) : "rgba(128, 128, 128, 0.13)" }}
          data-hifz-leaf-run={r.status ?? "none"}
          data-verses={r.status ? `${r.surah}:${r.from}-${r.to}` : undefined}
        />
      ))}
    </span>
  );
}

export function StatusSwatch({ status, size = 12 }: { status: HifzStatus | null; size?: number }) {
  return <span aria-hidden="true" className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: statusFill(status), boxShadow: status ? undefined : "inset 0 0 0 1px rgba(128,128,128,0.45)" }} />;
}

export function StatusKey({ language }: { language: Lang }) {
  const t = hifzMemorizedLabels[language];
  const s = hifzStatusLabels[language];
  return (
    <div className="mt-4" data-hifz-legend="">
      <p className="text-[12.5px] font-semibold" style={{ color: "var(--color-text-muted)" }}>
        {t.legend}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
        {[...HIFZ_STATUSES, null].map((st) => (
          <li key={st ?? "none"} className="flex items-center gap-1.5 text-[13px]" style={{ color: "var(--color-text-primary)" }}>
            <StatusSwatch status={st} />
            {s[st ?? "none"].label}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--color-text-muted)" }} data-hifz-self-note="">
        {t.selfNote}
      </p>
    </div>
  );
}

export function StatusPicker({ value, onChange, language }: { value: HifzStatus | null; onChange: (s: HifzStatus) => void; language: Lang }) {
  const s = hifzStatusLabels[language];
  return (
    <div role="radiogroup" className="flex flex-col gap-2" data-hifz-status-picker="">
      {HIFZ_STATUSES.map((st) => {
        const on = value === st;
        return (
          <button key={st} type="button" role="radio" aria-checked={on} onClick={() => onChange(st)} className="flex min-h-[52px] items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ boxShadow: on ? "inset 0 0 0 2px var(--color-gold)" : "inset 0 0 0 1px var(--color-gold-soft)", background: on ? "color-mix(in srgb, var(--color-surface) 80%, var(--color-gold))" : "transparent" }} data-hifz-status-option={st}>
            <StatusSwatch status={st} size={14} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold" style={{ color: "var(--color-text-primary)" }}>
                {s[st].label}
              </span>
              <span className="block text-[12.5px] leading-snug" style={{ color: "var(--color-text-muted)" }}>
                {s[st].hint}
              </span>
            </span>
            {on && <Check size={17} strokeWidth={2.2} style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

const THIS_YEAR = new Date().getFullYear();

export function DatePicker({ value, onChange, language, name }: { value: ApproxDate; onChange: (d: ApproxDate) => void; language: Lang; name: string }) {
  const t = hifzMemorizedLabels[language];
  const kinds: [ApproxDate["kind"], string][] = [
    ["unknown", t.dateUnknown],
    ["approx", t.dateYear],
    ["exact", t.dateExact],
  ];
  return (
    <div data-hifz-date={name}>
      <div role="radiogroup" className="flex flex-wrap gap-2">
        {kinds.map(([k, label]) => {
          const on = value.kind === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(k === "unknown" ? { kind: "unknown" } : k === "approx" ? { kind: "approx", year: value.kind === "approx" ? value.year : THIS_YEAR } : { kind: "exact", date: value.kind === "exact" ? value.date : new Date().toISOString().slice(0, 10) })}
              className="min-h-[44px] rounded-full px-4 text-[14px] font-semibold"
              style={{ boxShadow: on ? "inset 0 0 0 2px var(--color-gold)" : "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)", background: on ? "color-mix(in srgb, var(--color-surface) 80%, var(--color-gold))" : "transparent" }}
              data-hifz-date-kind={k}
            >
              {label}
            </button>
          );
        })}
      </div>
      {value.kind === "approx" && (
        <label className="mt-3 flex items-center gap-3 text-[14px]" style={{ color: "var(--color-text-primary)" }}>
          {t.yearLabel}
          <NumberField language={language} value={String(value.year)} onChange={(v) => onChange({ kind: "approx", year: Number(v) || THIS_YEAR })} className="h-11 w-28 rounded-xl bg-transparent px-3 text-center" style={fieldStyle} data-hifz-date-year="" />
        </label>
      )}
      {value.kind === "exact" && <input type="date" max={new Date().toISOString().slice(0, 10)} value={value.date} onChange={(e) => e.target.value && onChange({ kind: "exact", date: e.target.value })} className="mt-3 h-11 rounded-xl bg-transparent px-3" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)" }} data-hifz-date-exact="" />}
    </div>
  );
}


const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** A number field that shows Arabic-Indic digits in Arabic; its value is always ASCII digits. */
export function NumberField({ value, onChange, language, label, ...rest }: { value: string; onChange: (v: string) => void; language: Lang; label?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const shown = language === "ar" ? value.replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]) : value;
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      dir="ltr"
      aria-label={label}
      value={shown}
      onChange={(e) => onChange(e.target.value.replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c))).replace(/[^0-9]/g, "").slice(0, 4))}
    />
  );
}
