// «الحفظ والمراجعة», Phase 1 (2026-12-04): a quiet conversation that learns where
// someone is in memorizing (lib/hifzOnboarding.ts). Each answered question stays
// above as a written line — the question small, the answer in Amiri — and a tap
// on it changes that answer; only what depended on it is asked again. One
// current question at a time, no progress bar, no score. Every answer is saved
// at once; leaving (Back) keeps them, and the next visit resumes. Once complete, it leads to
// choosing a method (Phase 2, HifzMethodsScreen) and then shows the method chosen, changeable.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { useLanguage } from "../theme/LanguageContext";
import { hifzLabels } from "../data/hifzLabels";
import { arabicDigits, SURAH_META } from "../lib/quranMeta";
import { QUESTIONS, answerHifzQuestion, currentQuestion, loadHifzOnboarding, questionPath } from "../lib/hifzOnboarding";
import type { Answer, HifzOnboardingState, Holdings, QuestionId } from "../lib/hifzOnboarding";
import { answerText } from "../lib/hifzAnswerText";
import { loadHifzMethod } from "../lib/hifzMethod";
import { hifzMethods } from "../data/hifzMethods";
import { loadHifzMemorized } from "../lib/hifzMemorized";
import { hifzMemorizedLabels } from "../data/hifzMemorizedLabels";
import { hifzPlanLabels } from "../data/hifzPlanLabels";
import { hifzTestLabels } from "../data/hifzTestLabels";
import { hifzPrayerLabels } from "../data/hifzPrayerLabels";
import { loadHifzPrayer, saveHifzPrayer } from "../lib/hifzPrayer";

type Lang = "ar" | "en";
const num = (n: number, language: Lang) => (language === "ar" ? arabicDigits(n) : String(n));
const surahName = (n: number, language: Lang) => (language === "ar" ? SURAH_META[n - 1]?.nameAr : SURAH_META[n - 1]?.nameTranslit) ?? String(n);

export function HifzScreen({ onBack, onMethods, onMemorized, onPlan, onTests, onPrayer }: { onBack: () => void; onMethods: () => void; onMemorized?: () => void; onPlan?: () => void; onTests?: () => void; onPrayer?: () => void }) {
  const { language, dir } = useLanguage();
  const t = hifzLabels[language];
  const mt = hifzMemorizedLabels[language];
  const pt = hifzPlanLabels[language];
  const tt = hifzTestLabels[language];
  const MemForward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const [state, setState] = useState<HifzOnboardingState>(() => loadHifzOnboarding());
  /** A question being changed (a tap on its line in the record); null = the next unanswered one. */
  const [editing, setEditing] = useState<QuestionId | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  // The method chosen (Phase 2), read on each visit — the methods screen may have changed it.
  const [method] = useState(() => loadHifzMethod().current);
  // What is registered as memorized (Phase 3), for the «محفوظي» card.
  const [memorized] = useState(() => loadHifzMemorized());
  const memVerses = memorized.ranges.reduce((n, r) => n + r.to - r.from + 1, 0);
  // «صلاتك من محفوظك» (Phase 6): shown unless the user hid it.
  const [prayer, setPrayer] = useState(() => loadHifzPrayer());
  const prt = hifzPrayerLabels[language];

  const path = questionPath(state.answers);
  const asking = editing ?? currentQuestion(state.answers);
  const askingAt = asking ? path.indexOf(asking) : path.length;
  const record = path.slice(0, askingAt).filter((id) => state.answers[id] !== undefined);
  const complete = asking === null;
  // A long record folds its earlier lines while a question is open, so the question stays high on the screen.
  const folded = !complete && !showEarlier && record.length > 3 ? record.length - 2 : 0;

  const answer = (id: QuestionId, value: Answer) => {
    setState((s) => answerHifzQuestion(s, id, value));
    setEditing(null);
  };
  const previous = askingAt > 0 ? path[askingAt - 1] : null;

  const headingRef = useRef<HTMLHeadingElement>(null);
  // The question last shown: focus and scroll follow a CHANGE of question only — not the first
  // render (the screen's own title comes first), nor StrictMode's second run of the effect.
  const shown = useRef(asking);
  useEffect(() => {
    if (shown.current === asking) return;
    shown.current = asking;
    const el = headingRef.current;
    el?.focus({ preventScroll: true });
    // The new question high in the screen's own scroll area (.device-screen) — never the page around it
    // (scrollIntoView would move the whole device frame too). Clear of the sticky header.
    const scroller = el?.closest(".device-screen");
    if (el && scroller) {
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 72;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      scroller.scrollTo?.({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
    }
  }, [asking]);

  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;

  return (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-6" data-hifz-screen={complete ? "complete" : "asking"}>
          <div className="dithar-sticky-header mt-1 flex items-center gap-2">
            <button type="button" onClick={onBack} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-back="">
              <Back size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {t.screenTitle}
            </h1>
            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>

          <div className="mx-auto mt-4 flex w-full max-w-md flex-col px-1">
            {record.length === 0 && !complete && (
              <p className="mb-5 text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-muted)" }} data-hifz-intro="">
                {t.intro}
              </p>
            )}

            {complete && (
              <div className="mb-4" data-hifz-done="">
                <h2 ref={headingRef} tabIndex={-1} className="text-[22px] font-bold leading-snug outline-none" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                  {t.doneTitle}
                </h2>
                <p className="mt-2 text-[14.5px] leading-[1.8]" style={{ color: "var(--color-text-primary)", opacity: 0.85 }}>
                  {method ? t.doneBodyChosen : t.doneBody}
                </p>
                {method && (
                  <button type="button" onClick={onMethods} className="mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-your-method={method}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px]" style={{ color: "var(--color-text-muted)" }}>
                        {t.yourMethod}
                      </span>
                      <span className="block text-[18px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                        {hifzMethods[language][method].name}
                      </span>
                    </span>
                    <span className="text-[14px] font-bold" style={{ color: "var(--color-gold)" }}>
                      {t.changeMethod}
                    </span>
                  </button>
                )}
                {onPlan && method && (
                  <button type="button" onClick={onPlan} className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ background: "var(--color-primary)", color: "var(--color-primary-contrast)" }} data-hifz-plan-entry="">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)" }}>
                        {pt.entryTitle}
                      </span>
                      <span className="block text-[13px]" style={{ opacity: 0.85 }}>
                        {pt.entrySub}
                      </span>
                    </span>
                    <MemForward size={18} style={{ color: "var(--color-gold-on-primary)" }} aria-hidden="true" />
                  </button>
                )}
                {onMemorized && (
                  <button type="button" onClick={onMemorized} className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ background: "var(--color-primary)", color: "var(--color-primary-contrast)" }} data-hifz-memorized-entry={memorized.ranges.length}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)" }}>
                        {mt.title}
                      </span>
                      <span className="block text-[13px]" style={{ opacity: 0.85 }}>
                        {memorized.ranges.length === 0 ? mt.entryEmpty : mt.entryCount(mt.verses(memVerses, num(memVerses, language)))}
                      </span>
                    </span>
                    <MemForward size={18} style={{ color: "var(--color-gold-on-primary)" }} aria-hidden="true" />
                  </button>
                )}
                {onTests && memorized.ranges.length > 0 && (
                  // Optional, so outlined (like «طريقتك»), not a third solid card.
                  <button type="button" onClick={onTests} className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-tests-entry="">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                        {tt.hubTitle}
                      </span>
                      <span className="block text-[13px]" style={{ color: "var(--color-text-muted)" }}>
                        {tt.hubSub}
                      </span>
                    </span>
                    <MemForward size={18} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
                  </button>
                )}
                {onPrayer && memorized.ranges.length > 0 &&
                  (prayer.enabled ? (
                    // Phase 6: optional too, so outlined at the same weight as «اختبر محفوظك», never solid.
                    <button type="button" onClick={onPrayer} className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-start" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-prayer-entry="">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[18px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                          {prt.hubTitle}
                        </span>
                        <span className="block text-[13px]" style={{ color: "var(--color-text-muted)" }}>
                          {prt.hubSub}
                        </span>
                      </span>
                      <MemForward size={18} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
                    </button>
                  ) : (
                    // Hidden by the user: one quiet line to bring it back.
                    <button type="button" onClick={() => setPrayer(saveHifzPrayer({ ...prayer, enabled: true }))} className="mt-2 min-h-[44px] self-start text-[13px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-prayer-show="">
                      {prt.showCard}
                    </button>
                  ))}
              </div>
            )}

            {record.length > 0 && (
              <ol className="flex flex-col" aria-label={t.earlier(record.length)} data-hifz-record="">
                {folded > 0 && (
                  <li>
                    <button type="button" onClick={() => setShowEarlier(true)} className="flex min-h-[44px] w-full items-center gap-1.5 py-2 text-start text-[13.5px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-unfold="">
                      {t.earlier(folded)} ({num(folded, language)})
                      <span className="flex items-center gap-0.5" style={{ color: "var(--color-gold)" }}>
                        · {t.showEarlier}
                        <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                )}
                {record.slice(folded).map((id) => {
                  const text = answerText(id, state.answers[id]!, language);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setEditing(id)}
                        aria-label={`${t.questions[id].title} — ${t.edit(text)}`}
                        className="flex w-full items-center gap-3 border-b py-3 text-start"
                        style={{ borderColor: "var(--color-gold-soft)" }}
                        data-hifz-answered={id}
                      >
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                          <span className="text-[14px] leading-snug" style={{ color: "var(--color-text-muted)" }}>
                            {t.questions[id].title}
                          </span>
                          <span className="text-[17px] leading-[1.7]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                            {text}
                          </span>
                        </span>
                        <PencilLine size={15} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-gold)" }} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}

            {complete && record.length > 0 && (
              <p className="mt-3 text-[13px]" style={{ color: "var(--color-text-muted)" }}>
                {t.doneEdit}
              </p>
            )}
            {complete && (
              <button type="button" onClick={method ? onBack : onMethods} className="mt-8 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} data-hifz-finish={method ? "done" : "choose-method"}>
                {method ? t.finish : t.chooseMethod}
              </button>
            )}

            {asking && (
              <section className="mt-6 scroll-mt-20" aria-labelledby="hifz-question" data-hifz-question={asking}>
                <h2 id="hifz-question" ref={headingRef} tabIndex={-1} aria-live="polite" className="text-[22px] font-bold leading-[1.6] outline-none" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                  {t.questions[asking].title}
                </h2>
                {t.questions[asking].hint && (
                  <p className="mt-1 text-[14px] leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
                    {t.questions[asking].hint}
                  </p>
                )}
                <div className="mt-3">
                  <QuestionInput key={asking} id={asking} value={state.answers[asking]} onAnswer={(v) => answer(asking, v)} />
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  {previous ? (
                    <button type="button" onClick={() => setEditing(previous)} className="flex min-h-[44px] items-center gap-1 text-[13.5px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-previous="">
                      <Back size={16} strokeWidth={2} aria-hidden="true" />
                      {t.previous}
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: "var(--color-text-muted)" }} data-hifz-saved-note="">
                  {t.saved}
                </p>
              </section>
            )}
          </div>
        </div>
      </AppShell>
    </DeviceFrame>
  );
}

function QuestionInput({ id, value, onAnswer }: { id: QuestionId; value: Answer | undefined; onAnswer: (v: Answer) => void }) {
  const q = QUESTIONS[id];
  if (q.kind === "choice") return <ChoiceRows id={id} value={value as string | undefined} onAnswer={onAnswer} />;
  if (q.kind === "reach") return <ReachPicker value={value as number | "unsure" | undefined} onAnswer={onAnswer} />;
  return <HoldingsPicker value={value as Holdings | undefined} onAnswer={onAnswer} />;
}

/** Plain rows: a tap answers and moves on. */
function ChoiceRows({ id, value, onAnswer }: { id: QuestionId; value: string | undefined; onAnswer: (v: string) => void }) {
  const { language, dir } = useLanguage();
  const t = hifzLabels[language];
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <div className="flex flex-col" role="group" aria-labelledby="hifz-question">
      {(QUESTIONS[id].options ?? []).map((option) => {
        const chosen = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onAnswer(option)}
            aria-pressed={chosen}
            className="flex min-h-[52px] w-full items-center gap-3 border-b py-3 text-start"
            style={{ borderColor: "var(--color-gold-soft)" }}
            data-hifz-option={option}
          >
 {chosen && <Check size={16} strokeWidth={2.4} className="shrink-0" style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
            <span className="min-w-0 flex-1 text-[16px] leading-[1.6]" style={{ color: "var(--color-text-primary)", fontWeight: chosen ? 700 : 500 }}>
              {t.questions[id].options?.[option]}
            </span>
            <Forward size={16} strokeWidth={1.8} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

/** Thirty juz' as a quiet 6 × 5 grid: neutral when not chosen — nothing reads as missing. */
function JuzGrid({ selected, onToggle, single = false }: { selected: readonly number[]; onToggle: (juz: number) => void; single?: boolean }) {
  const { language } = useLanguage();
  const t = hifzLabels[language];
  return (
    <div className="grid grid-cols-6 gap-1.5" role={single ? "radiogroup" : "group"} aria-label={t.juzTab} data-hifz-juz-grid="">
      {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => {
        const on = selected.includes(juz);
        return (
          <button
            key={juz}
            type="button"
            role={single ? "radio" : undefined}
            aria-checked={single ? on : undefined}
            aria-pressed={single ? undefined : on}
            aria-label={t.juz(num(juz, language))}
            onClick={() => onToggle(juz)}
            className="flex h-11 min-w-0 items-center justify-center rounded-xl text-[15px] tabular-nums"
            style={{
              background: on ? "var(--color-primary)" : "transparent",
              color: on ? "var(--color-gold-on-primary)" : "var(--color-text-primary)",
              boxShadow: on ? "none" : "inset 0 0 0 1px var(--color-gold-soft)",
              fontWeight: on ? 700 : 500,
            }}
            data-hifz-juz={juz}
          >
            {num(juz, language)}
          </button>
        );
      })}
    </div>
  );
}

function PrimaryButton({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="min-h-[46px] flex-1 rounded-full px-5 text-[14.5px] font-bold disabled:opacity-40" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} data-hifz-continue="">
      {children}
    </button>
  );
}

function PeerButton({ onClick, pressed, children, data }: { onClick: () => void; pressed?: boolean; children: string; data: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed} className="min-h-[46px] flex-1 rounded-full px-5 text-[14.5px] font-semibold" style={{ boxShadow: `inset 0 0 0 1.5px ${pressed ? "var(--color-gold)" : "var(--color-gold-soft)"}`, color: "var(--color-text-primary)" }} {...{ [data]: "" }}>
      {children}
    </button>
  );
}

function ReachPicker({ value, onAnswer }: { value: number | "unsure" | undefined; onAnswer: (v: number | "unsure") => void }) {
  const { language } = useLanguage();
  const t = hifzLabels[language];
  const [juz, setJuz] = useState<number | null>(typeof value === "number" ? value : null);
  return (
    <div className="flex flex-col gap-4">
      <JuzGrid single selected={juz ? [juz] : []} onToggle={(j) => setJuz(j === juz ? null : j)} />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton disabled={juz === null} onClick={() => juz && onAnswer(juz)}>
          {t.continueLabel}
        </PrimaryButton>
        <PeerButton onClick={() => onAnswer("unsure")} pressed={value === "unsure"} data="data-hifz-unsure">
          {t.unsure}
        </PeerButton>
      </div>
    </div>
  );
}

function HoldingsPicker({ value, onAnswer }: { value: Holdings | undefined; onAnswer: (v: Holdings) => void }) {
  const { language } = useLanguage();
  const t = hifzLabels[language];
  const initial = value && value !== "later" ? value : { juz: [], surahs: [] };
  const [juz, setJuz] = useState<number[]>(initial.juz);
  const [surahs, setSurahs] = useState<number[]>(initial.surahs);
  const [tab, setTab] = useState<"juz" | "surahs">(initial.surahs.length > 0 && initial.juz.length === 0 ? "surahs" : "juz");
  const toggle = (list: number[], n: number) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((a, b) => a - b));
  const surahList = useMemo(() => SURAH_META.map((s) => s.number), []);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5" role="tablist">
        {(["juz", "surahs"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className="min-h-[40px] rounded-full px-4 text-[13.5px] font-semibold"
            style={{ boxShadow: tab === k ? "inset 0 0 0 1.5px var(--color-gold)" : "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)" }}
            data-hifz-tab={k}
          >
            {k === "juz" ? t.juzTab : t.surahTab}
            {(k === "juz" ? juz : surahs).length > 0 && <span style={{ color: "var(--color-gold)" }}> · {num((k === "juz" ? juz : surahs).length, language)}</span>}
          </button>
        ))}
      </div>
      {tab === "juz" ? (
        <JuzGrid selected={juz} onToggle={(j) => setJuz((l) => toggle(l, j))} />
      ) : (
        <div className="flex max-h-[300px] flex-wrap gap-1.5 overflow-y-auto py-0.5" role="group" aria-label={t.surahTab} data-hifz-surah-list="">
          {surahList.map((n) => {
            const on = surahs.includes(n);
            return (
              <button
                key={n}
                type="button"
                aria-pressed={on}
                onClick={() => setSurahs((l) => toggle(l, n))}
                className="min-h-[40px] rounded-full px-3 text-[14px]"
                style={{
                  fontFamily: language === "ar" ? "var(--font-display)" : undefined,
                  background: on ? "var(--color-primary)" : "transparent",
                  color: on ? "var(--color-gold-on-primary)" : "var(--color-text-primary)",
                  boxShadow: on ? "none" : "inset 0 0 0 1px var(--color-gold-soft)",
                }}
                data-hifz-surah={n}
              >
                {surahName(n, language)}
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        <PrimaryButton disabled={juz.length === 0 && surahs.length === 0} onClick={() => onAnswer({ juz, surahs })}>
          {t.continueLabel}
        </PrimaryButton>
        <PeerButton onClick={() => onAnswer("later")} pressed={value === "later"} data="data-hifz-later">
          {t.later}
        </PeerButton>
      </div>
    </div>
  );
}
