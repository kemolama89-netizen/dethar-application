// Editing one registered passage (Phase 3): its verses (within its surah, never onto another
// passage), status, dates and note — or removing it. A status change is added to its history.
import { useState } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { hifzMemorizedLabels, hifzStatusLabels } from "../data/hifzMemorizedLabels";
import { ayahCount, rangePlace, removeMemorized, updateMemorized } from "../lib/hifzMemorized";
import type { HifzMemorizedState, MemorizedRange } from "../lib/hifzMemorized";
import { DatePicker, NumberField, StatusPicker } from "./hifzMemorizedUi";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";

export function HifzRangeEdit({ state, range, onDone }: { state: HifzMemorizedState; range: MemorizedRange; onDone: (s: HifzMemorizedState) => void }) {
  const { language } = useLanguage();
  const t = hifzMemorizedLabels[language];
  const sl = hifzStatusLabels[language];
  const [from, setFrom] = useState(String(range.from));
  const [to, setTo] = useState(String(range.to));
  const [status, setStatus] = useState(range.status);
  const [memorizedAt, setMemorizedAt] = useState(range.memorizedAt);
  const [lastReviewedAt, setLastReviewedAt] = useState(range.lastReviewedAt);
  const [note, setNote] = useState(range.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const n = ayahCount(range.surah);
  const place = rangePlace(range.surah, range.from, range.to);

  const save = () => {
    const f = Number(from);
    const e = to.trim() ? Number(to) : f;
    const r = updateMemorized(state, range.id, { from: f, to: e, status, memorizedAt, lastReviewedAt, note });
    if (r.ok) onDone(r.state);
    else setError(r.reason === "overlap" ? t.overlapError : t.invalidAyahs(num(n, language)));
  };
  const sub = (text: string) => (
    <h3 className="mt-6 mb-2 text-[16px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
      {text}
    </h3>
  );

  return (
    <section data-hifz-edit={range.id}>
      <h2 className="text-[21px] font-bold leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {t.surah(surahName(range.surah, language))}
      </h2>
      <p className="text-[13px]" style={{ color: "var(--color-text-muted)" }}>
        {t.pages(num(place.pageFrom, language), num(place.pageTo, language))} · {t.juz(num(place.juzFrom, language))}
        {range.addedAs.kind === "juz" && ` · ${t.addedAsJuz(num(range.addedAs.juz, language))}`}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {([
          [from, setFrom, t.fromAyah, "from"],
          [to, setTo, t.toAyah, "to"],
        ] as const).map(([v, setV, label, k]) => (
          <label key={k} className="flex flex-col gap-1 text-[13.5px]" style={{ color: "var(--color-text-muted)" }}>
            {label}
            <NumberField language={language} value={v} onChange={(x) => { setV(x); setError(null); }} className="h-12 rounded-2xl bg-transparent px-3 text-center text-[17px]" style={fieldStyle} data-hifz-edit-ayah={k} />
          </label>
        ))}
      </div>
      <p className="mt-1 text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
        {t.ofTotal(num(n, language))}
      </p>
      {error && (
        <p className="mt-2 text-[13px]" style={{ color: "#b6584b" }} role="alert" data-hifz-edit-error="">
          {error}
        </p>
      )}

      {sub(t.statusLabel)}
      <StatusPicker value={status} onChange={setStatus} language={language} />
      {sub(t.memorizedAtLabel)}
      <DatePicker value={memorizedAt} onChange={setMemorizedAt} language={language} name="memorized" />
      {sub(t.lastReviewLabel)}
      <DatePicker value={lastReviewedAt} onChange={setLastReviewedAt} language={language} name="review" />
      {sub(t.noteLabel)}
      <textarea value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} className="w-full rounded-2xl bg-transparent px-4 py-3 text-[15px]" style={fieldStyle} data-hifz-edit-note="" />

      {range.statusHistory.length > 1 && (
        <details className="mt-4 text-[13px]" style={{ color: "var(--color-text-muted)" }} data-hifz-status-history="">
          <summary className="min-h-[40px] cursor-pointer py-2 font-semibold">{t.statusHistory}</summary>
          <ul className="flex flex-col gap-1">
            {range.statusHistory.map((h) => (
              <li key={h.at + h.status}>{t.history(sl[h.status].label, new Date(h.at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-GB"))}</li>
            ))}
          </ul>
        </details>
      )}

      <button type="button" onClick={save} className="mt-6 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-edit-save="">
        {t.save}
      </button>
      <button type="button" onClick={() => onDone(state)} className="mt-2 min-h-[44px] w-full text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-edit-cancel="">
        {t.cancel}
      </button>

      <div className="mt-6 border-t pt-4" style={{ borderColor: "var(--color-gold-soft)" }}>
        {!confirmRemove ? (
          <button type="button" onClick={() => setConfirmRemove(true)} className="min-h-[44px] text-[14px] font-semibold" style={{ color: "#b6584b" }} data-hifz-edit-remove="">
            {t.remove}
          </button>
        ) : (
          <div data-hifz-remove-confirm="">
            <p className="text-[14px]" style={{ color: "var(--color-text-primary)" }}>
              {t.removeAsk}
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => onDone(removeMemorized(state, range.id))} className="min-h-[44px] flex-1 rounded-full text-[14px] font-bold" style={{ background: "#b6584b", color: "#fff" }} data-hifz-remove-yes="">
                {t.removeYes}
              </button>
              <button type="button" onClick={() => setConfirmRemove(false)} className="min-h-[44px] flex-1 rounded-full text-[14px] font-semibold" style={fieldStyle}>
                {t.cancel}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
