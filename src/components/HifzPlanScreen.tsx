// «خطتي» (Phase 4, 2026-12-04): the personal memorization and revision plan.
// Views: the short setup conversation (only what Phases 1–3 haven't told us) → the optional first
// estimate → the suggested plan (numbers, cycle, estimate beside the user's own wish) → the day's
// plan, with each task's reason, «أنجزته» + the user's own rating, and «أجّلها» → adjustments.
// All scheduling is in lib/hifzPlanEngine.ts; the Phase 3 map stays the source of truth.
import { useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { HifzAssessment } from "./HifzAssessment";
import type { AssessmentOutcome } from "./HifzAssessment";
import { useLanguage } from "../theme/LanguageContext";
import { useBackDismiss } from "../lib/backOverlays";
import { hifzPlanLabels, amountKey, count, duration } from "../data/hifzPlanLabels";
import type { PlanLabels } from "../data/hifzPlanLabels";
import { hifzMethods } from "../data/hifzMethods";
import type { HifzMethodId } from "../data/hifzMethods";
import { loadHifzMethod } from "../lib/hifzMethod";
import { loadHifzOnboarding } from "../lib/hifzOnboarding";
import { loadHifzMemorized } from "../lib/hifzMemorized";
import type { HifzMemorizedState } from "../lib/hifzMemorized";
import { SURAH_META } from "../lib/quranMeta";
import { AMOUNT_STEPS, OUTCOMES, dayNumber, loadHifzPlan, saveHifzPlan, stepBy } from "../lib/hifzPlanModel";
import type { HifzPlanState, Outcome, PlanSettings, Task, Track } from "../lib/hifzPlanModel";
import {
  acceptCycle,
  addToToday,
  answerReturnOffer,
  capacityFromAssessment,
  completeTask,
  defaultCycle,
  ensureDay,
  lastPlannedMethod,
  memorizedByPage,
  noteMethodChange,
  planNumbers,
  postponeTask,
  undoPostpone,
  replanToday,
  setAmount,
  setPaused,
  setRevision,
  setSettings,
  settingsFromDraft,
  setupQuestions,
  skipTask,
  startPlan,
  syncUnits,
  undoSkip,
} from "../lib/hifzPlanEngine";
import type { SetupQuestion } from "../lib/hifzPlanEngine";
import { coverageProgress } from "../lib/hifzCoverage";
import { REVISION_LIMITS, revisionSettings } from "../lib/hifzRevisionSettings";
import type { Segment } from "../lib/hifzMemorized";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";
import type { Lang } from "../lib/hifzMemorizedFormat";
import { hifzTestLabels } from "../data/hifzTestLabels";
import { applyTestResults, dailyChecks, loadHifzTests, placeKey } from "../lib/hifzTests";
import { applyPrayerResults, loadHifzPrayer } from "../lib/hifzPrayer";

type View = "setup" | "assess" | "proposal" | "day" | "adjust" | "add";
const MINUTES = [10, 20, 30, 45, 60, 90];
const DAYS = [2, 3, 4, 5, 7];
const TARGETS: (number | null)[] = [null, 12, 24, 36, 60];
const CYCLES = [7, 14, 21, 30, 45, 60, 90, 120];
const MIN_ROUNDS = [1, 3, 5, 7, 14].filter((d) => d >= REVISION_LIMITS.minRoundDays.min && d <= REVISION_LIMITS.minRoundDays.max);
const WEAK_SHARES = [0, 0.1, 0.15, 0.2, 0.3].filter((x) => x <= REVISION_LIMITS.weakShareMax.max);
/** Read when an action happens (handlers), never as render input. */
const clock = () => Date.now();
const NEEDS_OUTCOME: Track[] = ["new", "recent", "old", "near", "far", "weak"];

const display: CSSProperties = { fontFamily: "var(--font-display)", color: "var(--color-text-primary)" };
const muted: CSSProperties = { color: "var(--color-text-muted)" };

function Chip({ on, onClick, children, data }: { on: boolean; onClick: () => void; children: ReactNode; data?: Record<string, string> }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="min-h-[44px] min-w-[48px] rounded-full px-4 text-[14px]" style={on ? primaryButton : fieldStyle} {...data}>
      {children}
    </button>
  );
}


function segmentsText(task: Task, t: PlanLabels, language: Lang): string {
  if (task.track === "reading") return t.readingTask(num(task.pages[0], language), num(task.pages[task.pages.length - 1], language));
  return passageText(task.segments, t, language);
}

function passageText(segments: readonly Segment[], t: PlanLabels, language: Lang): string {
  // One surah's verses split across pages read as one passage («الكهف ١–١٥»).
  const merged = segments.reduce<Segment[]>((acc, x) => {
    const last = acc[acc.length - 1];
    if (last && last.surah === x.surah && x.from === last.to + 1) acc[acc.length - 1] = { ...last, to: x.to };
    else acc.push(x);
    return acc;
  }, []);
  const parts = merged.slice(0, 2).map((s) => `${surahName(s.surah, language)} ${num(s.from, language)}–${num(s.to, language)}`);
  const more = merged.length - parts.length;
  if (more > 0) return `${parts[0]} ${t.morePages(merged.length - 1)}`;
  return parts.join(language === "ar" ? "، " : ", ");
}

function taskTitle(task: Task, t: PlanLabels, language: Lang): string {
  if (task.track === "listening") return t.listeningTask(num(task.reasonArgs?.[0] ?? 1, language));
  if (task.track === "prep-weekly") return t.prepWeeklyTask;
  if (task.track === "prep-nightly") return t.prepNightlyTask;
  return segmentsText(task, t, language);
}

function TaskCard({ task, t, language, onDone, onPostpone, onUndo, onSkip, onUndoSkip, testLink }: { task: Task; t: PlanLabels; language: Lang; onDone: (o: Outcome | null) => void; onPostpone: () => void; onUndo: () => void; onSkip: () => void; onUndoSkip: () => void; testLink?: { label: string; onClick: () => void } }) {
  const [asking, setAsking] = useState(false);
  const needs = NEEDS_OUTCOME.includes(task.track);
  const labels = task.track === "new" ? t.outcomesNew : t.outcomesReview;
  const done = task.status === "done";
  const pages = task.pages.length && task.track !== "reading" ? t.pages(num(task.pages[0], language), num(task.pages[task.pages.length - 1], language)) : null;
  const sub = task.track === "prep-weekly" || task.track === "prep-nightly" ? segmentsText(task, t, language) : null;
  return (
    <li className="rounded-2xl px-4 py-3" style={{ ...fieldStyle, opacity: done || task.status === "postponed" || task.status === "skipped" ? 0.72 : 1 }} data-hifz-task={task.track} data-hifz-task-status={task.status} {...(task.extra ? { "data-hifz-task-extra": task.extra } : {})}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-snug" style={display}>
            {taskTitle(task, t, language)}
          </p>
          {sub && <p className="mt-0.5 text-[13.5px]" style={muted}>{sub}</p>}
          <p className="mt-0.5 text-[12.5px]" style={muted}>
            {[pages, task.minutes > 0 ? t.minutes(count(task.minutes, "minute", language)) : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        {done && (
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
            <Check size={16} aria-hidden="true" />
            {t.doneMark}
          </span>
        )}
      </div>
      <p className="mt-2 text-[13.5px] leading-[1.75]" style={{ color: "var(--color-text-primary)", opacity: 0.85 }} data-hifz-reason={task.reason}>
        {t.reasons[task.reason](task.reasonArgs?.[0])}
      </p>
      {task.track === "new" && task.status === "pending" && <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.beforeMemorizing}</p>}
      {task.ditharAdjusted && (
        <p className="mt-1 text-[12px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-dithar-adjusted="">
          {t.ditharAmount}
        </p>
      )}
      {done && task.outcome && <p className="mt-1 text-[13px]" style={muted}>{labels[task.outcome]}</p>}
      {done && testLink && task.track === "new" && task.outcome && task.outcome !== "failed" && (
        <button type="button" onClick={testLink.onClick} className="mt-1 min-h-[44px] text-[13.5px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-task-test="">
          {testLink.label}
        </button>
      )}
      {task.status === "postponed" && (
        <p className="mt-1 flex items-center gap-3 text-[13px]" style={muted}>
          {t.postponed}
          <button type="button" onClick={onUndo} className="min-h-[44px] px-2 font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-task-undo="">
            {t.undo}
          </button>
        </p>
      )}
      {task.status === "skipped" && (
        <p className="mt-1 flex items-center gap-3 text-[13px]" style={muted}>
          {t.skipped}
          <button type="button" onClick={onUndoSkip} className="min-h-[44px] shrink-0 px-2 font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-task-undo-skip="">
            {t.undo}
          </button>
        </p>
      )}
      {task.status === "pending" && !asking && (
        <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1">
          <button type="button" onClick={() => (needs ? setAsking(true) : onDone(null))} className="min-h-[44px] flex-1 basis-[45%] rounded-full text-[14.5px] font-bold" style={primaryButton} data-hifz-task-did="">
            {t.did}
          </button>
          {!task.extra && (
            <button type="button" onClick={onPostpone} className="min-h-[44px] rounded-full px-3 text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-task-postpone="">
              {t.postpone}
            </button>
          )}
          <button type="button" onClick={onSkip} className="min-h-[44px] rounded-full px-3 text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-task-skip="">
            {t.skip}
          </button>
        </div>
      )}
      {task.status === "pending" && asking && (
        <div className="mt-3">
          <p className="text-[13.5px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
            {task.track === "new" ? t.outcomeAskNew : t.outcomeAsk}
          </p>
          <div className="mt-2 flex flex-col gap-2">
            {OUTCOMES.map((o) => (
              <button key={o} type="button" onClick={() => onDone(o)} className="min-h-[44px] rounded-xl px-3 text-start text-[14.5px]" style={fieldStyle} data-hifz-outcome={o}>
                {labels[o]}
              </button>
            ))}
            <button type="button" onClick={() => setAsking(false)} className="min-h-[44px] text-[13.5px] font-semibold" style={muted} data-hifz-outcome-cancel="">
              {t.cancel}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Section({ title, sub, children, data }: { title: string; sub?: string; children: ReactNode; data: string }) {
  return (
    <section className="mt-6" data-hifz-section={data}>
      <h2 className="text-[19px] font-bold" style={display}>
        {title}
      </h2>
      {sub && <p className="text-[12.5px]" style={{ color: "var(--color-gold)" }}>{sub}</p>}
      <ul className="mt-2 flex flex-col gap-2.5">{children}</ul>
    </section>
  );
}

function Fold({ q, a, data }: { q: string; a: string; data: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t py-1" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-fold={data}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[44px] w-full items-center gap-2 text-start text-[14.5px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
        <span className="flex-1">{q}</span>
        <ChevronDown size={17} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined, color: "var(--color-gold)" }} />
      </button>
      {open && <p className="pb-2 text-[13.5px] leading-[1.8]" style={muted}>{a}</p>}
    </div>
  );
}

export function HifzPlanScreen({ onBack, onMemorized, onMethods, onTestNew, onDailyCheck }: { onBack: () => void; onMemorized: () => void; onMethods: () => void; onTestNew?: () => void; onDailyCheck?: (place: string) => void }) {
  const tl = hifzTestLabels[useLanguage().language];
  const { language, dir } = useLanguage();
  const t = hifzPlanLabels[language];
  const answers = useMemo(() => loadHifzOnboarding().answers, []);
  const [method] = useState<HifzMethodId | null>(() => loadHifzMethod().current);
  const [mem, setMem] = useState<HifzMemorizedState>(() => loadHifzMemorized());
  const today = dayNumber();
  const [plan, setPlan] = useState<HifzPlanState>(() => {
    const p = loadHifzPlan();
    if (!p.settings || !method) return p;
    const last = lastPlannedMethod(p);
    const noted = last && last !== method ? noteMethodChange(p, last, method, today, clock()) : p;
    // Phase 5: test results not yet passed to the plan (per page; today's plan itself is not rewritten).
    // Pages registered since the plan last opened get their records first, so their results apply too.
    const ranges = loadHifzMemorized().ranges;
    // Phase 6: hesitant recitations from «صلاتك من محفوظك», as signals only (no date, no revision).
    const informed = applyPrayerResults(applyTestResults(syncUnits(noted, ranges, today, method), loadHifzTests(), today, clock()), loadHifzPrayer());
    return saveHifzPlan(ensureDay(informed, ranges, method, today, clock()));
  });
  const [view, setView] = useState<View>(() => (plan.settings ? "day" : "setup"));
  const [editingQ, setEditingQ] = useState<SetupQuestion | null>(null);
  const [saved, setSaved] = useState(false);
  const commit = (next: HifzPlanState) => setPlan(saveHifzPlan(next));
  const replan = (next: HifzPlanState) => {
    commit(method ? replanToday(next, mem.ranges, method, today, clock()) : next);
    setSaved(true);
  };

  useBackDismiss(view === "adjust" || view === "add" || view === "assess" || (view === "proposal" && !!plan.settings && plan.days[String(today)] !== undefined), () => setView(view === "assess" ? "setup" : "day"));

  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const header = (title: string, back: () => void) => (
    <div className="dithar-sticky-header mt-1 flex items-center gap-2">
      <button type="button" onClick={back} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-plan-back="">
        <Back size={19} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={display}>
        {title}
      </h1>
      <div className="h-11 w-11 shrink-0" aria-hidden="true" />
    </div>
  );
  const frame = (title: string, back: () => void, body: ReactNode, data: string) => (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-8" data-hifz-plan={data}>
          {header(title, back)}
          <div className="mx-auto mt-4 flex w-full max-w-md flex-col px-1">{body}</div>
        </div>
      </AppShell>
    </DeviceFrame>
  );

  if (!method) {
    return frame(
      t.title,
      onBack,
      <>
        <p className="text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
          {t.noMethod}
        </p>
        <button type="button" onClick={onMethods} className="mt-4 min-h-[48px] rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-plan-choose-method="">
          {t.chooseMethod}
        </button>
      </>,
      "no-method",
    );
  }
  const methodName = hifzMethods[language][method].name;

  // ——— Setup —————————————————————————————————————————————————————————————————————————————
  if (view === "setup" || view === "assess") {
    const questions = setupQuestions(answers, mem.ranges);
    const d = plan.setupDraft;
    const answered: Record<SetupQuestion, boolean> = { minutes: d.dailyMinutes !== undefined, days: d.newDaysPerWeek !== undefined, target: "targetMonths" in d, order: d.order !== undefined, assess: d.assessmentChoice !== undefined };
    const asking = editingQ ?? questions.find((q) => !answered[q]) ?? null;
    const setDraft = (change: HifzPlanState["setupDraft"]) => {
      commit({ ...plan, setupDraft: { ...plan.setupDraft, ...change } });
      setEditingQ(null);
    };
    const finish = (capacity: number | null, result: AssessmentOutcome | null) => {
      const settings: PlanSettings = settingsFromDraft(plan.setupDraft, answers, mem.ranges);
      let next = startPlan(plan, settings, method, answers, capacity, clock(), mem.ranges);
      if (result) next = { ...next, assessments: [...next.assessments, { at: clock(), ...result }] };
      next = { ...next, cycleDays: next.cycleDays ?? defaultCycle(method) };
      commit(next);
      setView("proposal");
    };
    if (view === "assess") {
      return frame(
        t.title,
        () => setView("setup"),
        <HifzAssessment
          ranges={mem.ranges}
          earlier={plan.assessments.flatMap((a) => [...a.passages, ...(a.known ?? [])])}
          onDone={(r) => finish(r.passages.length ? capacityFromAssessment(r.passages) : null, r)}
          onSkip={() => finish(null, null)}
        />,
        "assess",
      );
    }
    const answerLine = (q: SetupQuestion): string => {
      if (q === "minutes") return t.minutesOpt(num(d.dailyMinutes ?? 0, language));
      if (q === "days") return d.newDaysPerWeek === 7 ? t.daysEvery : t.daysOpt(count(d.newDaysPerWeek ?? 0, "day", language, false));
      if (q === "target") return d.targetMonths ? t.targetYears(d.targetMonths / 12, num(d.targetMonths / 12, language)) : t.targetNone;
      if (q === "order") return d.order?.kind === "backward" ? t.orderBackward : d.order?.kind === "forward" && d.order.surah === 1 && d.order.ayah === 1 ? t.orderForward : d.order?.kind === "forward" ? surahName(d.order.surah, language) : "";
      return d.assessmentChoice === "take" ? t.assessYes : t.assessSkip;
    };
    const qText: Record<SetupQuestion, string> = { minutes: t.qMinutes, days: t.qDays, target: t.qTarget, order: t.qOrder, assess: t.qAssess };
    const hint: Partial<Record<SetupQuestion, string>> = { minutes: t.qMinutesHint, target: t.qTargetHint, assess: t.qAssessHint };
    const [orderSurah, setOrderSurah] = [d.order?.kind === "forward" ? d.order.surah : 0, (s: number) => setDraft({ order: { kind: "forward", surah: s, ayah: 1 } })];
    const record = questions.filter((q) => answered[q] && q !== asking);
    return frame(
      t.title,
      onBack,
      <>
        <p className="text-[14.5px] leading-[1.9]" style={muted}>
          {t.setupIntro}
        </p>
        {record.length > 0 && (
          <ol className="mt-3 flex flex-col" data-hifz-plan-record="">
            {record.map((q) => (
              <li key={q}>
                <button type="button" onClick={() => setEditingQ(q)} className="flex min-h-[48px] w-full flex-col items-start border-b py-2 text-start" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-plan-answer={q}>
                  <span className="text-[12.5px]" style={muted}>{qText[q]}</span>
                  <span className="text-[16.5px] font-bold" style={display}>{answerLine(q)}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {asking ? (
          <div className="mt-6" data-hifz-plan-question={asking}>
            <h2 className="text-[21px] font-bold leading-snug" style={display}>
              {qText[asking]}
            </h2>
            {hint[asking] && <p className="mt-1 text-[13.5px] leading-[1.8]" style={muted}>{hint[asking]}</p>}
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={qText[asking]}>
              {asking === "minutes" && MINUTES.map((m) => <Chip key={m} on={d.dailyMinutes === m} onClick={() => setDraft({ dailyMinutes: m })} data={{ "data-hifz-plan-minutes": String(m) }}>{t.minutesOpt(count(m, "minute", language, false))}</Chip>)}
              {asking === "days" && DAYS.map((n) => <Chip key={n} on={d.newDaysPerWeek === n} onClick={() => setDraft({ newDaysPerWeek: n })} data={{ "data-hifz-plan-days": String(n) }}>{n === 7 ? t.daysEvery : t.daysOpt(count(n, "day", language, false))}</Chip>)}
              {asking === "target" && TARGETS.map((m) => <Chip key={String(m)} on={"targetMonths" in d && d.targetMonths === m} onClick={() => setDraft({ targetMonths: m })} data={{ "data-hifz-plan-target": String(m) }}>{m ? t.targetYears(m / 12, num(m / 12, language)) : t.targetNone}</Chip>)}
              {asking === "order" && (
                <div className="flex w-full flex-col gap-2">
                  <Chip on={d.order?.kind === "backward"} onClick={() => setDraft({ order: { kind: "backward" } })} data={{ "data-hifz-plan-order": "backward" }}>{t.orderBackward}</Chip>
                  <Chip on={d.order?.kind === "forward" && orderSurah === 1} onClick={() => setDraft({ order: { kind: "forward", surah: 1, ayah: 1 } })} data={{ "data-hifz-plan-order": "forward" }}>{t.orderForward}</Chip>
                  <label className="mt-1 flex flex-col gap-1 text-[13.5px]" style={muted}>
                    {t.orderSurah}
                    <select value={orderSurah > 1 ? orderSurah : ""} onChange={(e) => setOrderSurah(Number(e.target.value))} className="min-h-[44px] rounded-xl bg-transparent px-3 text-[15px]" style={fieldStyle} data-hifz-plan-order-surah="">
                      <option value="" disabled>{t.pickSurah}</option>
                      {SURAH_META.slice(1).map((s) => <option key={s.number} value={s.number}>{num(s.number, language)} · {surahName(s.number, language)}</option>)}
                    </select>
                  </label>
                </div>
              )}
              {asking === "assess" && (
                <div className="flex w-full flex-col gap-2">
                  <Chip on={d.assessmentChoice === "take"} onClick={() => setDraft({ assessmentChoice: "take" })} data={{ "data-hifz-plan-assess": "take" }}>{t.assessYes}</Chip>
                  <Chip on={d.assessmentChoice === "skip"} onClick={() => setDraft({ assessmentChoice: "skip" })} data={{ "data-hifz-plan-assess": "skip" }}>{t.assessSkip}</Chip>
                </div>
              )}
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => (d.assessmentChoice === "take" ? setView("assess") : finish(null, null))} className="mt-6 flex min-h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-bold" style={primaryButton} data-hifz-plan-continue="">
            {t.assessNext}
            <Forward size={18} aria-hidden="true" />
          </button>
        )}
      </>,
      "setup",
    );
  }

  const n = planNumbers(plan, mem.ranges, method);
  const s = plan.settings!;
  const ff = method === "five-fortresses";
  const rev = revisionSettings(plan.revision);

  // ——— Proposal ——————————————————————————————————————————————————————————————————————————
  if (view === "proposal") {
    const revision = Math.max(1, Math.min(s.dailyMinutes - Math.round(n.newMinutesAvg), Math.round(n.recentMinutesAvg + n.longMinutesAvg)));
    const amountText = t.amount[amountKey(plan.newAmount)] ?? String(plan.newAmount);
    const begin = () => {
      commit(ensureDay(plan, mem.ranges, method, today, clock()));
      setView("day");
    };
    return frame(
      t.title,
      () => (plan.days[String(today)] ? setView("day") : setView("setup")),
      <>
        <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>{t.methodLine(methodName)}</p>
        <h2 className="mt-1 text-[22px] font-bold" style={display}>{t.proposalTitle}</h2>
        {plan.capacity.source === "assessment" && (
          <p className="mt-2 text-[13.5px] leading-[1.8]" style={muted} data-hifz-plan-capacity="">
            {t.assessResult(count(plan.capacity.minutesPerPage, "minute", language))} {t.assessResultNote}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-3 text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
          {s.newDaysPerWeek === 0 || n.remainingPages < 0.5 ? (
            <p data-hifz-plan-new="none">{t.newNone}</p>
          ) : (
            <div data-hifz-plan-new={plan.newAmount}>
              <p>{t.newLine(amountText, s.newDaysPerWeek === 7 ? t.daysEvery : t.daysOpt(count(s.newDaysPerWeek, "day", language, false)))}</p>
              {plan.newPaused && <p className="text-[13.5px]" style={muted}>{t.newPausedLine}</p>}
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={plan.newAmount <= AMOUNT_STEPS[0]} onClick={() => commit(setAmount(plan, stepBy(plan.newAmount, -1), today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[14px] disabled:opacity-40" style={fieldStyle} data-hifz-plan-less="">{t.less}</button>
                <button type="button" disabled={plan.newAmount >= AMOUNT_STEPS[AMOUNT_STEPS.length - 1]} onClick={() => commit(setAmount(plan, stepBy(plan.newAmount, 1), today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[14px] disabled:opacity-40" style={fieldStyle} data-hifz-plan-more="">{t.more}</button>
              </div>
            </div>
          )}
          <p>{t.revisionLine(count(revision, "minute", language))}</p>
          {n.longPages > 0 && (
            <div data-hifz-plan-cycle={n.cycleFeasible ? "ok" : n.cycleProposal ?? "no-time"}>
              <p>
                {n.cycleNeeded === null ? t.cycleNoTime : ff ? (n.cycleFeasible ? t.ffFarOk : t.ffFarLong(count(n.cycleProposal!, "day", language))) : n.cycleFeasible ? t.cycleOk(count(plan.cycleDays ?? n.cycleTarget, "day", language)) : t.cycleLong(count(n.cycleProposal!, "day", language))}
              </p>
              {!n.cycleFeasible && n.cycleProposal && plan.cycleDays !== n.cycleProposal && (
                <button type="button" onClick={() => commit(acceptCycle(plan, n.cycleProposal!, today, clock()))} className="mt-2 min-h-[44px] w-full rounded-full text-[14.5px] font-bold" style={primaryButton} data-hifz-plan-cycle-accept="">
                  {t.cycleAccept(count(n.cycleProposal, "day", language))}
                </button>
              )}
              {!n.cycleFeasible && (
                <>
                  <p className="mt-2 text-[13px]" style={muted}>{t.cycleOther}</p>
                  <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label={t.cycleLabel}>
                    {CYCLES.map((c) => <Chip key={c} on={plan.cycleDays === c} onClick={() => commit(acceptCycle(plan, c, today, clock()))}>{t.cycleDays(count(c, "day", language, false))}</Chip>)}
                  </div>
                </>
              )}
            </div>
          )}
          {n.completion && (
            <div className="rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-plan-estimate="">
              <p>{t.estimate(duration(n.completion.low, language), duration(n.completion.high, language))}</p>
              <p className="text-[12.5px]" style={muted}>{t.estimateNote}</p>
              {n.target && (
                <div className="mt-2" data-hifz-plan-target-verdict={n.target.verdict}>
                  <p>
                    {n.target.verdict === "comfortable"
                      ? t.targetComfortable(duration(n.target.months, language))
                      : n.target.verdict === "tight"
                        ? t.targetTight(duration(n.target.months, language))
                        : t.targetUnrealistic(duration(n.target.months, language), duration(n.target.suggestMonths!, language))}
                  </p>
                  {n.target.verdict === "unrealistic" && (
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => commit(setSettings(plan, { targetMonths: n.target!.suggestMonths }, today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[13.5px]" style={fieldStyle} data-hifz-plan-target-use="">{t.targetUse(duration(n.target.suggestMonths!, language))}</button>
                      <button type="button" onClick={begin} className="min-h-[44px] flex-1 rounded-full text-[13.5px]" style={fieldStyle} data-hifz-plan-target-keep="">{t.targetKeep}</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <button type="button" onClick={begin} className="mt-6 min-h-[52px] rounded-full text-[16px] font-bold" style={primaryButton} data-hifz-plan-begin="">
          {t.begin}
        </button>
      </>,
      "proposal",
    );
  }

  // ——— Adjust ————————————————————————————————————————————————————————————————————————————
  if (view === "adjust") {
    const newOn = s.newDaysPerWeek > 0 && n.remainingPages >= 0.5;
    const row = (label: string, body: ReactNode, data: string) => (
      <div className="mt-5" data-hifz-adjust={data}>
        <h3 className="text-[16px] font-bold" style={display}>{label}</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={label}>{body}</div>
      </div>
    );
    return frame(
      t.adjustTitle,
      () => setView("day"),
      <>
        {saved && <p className="rounded-xl px-3 py-2 text-[13.5px]" style={{ ...fieldStyle, color: "var(--color-gold)" }} role="status" data-hifz-plan-saved="">{t.saved}</p>}
        {newOn && (
          <>
            {row(
              t.amountLabel,
              <>
                <span className="flex min-h-[44px] items-center px-1 text-[15px] font-bold" style={display} data-hifz-plan-amount={plan.newAmount}>{t.amount[amountKey(plan.newAmount)]}</span>
                <button type="button" disabled={plan.newAmount <= AMOUNT_STEPS[0]} onClick={() => replan(setAmount(plan, stepBy(plan.newAmount, -1), today, clock()))} className="min-h-[44px] rounded-full px-4 text-[14px] disabled:opacity-40" style={fieldStyle} data-hifz-plan-less="">{t.less}</button>
                <button type="button" disabled={plan.newAmount >= AMOUNT_STEPS[AMOUNT_STEPS.length - 1]} onClick={() => replan(setAmount(plan, stepBy(plan.newAmount, 1), today, clock()))} className="min-h-[44px] rounded-full px-4 text-[14px] disabled:opacity-40" style={fieldStyle} data-hifz-plan-more="">{t.more}</button>
              </>,
              "amount",
            )}
            <div className="mt-3">
              {plan.newPaused && <p className="mb-1 text-[13px]" style={muted}>{t.pausedNow}</p>}
              <button type="button" onClick={() => replan(setPaused(plan, !plan.newPaused, today, clock()))} className="min-h-[44px] w-full rounded-full text-[14.5px] font-semibold" style={plan.newPaused ? primaryButton : fieldStyle} data-hifz-plan-pause={plan.newPaused ? "resume" : "pause"}>
                {plan.newPaused ? t.resume : t.pause}
              </button>
            </div>
          </>
        )}
        {row(t.minutesLabel, MINUTES.map((m) => <Chip key={m} on={s.dailyMinutes === m} onClick={() => replan(setSettings(plan, { dailyMinutes: m }, today, clock()))} data={{ "data-hifz-plan-minutes": String(m) }}>{t.minutesOpt(count(m, "minute", language, false))}</Chip>), "minutes")}
        {newOn && row(t.daysLabel, DAYS.map((d) => <Chip key={d} on={s.newDaysPerWeek === d} onClick={() => replan(setSettings(plan, { newDaysPerWeek: d }, today, clock()))}>{d === 7 ? t.daysEvery : t.daysOpt(count(d, "day", language, false))}</Chip>), "days")}
        {newOn && row(t.targetLabel, TARGETS.map((m) => <Chip key={String(m)} on={s.targetMonths === m} onClick={() => replan(setSettings(plan, { targetMonths: m }, today, clock()))}>{m ? t.targetYears(m / 12, num(m / 12, language)) : t.targetNone}</Chip>), "target")}
        {row(t.cycleLabel, CYCLES.map((c) => <Chip key={c} on={plan.cycleDays === c} onClick={() => replan(acceptCycle(plan, c, today, clock()))}>{t.cycleDays(count(c, "day", language, false))}</Chip>), "cycle")}
        <section className="mt-7 border-t pt-4" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-adjust-revision="">
          <h2 className="text-[18px] font-bold" style={display}>{t.revisionTitle}</h2>
          <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.revisionNote}</p>
          {!ff && (
            <>
              {row(t.targetJuzLabel, REVISION_LIMITS.targetJuz.map((j) => <Chip key={j} on={rev.targetJuz === j} onClick={() => replan(setRevision(plan, { targetJuz: j }, today, clock()))} data={{ "data-hifz-plan-target-juz": String(j) }}>{t.targetJuzOpt(j)}</Chip>), "target-juz")}
              <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.targetJuzHint(method === "balanced-review" ? "balanced-review" : "dithar-adaptive")}</p>
            </>
          )}
          {method === "balanced-review" && (
            <>
              {row(t.minRoundLabel, MIN_ROUNDS.map((d) => <Chip key={d} on={rev.minRoundDays === d} onClick={() => replan(setRevision(plan, { minRoundDays: d }, today, clock()))} data={{ "data-hifz-plan-min-round": String(d) }}>{count(d, "day", language, false)}</Chip>), "min-round")}
              <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.minRoundHint}</p>
            </>
          )}
          {ff && (
            <>
              {row(t.ffPipesLabel, [false, true].map((even) => <Chip key={String(even)} on={rev.ffEvenSpread === even} onClick={() => replan(setRevision(plan, { ffEvenSpread: even }, today, clock()))} data={{ "data-hifz-plan-ff-even": String(even) }}>{even ? t.ffPipesEven : t.ffPipesAuthor}</Chip>), "ff-pipes")}
              <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.ffPipesHint}</p>
            </>
          )}
          {row(t.weakShareLabel, WEAK_SHARES.map((x) => <Chip key={x} on={Math.abs(rev.weakShareMax - x) < 1e-9} onClick={() => replan(setRevision(plan, { weakShareMax: x }, today, clock()))} data={{ "data-hifz-plan-weak-share": String(x) }}>{x === 0 ? t.weakShareOff : t.weakShareOpt(num(Math.round(x * 100), language))}</Chip>), "weak-share")}
          <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.weakShareHint(ff)}</p>
          {row(t.checksLabel, [0, 1, 2, 3].map((c) => <Chip key={c} on={rev.checksPerDay === c} onClick={() => commit(setRevision(plan, { checksPerDay: c }, today, clock()))} data={{ "data-hifz-plan-checks": String(c) }}>{c === 0 ? t.checksOff : num(c, language)}</Chip>), "checks")}
          <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{t.checksHint}</p>
        </section>
        <button type="button" onClick={() => { setSaved(false); setView("proposal"); }} className="mt-6 min-h-[48px] rounded-full text-[14.5px] font-semibold" style={fieldStyle} data-hifz-plan-review="">
          {t.proposalTitle}
        </button>
        {newOn && (
          <button type="button" onClick={() => { commit({ ...plan, setupDraft: { ...plan.setupDraft, assessmentChoice: "take" } }); setView("assess"); }} className="mt-2 min-h-[44px] text-[14px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-plan-reassess="">
            {t.reassess}
          </button>
        )}
        <button type="button" onClick={() => { setSaved(false); setView("day"); }} className="mt-4 min-h-[52px] rounded-full text-[16px] font-bold" style={primaryButton} data-hifz-plan-adjust-done="">
          {t.done}
        </button>
      </>,
      "adjust",
    );
  }

  const dayPlan = plan.days[String(today)];
  const tasks = dayPlan?.tasks ?? [];

  // ——— Add a passage to today ————————————————————————————————————————————————————————————
  if (view === "add") {
    // Registered pages not already waiting in, or done in, today's revision.
    const busy = new Set(tasks.filter((x) => (x.status === "pending" || x.status === "done") && NEEDS_OUTCOME.includes(x.track) && x.track !== "new").flatMap((x) => x.pages));
    const pages = [...memorizedByPage(mem.ranges)].filter(([p]) => !busy.has(p)).sort((a, b) => a[0] - b[0]);
    return frame(
      t.addTitle,
      () => setView("day"),
      <>
        <p className="text-[13.5px] leading-[1.8]" style={muted}>{t.addHint}</p>
        {pages.length === 0 ? (
          <p className="mt-4 text-[14px]" style={{ color: "var(--color-text-primary)" }} data-hifz-add-empty="">{t.addEmpty}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2" data-hifz-add-list="">
            {pages.map(([p, e]) => (
              <li key={p}>
                <button type="button" onClick={() => { commit(addToToday(plan, mem.ranges, today, p, clock())); setView("day"); }} className="min-h-[48px] w-full rounded-xl px-3 py-2 text-start text-[14.5px]" style={fieldStyle} data-hifz-add-page={p}>
                  {t.addRow(num(p, language), passageText(e.segments, t, language))}
                </button>
              </li>
            ))}
          </ul>
        )}
      </>,
      "add",
    );
  }

  // ——— The day ——————————————————————————————————————————————————————————————————————————
  const onDone = (id: string, o: Outcome | null) => {
    const r = completeTask(plan, mem, method, today, id, o, clock());
    setMem(r.memorized);
    commit(r.plan);
  };
  const onPostpone = (id: string) => commit(postponeTask(plan, today, id));
  const cards = (ts: Task[]) => ts.map((task) => <TaskCard key={task.id} task={task} t={t} language={language} onDone={(o) => onDone(task.id, o)} onPostpone={() => onPostpone(task.id)} onUndo={() => commit(undoPostpone(plan, today, task.id))} onSkip={() => commit(skipTask(plan, today, task.id, clock()))} onUndoSkip={() => commit(undoSkip(plan, today, task.id))} testLink={onTestNew ? { label: tl.planTestNew, onClick: onTestNew } : undefined} />);
  const plannedMinutes = tasks.filter((x) => x.status !== "postponed" && x.status !== "skipped").reduce((sum, x) => sum + x.minutes, 0);
  // Passages the user added have their own section.
  const by = (...tracks: Track[]) => tasks.filter((x) => tracks.includes(x.track) && x.extra !== "added");
  const added = tasks.filter((x) => x.extra === "added");
  const notes = dayPlan?.notes ?? [];
  const allDone = tasks.some((x) => x.status === "done") && tasks.every((x) => x.status === "done" || x.status === "skipped");
  const returnOffer = notes.includes("long-away") && plan.returnOfferDay !== today && s.newDaysPerWeek > 0 && !plan.newPaused && n.remainingPages >= 0.5;
  const progress = plan.coverage && mem.ranges.length ? coverageProgress(plan.coverage, mem.ranges) : null;
  const heldBack = method === "dithar-adaptive" && notes.includes("recent-unstable") && by("new").length === 0;
  const sec = t.sections;
  const m = method === "balanced-review" ? "balanced-review" : "dithar-adaptive";
  // D11: today's optional short recalls not done yet. Plain links, never counted: done ones simply leave
  // the list, and none are offered when the user chose 0.
  const checks = onDailyCheck && mem.ranges.length ? dailyChecks({ ranges: mem.ranges, plan, today, tests: loadHifzTests() }, revisionSettings(plan.revision).checksPerDay).filter((c) => !c.done) : [];

  return frame(
    t.title,
    onBack,
    <>
      <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>{t.methodLine(methodName)}</p>
      <p className="mt-1 text-[15px] leading-[1.8]" style={{ color: "var(--color-text-primary)" }} data-hifz-day-summary={plannedMinutes}>
        {t.daySummary(count(Math.max(1, plannedMinutes), "minute", language), count(s.dailyMinutes, "minute", language))}
      </p>
      {returnOffer && (
        <div className="mt-3 rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-note="long-away">
          <p className="text-[14px] leading-[1.85]" style={{ color: "var(--color-text-primary)" }}>{t.notes["long-away"]}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => replan(answerReturnOffer(plan, true, today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[14px] font-bold" style={primaryButton} data-hifz-return="yes">{t.returnYes}</button>
            <button type="button" onClick={() => commit(answerReturnOffer(plan, false, today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[14px]" style={fieldStyle} data-hifz-return="no">{t.returnNo}</button>
          </div>
        </div>
      )}
      {notes.filter((x) => x !== "suggest-increase" && x !== "long-away").map((x) => (
        <p key={x} className="mt-2 text-[14px] leading-[1.85]" style={{ color: "var(--color-text-primary)", opacity: 0.88 }} data-hifz-note={x}>
          {t.notes[x]}
          {x === "recent-unstable" && heldBack ? ` ${t.adaptiveHeld}` : ""}
        </p>
      ))}
      {notes.includes("suggest-increase") && plan.increaseOffered && (
        <div className="mt-3 rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-note="suggest-increase">
          <p className="text-[14px] leading-[1.85]" style={{ color: "var(--color-text-primary)" }}>{t.notes["suggest-increase"]}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => replan(setAmount(plan, stepBy(plan.newAmount, 1), today, clock()))} className="min-h-[44px] flex-1 rounded-full text-[14px] font-bold" style={primaryButton} data-hifz-increase="yes">{t.increaseYes}</button>
            <button type="button" onClick={() => commit({ ...plan, increaseOffered: false })} className="min-h-[44px] flex-1 rounded-full text-[14px]" style={fieldStyle} data-hifz-increase="no">{t.increaseNo}</button>
          </div>
        </div>
      )}
      {plan.decreaseOffered && (
        <div className="mt-3 rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-note="suggest-decrease">
          <p className="text-[14px] leading-[1.85]" style={{ color: "var(--color-text-primary)" }}>{tl.planDecrease}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => replan({ ...setAmount(plan, stepBy(plan.newAmount, -1), today, clock()), decreaseOffered: false })} className="min-h-[44px] flex-1 rounded-full text-[14px] font-bold" style={primaryButton} data-hifz-decrease="yes">{tl.planDecreaseYes}</button>
            <button type="button" onClick={() => commit({ ...plan, decreaseOffered: false, decreaseDeclinedAt: clock() })} className="min-h-[44px] flex-1 rounded-full text-[14px]" style={fieldStyle} data-hifz-decrease="no">{tl.planDecreaseNo}</button>
          </div>
        </div>
      )}
      {allDone && <p className="mt-4 text-[16px] font-bold" style={{ ...display, color: "var(--color-gold)" }} data-hifz-all-done="">{t.allDone}</p>}

      {ff ? (
        <>
          {by("new").length > 0 && <Section title={t.ffSections.new} data="new">{cards(by("new"))}</Section>}
          {by("near").length > 0 && <Section title={t.ffSections.near} data="near">{cards(by("near"))}</Section>}
          {by("far").length > 0 && <Section title={t.ffSections.far} data="far">{cards(by("far"))}</Section>}
          {by("prep-weekly", "prep-nightly").length > 0 && <Section title={t.ffSections.prep} data="prep">{cards(by("prep-weekly", "prep-nightly"))}</Section>}
          {by("weak").length > 0 && <Section title={t.weakTitle} sub={t.weakFfSub} data="weak">{cards(by("weak"))}</Section>}
          {by("reading", "listening").length > 0 && <Section title={t.ffSections.reading} data="reading">{cards(by("reading", "listening"))}</Section>}
        </>
      ) : (
        <>
          {by("new").length > 0 && <Section title={sec.new.title} sub={sec.new.sub(m)} data="new">{cards(by("new"))}</Section>}
          {mem.ranges.length > 0 && (
            <Section title={sec.recent.title} sub={sec.recent.sub(m)} data="recent">
              {by("recent").length > 0 ? cards(by("recent")) : <li className="text-[13.5px]" style={muted} data-hifz-no-recent="">{t.noRecent}</li>}
            </Section>
          )}
          {by("weak").length > 0 && <Section title={t.weakTitle} sub={t.weakSub} data="weak">{cards(by("weak"))}</Section>}
          {by("old").length > 0 && <Section title={sec.old.title} sub={sec.old.sub(m)} data="old">{cards(by("old"))}</Section>}
        </>
      )}
      {added.length > 0 && <Section title={t.addedTitle} data="added">{cards(added)}</Section>}
      {mem.ranges.length > 0 && (
        <button type="button" onClick={() => setView("add")} className="mt-4 min-h-[44px] self-start text-[14px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-add-open="">
          + {t.addOpen}
        </button>
      )}

      {progress && progress.totalPages > 0 && (
        <section className="mt-6 rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-coverage="" data-hifz-coverage-bookmark={progress.bookmarkPage ?? ""}>
          <h2 className="text-[16px] font-bold" style={display}>
            {t.coverageTitle} <span className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>· {t.coverageRound(num(progress.round, language))}</span>
          </h2>
          {progress.bookmarkPage !== null && <p className="mt-1 text-[13.5px]" style={{ color: "var(--color-text-primary)" }}>{t.coverageBookmark(num(progress.bookmarkPage, language), num(progress.bookmarkJuz ?? 1, language))}</p>}
          {progress.catchUpPages.length > 0 && <p className="mt-1 text-[13px]" style={muted}>{t.coverageCatchUp}</p>}
          <p className="mt-1 text-[13px]" style={muted} data-hifz-coverage-pages={`${progress.fullyCoveredPages}/${progress.totalPages}`}>{t.coveragePages(num(progress.fullyCoveredPages, language), num(progress.totalPages, language))}</p>
          {progress.finishedRounds > 0 && <p className="mt-1 text-[13px]" style={muted}>{t.coverageFinished(num(progress.finishedRounds, language))}</p>}
          <p className="mt-1 text-[12.5px] leading-[1.7]" style={muted}>{ff ? t.coverageFf : method === "balanced-review" ? t.coverageBalanced : t.coverageAdaptive}</p>
        </section>
      )}

      {/* D11: last, after everything the plan asks of the day. */}
      {checks.length > 0 && onDailyCheck && (
        <Section title={t.checksTitle} sub={t.checksSub} data="daily-checks">
          {checks.map(({ passage: p }) => (
            <li key={placeKey(p)} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
              <button type="button" onClick={() => onDailyCheck(placeKey(p))} className="flex min-h-[48px] w-full items-center gap-3 py-2 text-start text-[15px]" style={{ color: "var(--color-text-primary)" }} data-hifz-daily-check={placeKey(p)}>
                <span className="min-w-0 flex-1">{t.checkRow(surahName(p.surah, language), num(p.from, language), num(p.to, language))}</span>
                {dir === "rtl" ? <ChevronLeft size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" /> : <ChevronRight size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
              </button>
            </li>
          ))}
        </Section>
      )}

      <p className="mt-6 text-[12.5px] leading-[1.8]" style={muted}>{t.selfNote}</p>
      <div className="mt-3">
        <Fold q={t.whyMissed} a={t.whyMissedBody} data="missed" />
        <Fold q={t.whatPostpone} a={t.whatPostponeBody} data="postpone" />
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <button type="button" onClick={() => setView("adjust")} className="min-h-[48px] rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-plan-adjust="">{t.adjust}</button>
        <button type="button" onClick={onMemorized} className="min-h-[48px] rounded-full text-[15px] font-semibold" style={fieldStyle} data-hifz-plan-map="">{t.map}</button>
      </div>
    </>,
    "day",
  );
}
