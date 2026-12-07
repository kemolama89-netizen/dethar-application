// The optional first estimate (Phase 4; adaptive since 2026-12-07, lib/hifzAssessmentPassages.ts).
//
//  1. When the user has registered memorization: two self-assessment questions about how solid it is
//     (its strength), kept apart from how much is registered (its coverage).
//  2. Passages from the six long surahs, outside «محفوظي», starting at about a quarter page and growing
//     while recall stays comfortable: each shown, memorized at the user's pace, timed by the user's own
//     rough answer, hidden, then recalled and rated by the user. «أعرف هذا المقطع» offers another one.
//  3. The result: coverage, strength and the comfortable new amount, each on its own line.
// No microphone, no recording, no checking, no labels about ability.
//
// The text is the app's own Tanzil text (lib/quranText.ts), loaded on demand and shown as stored:
// nothing is typed or changed here.
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../theme/LanguageContext";
import { count, hifzPlanLabels } from "../data/hifzPlanLabels";
import { OUTCOMES, segmentsWeight } from "../lib/hifzPlanModel";
import type { AssessmentPassage, AssessmentRecord, Outcome } from "../lib/hifzPlanModel";
import type { MemorizedRange, Segment } from "../lib/hifzMemorized";
import { comfortableAmount, memorizationStrength, nextAssessmentTier, pickAssessmentPassage, ASSESSMENT_TIERS } from "../lib/hifzAssessmentPassages";
import type { LastRevisionAnswer, LookAnswer } from "../lib/hifzAssessmentPassages";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";

type TextModule = typeof import("../lib/quranText");
/** What the estimate found; the caller adds the time and keeps it with the plan. */
export type AssessmentOutcome = Omit<AssessmentRecord, "at">;

export function HifzAssessment({
  ranges,
  earlier = [],
  onDone,
  onSkip,
  random = Math.random,
}: {
  ranges: readonly MemorizedRange[];
  /** Passages of earlier estimates: never offered again. */
  earlier?: readonly Segment[];
  onDone: (result: AssessmentOutcome) => void;
  onSkip: () => void;
  random?: () => number;
}) {
  const { language } = useLanguage();
  const t = hifzPlanLabels[language];
  const hasMemorized = ranges.length > 0;
  const [phase, setPhase] = useState<"strength" | "passages" | "result">(hasMemorized ? "strength" : "passages");
  const [look, setLook] = useState<LookAnswer | null>(null);
  const [lastRevision, setLastRevision] = useState<LastRevisionAnswer | null>(null);

  const [mod, setMod] = useState<TextModule | null>(null);
  const [done, setDone] = useState<AssessmentPassage[]>([]);
  const [known, setKnown] = useState<Segment[]>([]);
  const [tier, setTier] = useState(0);
  // Everything offered so far (and in earlier estimates) is never offered again.
  const [offered, setOffered] = useState<Segment[]>(() => {
    const first = pickAssessmentPassage(0, ranges, earlier, random);
    return first ? [first] : [];
  });
  const [minutes, setMinutes] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);
  const [noMore, setNoMore] = useState(false);

  useEffect(() => {
    let alive = true;
    void import("../lib/quranText").then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, []);

  const p: Segment | undefined = noMore ? undefined : offered[offered.length - 1];
  const avoid = useMemo(() => [...earlier, ...offered], [earlier, offered]);

  const offerNext = (nextTier: number) => {
    const next = pickAssessmentPassage(nextTier, ranges, avoid, random);
    setTier(nextTier);
    setMinutes(null);
    setHidden(false);
    if (next) setOffered((o) => [...o, next]);
    else setNoMore(true);
  };

  const rate = (outcome: Outcome) => {
    if (!p) return;
    const next = [...done, { surah: p.surah, from: p.from, to: p.to, minutes: minutes ?? 5, outcome, tier }];
    setDone(next);
    const step = nextAssessmentTier(next.map((d) => ({ tier: d.tier ?? 0, outcome: d.outcome })));
    if (step === "done") setPhase("result");
    else offerNext(step);
  };
  const knowIt = () => {
    if (!p) return;
    setKnown((k) => [...k, p]);
    offerNext(tier);
  };

  const strength = look && lastRevision ? { look, lastRevision, result: memorizationStrength({ look, lastRevision }, ranges)! } : null;
  const coveragePages = Math.round(segmentsWeight(ranges));
  const comfortable = comfortableAmount(done.map((d) => ({ tier: d.tier ?? 0, outcome: d.outcome })));
  const result = (): AssessmentOutcome => ({ passages: done, known, strength: hasMemorized ? strength : null, coveragePages, comfortablePages: comfortable });
  const finishEarly = () => (done.length || strength ? setPhase("result") : onSkip());

  const heading = { fontFamily: "var(--font-display)", color: "var(--color-text-primary)" } as const;
  const muted = { color: "var(--color-text-muted)" } as const;

  // ——— 1. Strength —————————————————————————————————————————————————————————————————————————
  if (phase === "strength") {
    const choice = <K extends string>(opts: Record<K, string>, value: K | null, set: (v: K) => void, attr: string) => (
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup">
        {(Object.keys(opts) as K[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => set(k)} className="min-h-[44px] rounded-full px-4 text-[14px]" style={value === k ? primaryButton : fieldStyle} {...{ [attr]: k }}>
            {opts[k]}
          </button>
        ))}
      </div>
    );
    return (
      <section data-hifz-assess="strength">
        <h2 className="text-[21px] font-bold" style={heading}>
          {t.strengthTitle}
        </h2>
        <p className="mt-1 text-[13.5px] leading-relaxed" style={muted}>
          {t.strengthIntro}
        </p>
        <h3 className="mt-5 text-[16px] font-bold leading-relaxed" style={heading}>
          {t.qLook}
        </h3>
        {choice(t.lookOpt, look, setLook, "data-hifz-assess-look")}
        <h3 className="mt-5 text-[16px] font-bold leading-relaxed" style={heading}>
          {t.qLastRevision}
        </h3>
        {choice(t.lastRevisionOpt, lastRevision, setLastRevision, "data-hifz-assess-last")}
        <button type="button" disabled={!strength} onClick={() => setPhase("passages")} className="mt-6 min-h-[48px] w-full rounded-full text-[15px] font-bold disabled:opacity-40" style={primaryButton} data-hifz-assess-strength-next="">
          {t.strengthNext}
        </button>
        <button type="button" onClick={onSkip} className="mt-3 min-h-[44px] w-full text-[14px] font-semibold" style={muted} data-hifz-assess-skip="">
          {t.assessSkipRest}
        </button>
      </section>
    );
  }

  // ——— 3. Result ——————————————————————————————————————————————————————————————————————————
  if (phase === "result") {
    const stepName = comfortable !== null ? t.assessSteps[ASSESSMENT_TIERS.indexOf(comfortable)] : null;
    return (
      <section data-hifz-assess="result">
        <h2 className="text-[21px] font-bold" style={heading}>
          {t.resultTitle}
        </h2>
        <ul className="mt-3 flex flex-col gap-2 text-[14.5px] leading-relaxed" style={{ color: "var(--color-text-primary)" }}>
          <li data-hifz-assess-coverage={coveragePages}>{hasMemorized ? t.resultCoverage(count(Math.max(1, coveragePages), "page", language)) : t.resultCoverageNone}</li>
          {hasMemorized && strength && <li data-hifz-assess-strength={strength.result}>{t.resultStrength[strength.result]}</li>}
          <li data-hifz-assess-comfortable={comfortable ?? "none"}>{stepName ? t.resultComfortable(stepName) : t.resultComfortableNone}</li>
        </ul>
        <p className="mt-3 text-[12.5px] leading-relaxed" style={muted}>
          {t.resultNote}
        </p>
        <button type="button" onClick={() => onDone(result())} className="mt-6 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-assess-finish="">
          {t.resultContinue}
        </button>
      </section>
    );
  }

  // ——— 2. Passages —————————————————————————————————————————————————————————————————————————
  if (!p) {
    return (
      <section data-hifz-assess="none">
        <p className="text-[14px] leading-relaxed" style={muted} data-hifz-assess-no-more="">
          {t.assessNoMore}
        </p>
        <button type="button" onClick={finishEarly} className="mt-6 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-assess-finish-early="">
          {t.strengthNext}
        </button>
      </section>
    );
  }
  const n = done.length + 1;
  return (
    <section data-hifz-assess={n} data-hifz-assess-tier={tier} data-hifz-assess-passage={`${p.surah}:${p.from}-${p.to}`}>
      <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
        {t.assessTitle(num(n, language), t.assessSteps[tier])}
      </p>
      <h2 className="mt-1 text-[21px] font-bold" style={heading}>
        {surahName(p.surah, language)} · {num(p.from, language)}–{num(p.to, language)}
      </h2>
      <p className="mt-1 text-[13.5px]" style={muted}>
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
      <p className="mt-1 text-[11.5px]" style={muted}>
        {t.sourceNote}
      </p>

      {!hidden && (
        <>
          <button type="button" onClick={knowIt} className="mt-3 min-h-[44px] w-full rounded-full text-[14px] font-semibold" style={fieldStyle} data-hifz-assess-known="">
            {t.assessKnown}
          </button>
          <p className="mt-1 text-[11.5px]" style={muted}>
            {t.assessKnownHint}
          </p>
        </>
      )}

      <h3 className="mt-5 text-[16px] font-bold" style={heading}>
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
          <h3 className="mt-5 text-[16px] font-bold leading-relaxed" style={heading}>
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

      <button type="button" onClick={finishEarly} className="mt-6 min-h-[44px] w-full text-[14px] font-semibold" style={muted} data-hifz-assess-skip="">
        {t.assessSkipRest}
      </button>
    </section>
  );
}
