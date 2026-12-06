// «أضف ما تحفظه» (Phase 3): one passage at a time, in small steps —
// how to register it → which verses → how it feels now and when → check → save.
// The step in progress is kept as a draft (localStorage), so leaving and coming back resumes it.
// What is already registered is never added twice: the check step says how much was already there.
import { useMemo, useState } from "react";
import { PencilLine } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { hifzMemorizedLabels } from "../data/hifzMemorizedLabels";
import { SURAH_META } from "../lib/quranMeta";
import { addMemorized, ayahCount } from "../lib/hifzMemorized";
import type { HifzMemorizedState } from "../lib/hifzMemorized";
import { draftGroups, previewGroups } from "../lib/hifzAddDraft";
import type { AddDraft, Unit } from "../lib/hifzAddDraft";
import { DatePicker, NumberField, StatusPicker } from "./hifzMemorizedUi";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";

export function HifzMemorizedAdd({ state, draft, onDraft, onSaved, onCancel }: { state: HifzMemorizedState; draft: AddDraft; onDraft: (d: AddDraft) => void; onSaved: (s: HifzMemorizedState, added: number, already: number) => void; onCancel: () => void }) {
  const { language } = useLanguage();
  const t = hifzMemorizedLabels[language];
  const set = (over: Partial<AddDraft>) => onDraft({ ...draft, ...over });
  const groups = draftGroups(draft);
  const preview = useMemo(() => (groups ? previewGroups(state, groups) : null), [state, groups]);
  const [query, setQuery] = useState("");

  const heading = (text: string) => (
    <h2 className="text-[21px] font-bold leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
      {text}
    </h2>
  );
  const next = (step: AddDraft["step"], enabled = true) => (
    <button type="button" disabled={!enabled} onClick={() => set({ step })} className="mt-6 min-h-[48px] w-full rounded-full text-[15px] font-bold disabled:opacity-35" style={primaryButton} data-hifz-add-next={step}>
      {t.next}
    </button>
  );

  if (draft.step === "unit") {
    const units: [Unit, string][] = [
      ["surah", t.unitSurah],
      ["ayahs", t.unitAyahs],
      ["pages", t.unitPages],
      ["juz", t.unitJuz],
    ];
    return (
      <section data-hifz-add="unit">
        {heading(t.unitTitle)}
        <div className="mt-4 flex flex-col gap-2.5">
          {units.map(([u, label]) => (
            <button key={u} type="button" onClick={() => set({ unit: u, step: "place" })} className="flex min-h-[56px] items-center rounded-2xl px-4 text-start text-[16px] font-bold" style={{ ...fieldStyle, fontFamily: "var(--font-display)" }} data-hifz-unit={u}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onCancel} className="mt-5 min-h-[44px] w-full text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-add-cancel="">
          {t.cancel}
        </button>
      </section>
    );
  }

  if (draft.step === "place") {
    const unit = draft.unit;
    const surahList = SURAH_META.filter((s) => {
      const q = query.trim();
      if (!q) return true;
      return String(s.number) === q.replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))) || s.nameAr.includes(q) || s.nameTranslit.toLowerCase().includes(q.toLowerCase()) || s.nameEn.toLowerCase().includes(q.toLowerCase());
    });
    if (unit === "surah" || (unit === "ayahs" && !draft.surah)) {
      return (
        <section data-hifz-add="surah">
          {heading(t.pickSurah)}
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.searchSurah} aria-label={t.searchSurah} className="mt-3 h-12 w-full rounded-2xl bg-transparent px-4 text-[15px]" style={fieldStyle} data-hifz-surah-search="" />
          <ul className="mt-3 flex flex-col">
            {surahList.map((s) => (
              <li key={s.number}>
                <button type="button" onClick={() => set(unit === "surah" ? { surah: s.number, step: "details" } : { surah: s.number })} className="flex min-h-[48px] w-full items-center gap-3 border-b py-2 text-start" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-pick-surah={s.number}>
                  <span className="w-8 text-center text-[13px]" style={{ color: "var(--color-text-muted)" }}>
                    {num(s.number, language)}
                  </span>
                  <span className="flex-1 text-[17px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                    {surahName(s.number, language)}
                  </span>
                  <span className="text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.verses(s.ayahCount, num(s.ayahCount, language))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    if (unit === "ayahs" && draft.surah) {
      const n = ayahCount(draft.surah);
      const touched = draft.from.trim() !== "";
      return (
        <section data-hifz-add="ayahs">
          {heading(t.surah(surahName(draft.surah, language)))}
          <button type="button" onClick={() => set({ surah: null, from: "", to: "" })} className="mt-1 flex min-h-[40px] items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-change-surah="">
            <PencilLine size={14} aria-hidden="true" /> {t.editStep}
          </button>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {([
              ["from", t.fromAyah],
              ["to", t.toAyah],
            ] as const).map(([k, label]) => (
              <label key={k} className="flex flex-col gap-1 text-[13.5px]" style={{ color: "var(--color-text-muted)" }}>
                {label}
                <NumberField language={language} value={draft[k]} onChange={(v) => set({ [k]: v } as Partial<AddDraft>)} className="h-12 rounded-2xl bg-transparent px-3 text-center text-[17px]" style={fieldStyle} data-hifz-ayah={k} />
              </label>
            ))}
          </div>
          <p className="mt-2 text-[12.5px]" style={{ color: touched && !groups ? "#b6584b" : "var(--color-text-muted)" }} role={touched && !groups ? "alert" : undefined} data-hifz-ayah-hint="">
            {touched && !groups ? t.invalidAyahs(num(n, language)) : t.verses(n, num(n, language))}
          </p>
          {next("details", !!groups)}
        </section>
      );
    }
    if (unit === "pages") {
      const touched = draft.pageFrom.trim() !== "";
      return (
        <section data-hifz-add="pages">
          {heading(t.unitPages)}
          <div className="mt-3 grid grid-cols-2 gap-3">
            {([
              ["pageFrom", t.fromPage],
              ["pageTo", t.toPage],
            ] as const).map(([k, label]) => (
              <label key={k} className="flex flex-col gap-1 text-[13.5px]" style={{ color: "var(--color-text-muted)" }}>
                {label}
                <NumberField language={language} value={draft[k]} onChange={(v) => set({ [k]: v } as Partial<AddDraft>)} className="h-12 rounded-2xl bg-transparent px-3 text-center text-[17px]" style={fieldStyle} data-hifz-page={k} />
              </label>
            ))}
          </div>
          {touched && !groups && (
            <p className="mt-2 text-[12.5px]" style={{ color: "#b6584b" }} role="alert">
              {t.invalidPages}
            </p>
          )}
          {next("details", !!groups)}
        </section>
      );
    }
    // juz'
    return (
      <section data-hifz-add="juz">
        {heading(t.pickJuz)}
        <div className="mt-4 grid grid-cols-5 gap-2">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => {
            const on = draft.juz.includes(j);
            return (
              <button key={j} type="button" aria-pressed={on} onClick={() => set({ juz: on ? draft.juz.filter((x) => x !== j) : [...draft.juz, j] })} className="flex h-12 items-center justify-center rounded-xl text-[16px] font-bold" style={{ boxShadow: on ? "inset 0 0 0 2px var(--color-gold)" : "inset 0 0 0 1px var(--color-gold-soft)", background: on ? "var(--color-primary)" : "transparent", color: on ? "var(--color-gold-on-primary)" : "var(--color-text-primary)" }} data-hifz-pick-juz={j}>
                {num(j, language)}
              </button>
            );
          })}
        </div>
        {next("details", draft.juz.length > 0)}
      </section>
    );
  }

  if (draft.step === "details") {
    return (
      <section data-hifz-add="details">
        {heading(t.statusTitle)}
        <p className="mb-3 text-[13px]" style={{ color: "var(--color-text-muted)" }}>
          {t.statusHint}
        </p>
        <StatusPicker value={draft.status} onChange={(status) => set({ status })} language={language} />
        <h3 className="mt-6 text-[17px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
          {t.dateTitle}
        </h3>
        <div className="mt-2">
          <DatePicker value={draft.memorizedAt} onChange={(memorizedAt) => set({ memorizedAt })} language={language} name="memorized" />
        </div>
        {next("review", !!draft.status && !!groups)}
      </section>
    );
  }

  // review
  const add = preview?.add ?? [];
  const already = preview?.already ?? 0;
  const lines = add.map((s) => `${surahName(s.surah, language)}${s.from === 1 && s.to === ayahCount(s.surah) ? ` (${t.whole})` : ` ${num(s.from, language)}–${num(s.to, language)}`}`);
  const shown = lines.slice(0, 6);
  const verses = add.reduce((n, s) => n + s.to - s.from + 1, 0);
  const save = () => {
    if (!groups || !draft.status) return;
    let s = state;
    let added = 0;
    let dup = 0;
    for (const g of groups) {
      const r = addMemorized(s, g.segments, { status: draft.status, memorizedAt: draft.memorizedAt, addedAs: g.addedAs });
      s = r.state;
      added += r.added;
      dup += r.alreadyVerses;
    }
    onSaved(s, added, dup);
  };
  return (
    <section data-hifz-add="review">
      {heading(t.reviewTitle)}
      {add.length > 0 ? (
        <>
          <p className="mt-2 text-[14px]" style={{ color: "var(--color-text-muted)" }}>
            {t.willAdd} {t.verses(verses, num(verses, language))}
          </p>
          <ul className="mt-2 flex flex-col gap-1" data-hifz-review-lines="">
            {shown.map((l) => (
              <li key={l} className="text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                {l}
              </li>
            ))}
            {lines.length > shown.length && (
              <li className="text-[13.5px]" style={{ color: "var(--color-text-muted)" }}>
                {language === "ar" ? `و${num(lines.length - shown.length, language)} أخرى` : `and ${lines.length - shown.length} more`}
              </li>
            )}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-[15px]" style={{ color: "var(--color-text-primary)" }} data-hifz-review-nothing="">
          {t.allAlready}
        </p>
      )}
      {already > 0 && add.length > 0 && (
        <p className="mt-3 rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed" style={{ background: "color-mix(in srgb, var(--color-surface) 82%, var(--color-gold))", color: "var(--color-text-primary)" }} data-hifz-review-already="">
          {t.alreadyNote(t.verses(already, num(already, language)))}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2 text-[13.5px]">
        <button type="button" onClick={() => set(draft.unit === "suggested" ? { unit: "juz", step: "place" } : draft.unit === "surah" ? { surah: null, step: "place" } : { step: "place" })} className="min-h-[44px] rounded-full px-4 font-semibold" style={{ ...fieldStyle, color: "var(--color-text-primary)" }} data-hifz-review-edit="place">
          {t.changeVerses}
        </button>
        <button type="button" onClick={() => set({ step: "details" })} className="min-h-[44px] rounded-full px-4 font-semibold" style={{ ...fieldStyle, color: "var(--color-text-primary)" }} data-hifz-review-edit="details">
          {t.changeStatus}
        </button>
      </div>
      <button type="button" disabled={add.length === 0} onClick={save} className="mt-5 min-h-[48px] w-full rounded-full text-[15px] font-bold disabled:opacity-35" style={primaryButton} data-hifz-add-save="">
        {t.save}
      </button>
      <button type="button" onClick={onCancel} className="mt-2 min-h-[44px] w-full text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-add-cancel="">
        {t.cancel}
      </button>
    </section>
  );
}
