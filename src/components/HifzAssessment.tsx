// The optional first estimate (Phase 4): three short passages — a short one, a moderate one, a longer
// one — each shown, memorized at the user's pace, timed by the user's own rough answer, hidden, then
// recalled and rated by the user. No microphone, no checking, no labels about ability.
//
// The text is the app's own Tanzil text (lib/quranText.ts), loaded on demand and shown as stored:
// nothing is typed or changed here. Passages the user has already registered are passed over.
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { hifzPlanLabels } from "../data/hifzPlanLabels";
import { OUTCOMES } from "../lib/hifzPlanModel";
import type { AssessmentPassage, Outcome } from "../lib/hifzPlanModel";
import type { MemorizedRange } from "../lib/hifzMemorized";
import { assessmentPassages } from "../lib/hifzAssessmentPassages";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";

type TextModule = typeof import("../lib/quranText");

export function HifzAssessment({ ranges, onDone, onSkip }: { ranges: readonly MemorizedRange[]; onDone: (p: AssessmentPassage[]) => void; onSkip: () => void }) {
  const { language } = useLanguage();
  const t = hifzPlanLabels[language];
  const passages = useMemo(() => assessmentPassages(ranges), [ranges]);
  const [mod, setMod] = useState<TextModule | null>(null);
  const [i, setI] = useState(0);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);
  const [done, setDone] = useState<AssessmentPassage[]>([]);

  useEffect(() => {
    let alive = true;
    void import("../lib/quranText").then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, []);

  const p = passages[i];
  const rate = (outcome: Outcome) => {
    const next = [...done, { surah: p.surah, from: p.from, to: p.to, minutes: minutes ?? 5, outcome }];
    if (i + 1 >= passages.length) onDone(next);
    else {
      setDone(next);
      setI(i + 1);
      setMinutes(null);
      setHidden(false);
    }
  };
  const finishEarly = () => (done.length ? onDone(done) : onSkip());

  return (
    <section data-hifz-assess={i + 1}>
      <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
        {t.assessTitle(num(i + 1, language), num(passages.length, language))}
      </p>
      <h2 className="mt-1 text-[21px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {surahName(p.surah, language)} · {num(p.from, language)}–{num(p.to, language)}
      </h2>
      <p className="mt-1 text-[13.5px]" style={{ color: "var(--color-text-muted)" }}>
        {t.assessRead}
      </p>

      <div className="mt-3 rounded-2xl px-4 py-4" style={{ ...fieldStyle, minHeight: hidden ? undefined : 120 }} data-hifz-assess-text={hidden ? "hidden" : "shown"}>
        {hidden ? (
          <button type="button" onClick={() => setHidden(false)} className="min-h-[44px] w-full text-[14px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-assess-show="">
            {t.showAgain}
          </button>
        ) : mod ? (
          <p dir="rtl" lang="ar" className="text-[21px] leading-[2.2]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
            {Array.from({ length: p.to - p.from + 1 }, (_, k) => p.from + k).map((a) => (
              <span key={a}>
                {mod.verseForSharing(p.surah, a)}
                <span className="mx-1 text-[14px]" style={{ color: "var(--color-gold)" }} aria-label={`${a}`}>
                  ({num(a, "ar")})
                </span>
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <p className="mt-1 text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
        {t.sourceNote}
      </p>

      <h3 className="mt-5 text-[16px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {t.assessTime}
      </h3>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup">
        {(Object.keys(t.timeOpt) as (keyof typeof t.timeOpt)[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={minutes === Number(k)} onClick={() => setMinutes(Number(k))} className="min-h-[44px] rounded-full px-4 text-[14px]" style={minutes === Number(k) ? primaryButton : fieldStyle} data-hifz-assess-time={k}>
            {t.timeOpt[k]}
          </button>
        ))}
      </div>

      {minutes !== null && !hidden && (
        <button type="button" onClick={() => setHidden(true)} className="mt-5 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-assess-hide="">
          {t.hide}
        </button>
      )}

      {hidden && (
        <>
          <h3 className="mt-5 text-[16px] font-bold leading-relaxed" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
            {t.assessRecall}
          </h3>
          <div className="mt-2 flex flex-col gap-2">
            {OUTCOMES.map((o) => (
              <button key={o} type="button" onClick={() => rate(o)} className="min-h-[48px] rounded-2xl px-4 text-start text-[15px]" style={fieldStyle} data-hifz-assess-outcome={o}>
                {o === "failed" ? t.outcomesReview.failed : t.outcomesNew[o]}
              </button>
            ))}
          </div>
        </>
      )}

      <button type="button" onClick={finishEarly} className="mt-6 min-h-[44px] w-full text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-assess-skip="">
        {t.assessSkipRest}
      </button>
    </section>
  );
}
