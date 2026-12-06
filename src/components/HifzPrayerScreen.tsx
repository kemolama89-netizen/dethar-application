// «صلاتك من محفوظك» (Phase 6, 2026-12-06): one calm, optional suggestion of a passage the user has
// registered, to recite in prayer if they wish (lib/hifzPrayer.ts holds the rules). Direction A of the
// design review: a single passage slip, with everything else small beneath it —
//   - the "not a condition of prayer" note sits under the intro, read before the passage;
//   - the suggestion mode is one quiet line that opens the choice, not chips competing with the passage;
//   - the three answers stay folded behind «بعد صلاتك، إن شئت» until tapped, so nothing reads as a checklist;
//   - the passage on screen is remembered for the day, so coming back after the prayer shows it again;
//   - its opening is the exact first words of the verse from the app's Qur'an text, labelled «أوله:» —
//     never retyped, never cut mid-word.
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import "./hifzTests.css";
import { useLanguage } from "../theme/LanguageContext";
import { hifzPrayerLabels } from "../data/hifzPrayerLabels";
import { loadHifzMemorized } from "../lib/hifzMemorized";
import { dayNumber, loadHifzPlan } from "../lib/hifzPlanModel";
import { PRAYER_MODES, loadHifzPrayer, prayerKey, recordRecitation, saveHifzPrayer, suggestionOrder } from "../lib/hifzPrayer";
import type { HifzPrayerState, PrayerMode, PrayerPassage, PrayerResult } from "../lib/hifzPrayer";
import { openingWords } from "../lib/hifzTestCues";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";

type TextModule = typeof import("../lib/quranText");

const display: CSSProperties = { fontFamily: "var(--font-display)", color: "var(--color-text-primary)" };
const muted: CSSProperties = { color: "var(--color-text-muted)" };

function useQuranText(): { mod: TextModule | null; failed: boolean } {
  const [mod, setMod] = useState<TextModule | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    import("../lib/quranText").then(
      (m) => alive && setMod(m),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);
  return { mod, failed };
}

export function HifzPrayerScreen({ onBack, onMemorized }: { onBack: () => void; onMemorized: () => void }) {
  const { language, dir } = useLanguage();
  const t = hifzPrayerLabels[language];
  const today = dayNumber();
  const [ranges] = useState(() => loadHifzMemorized().ranges);
  const [plan] = useState(() => loadHifzPlan());
  const [state, setState] = useState<HifzPrayerState>(() => loadHifzPrayer());
  const commit = (next: HifzPrayerState) => setState(saveHifzPrayer(next));
  // The order "suggest another" walks; recomputed when the mode changes or after an answer.
  const [round, setRound] = useState(0);
  const order = useMemo(
    () => suggestionOrder(state, { ranges, plan: plan.settings ? plan : null, today }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.mode, round, ranges, plan, today],
  );
  const [index, setIndex] = useState(() => {
    const s = state.shown;
    const at = s && s.day === today ? order.findIndex((p) => prayerKey(p) === s.key) : -1;
    return at < 0 ? 0 : at;
  });
  const passage: PrayerPassage | null = order.length ? order[index % order.length] : null;
  const [modesOpen, setModesOpen] = useState(false);
  const [answersOpen, setAnswersOpen] = useState(() => !!state.shown && state.shown.day === today);
  const [answered, setAnswered] = useState<PrayerResult | "none" | null>(null);
  const text = useQuranText();
  const opening = useMemo(() => (text.mod && passage ? openingWords(text.mod.verseForSharing, passage.surah, passage.from) : null), [text.mod, passage]);

  // Remember the passage on screen for today (so the return after prayer finds it).
  const shownKey = passage ? prayerKey(passage) : null;
  useEffect(() => {
    if (!shownKey || answered) return;
    if (state.shown?.key === shownKey && state.shown.day === today) return;
    commit({ ...state, shown: { key: shownKey, day: today } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey, answered]);

  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const frame = (body: ReactNode, data: string) => (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-8" data-hifz-prayer={data}>
          <div className="dithar-sticky-header mt-1 flex items-center gap-2">
            <button type="button" onClick={onBack} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-prayer-back="">
              <Back size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={display}>
              {t.title}
            </h1>
            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>
          <div className="mx-auto mt-4 flex w-full max-w-md flex-col px-1">{body}</div>
        </div>
      </AppShell>
    </DeviceFrame>
  );

  const intro = (
    <p className="text-[15px] leading-[1.8]" style={{ color: "var(--color-text-primary)" }} data-hifz-prayer-note="">
      {t.intro}
    </p>
  );

  if (!passage) {
    return frame(
      <>
        {intro}
        <p className="mt-6 text-[15px] leading-[1.85]" style={{ color: "var(--color-text-primary)" }} data-hifz-prayer-empty="">
          {t.empty}
        </p>
        <button type="button" onClick={onMemorized} className="mt-4 min-h-[48px] rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-prayer-to-memorized="">
          {t.toMemorized}
        </button>
      </>,
      "empty",
    );
  }

  const answer = (result: PrayerResult | null) => {
    if (result) commit(recordRecitation(state, passage, result, ranges, today, Date.now()));
    else commit({ ...state, shown: null });
    setAnswered(result ?? "none");
  };
  const another = () => {
    setAnswersOpen(false);
    setIndex((i) => (i + 1) % order.length);
  };
  const next = () => {
    setAnswered(null);
    setAnswersOpen(false);
    setIndex(0);
    setRound((r) => r + 1);
  };
  const setMode = (mode: PrayerMode) => {
    setModesOpen(false);
    if (mode === state.mode) return;
    commit({ ...state, mode, shown: null });
    setAnswersOpen(false);
    setIndex(0);
  };
  const name = surahName(passage.surah, language);

  return frame(
    <>
      {intro}

      {/* The slip: the passage alone, nothing decorating it. */}
      <section className="mt-6 rounded-2xl px-5 py-6 text-center" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }} data-hifz-prayer-passage={prayerKey(passage)} data-hifz-prayer-whole={String(passage.whole)}>
        <h2 className="text-[22px] font-bold leading-[1.5]" style={display}>
          {language === "ar" ? `سورة ${name}` : name}
        </h2>
        <p className="mt-1 text-[14.5px] font-semibold" style={{ color: "var(--color-gold)" }}>
          {passage.whole ? t.whole : t.verses(num(passage.from, language), num(passage.to, language))}
        </p>
        {text.failed || (text.mod && !opening) ? (
          <p className="mt-4 text-[13px]" style={muted} data-hifz-prayer-opening="error">
            {t.textError}
          </p>
        ) : opening ? (
          <div className="mt-4">
            <p className="text-[12.5px]" style={muted}>
              {t.opening}
            </p>
            {/* The Qur'an words are the largest Arabic in the slip. */}
            <p dir="rtl" lang="ar" className="dithar-hifz-cue mt-1" style={{ fontSize: 26 }} data-hifz-prayer-opening="shown">
              {opening.join(" ")}
            </p>
          </div>
        ) : null}
      </section>

      {answered ? (
        <div className="mt-6" data-hifz-prayer-answered={answered}>
          <p className="flex items-center gap-2 text-[15px]" style={{ color: "var(--color-text-primary)" }}>
            {answered !== "none" && <Check size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
            {answered === "none" ? t.savedNone : t.saved}
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={next} className="min-h-[48px] flex-1 rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-prayer-next="">
              {t.next}
            </button>
            <button type="button" onClick={onBack} className="min-h-[48px] flex-1 rounded-full text-[15px]" style={fieldStyle} data-hifz-prayer-done="">
              {t.back}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* In reading order: «اقترح غيره» first (right in Arabic), «ليس الآن» beside it. */}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={another} disabled={order.length < 2} className="min-h-[48px] flex-1 rounded-full text-[15px] font-semibold disabled:opacity-50" style={fieldStyle} data-hifz-prayer-another="">
              {t.another}
            </button>
            <button type="button" onClick={onBack} className="min-h-[48px] flex-1 rounded-full text-[15px]" style={{ color: "var(--color-text-muted)" }} data-hifz-prayer-not-now="">
              {t.notNow}
            </button>
          </div>

          {/* The mode: one quiet line that opens the choice. */}
          <button type="button" onClick={() => setModesOpen((o) => !o)} aria-expanded={modesOpen} className="mt-4 flex min-h-[44px] items-center gap-1.5 self-start text-[13.5px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-prayer-mode={state.mode}>
            {t.modeLine(t.modes[state.mode].name)}
            <ChevronDown size={15} aria-hidden="true" style={{ transform: modesOpen ? "rotate(180deg)" : undefined }} />
          </button>
          {modesOpen && (
            <ul className="mt-1" data-hifz-prayer-modes="">
              {PRAYER_MODES.map((m) => (
                <li key={m} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
                  <button type="button" onClick={() => setMode(m)} aria-pressed={m === state.mode} className="flex min-h-[56px] w-full items-center gap-3 py-2 text-start" data-hifz-prayer-mode-option={m}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold" style={{ color: "var(--color-text-primary)" }}>{t.modes[m].name}</span>
                      <span className="block text-[12.5px] leading-[1.7]" style={muted}>{t.modes[m].desc}</span>
                    </span>
                    {m === state.mode && <Check size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* After the prayer: folded until tapped, so nothing reads as a checklist beforehand. */}
          <div className="mt-4 border-t pt-2" style={{ borderColor: "var(--color-gold-soft)" }}>
            <button type="button" onClick={() => setAnswersOpen((o) => !o)} aria-expanded={answersOpen} className="flex min-h-[48px] w-full items-center gap-2 text-start text-[15px] font-semibold" style={{ color: "var(--color-text-primary)" }} data-hifz-prayer-after="">
              <span className="flex-1">{t.afterOpen}</span>
              <ChevronDown size={17} aria-hidden="true" style={{ color: "var(--color-gold)", transform: answersOpen ? "rotate(180deg)" : undefined }} />
            </button>
            {answersOpen && (
              <div className="flex flex-col gap-2 pb-1" data-hifz-prayer-answers="">
                <button type="button" onClick={() => answer("easy")} className="min-h-[48px] rounded-2xl px-4 text-start text-[15px]" style={fieldStyle} data-hifz-prayer-answer="easy">
                  {t.answers.easy}
                </button>
                <button type="button" onClick={() => answer("hesitated")} className="min-h-[48px] rounded-2xl px-4 text-start text-[15px]" style={fieldStyle} data-hifz-prayer-answer="hesitated">
                  {t.answers.hesitated}
                </button>
                <button type="button" onClick={() => answer(null)} className="min-h-[48px] rounded-2xl px-4 text-start text-[15px]" style={fieldStyle} data-hifz-prayer-answer="none">
                  {t.answers.none}
                </button>
                <p className="mt-1 text-[12.5px] leading-[1.8]" style={muted}>
                  {t.answersNote}
                </p>
              </div>
            )}
          </div>
        </>
      )}

      <div className="mt-8">
        <button type="button" onClick={() => { commit({ ...state, enabled: false }); onBack(); }} className="min-h-[44px] text-[14px] underline underline-offset-4" style={{ color: "var(--color-text-muted)", textDecorationColor: "var(--color-gold-soft)" }} data-hifz-prayer-hide="">
          {t.hideCard}
        </button>
        <p className="text-[12px] leading-[1.7]" style={muted}>
          {t.hideNote}
        </p>
      </div>
    </>,
    "suggest",
  );
}
