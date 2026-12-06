// «اختبر محفوظك» (Phase 5, 2026-12-04): optional memorization tests. Direction «الصفحة المغطّاة»: one
// passage at a time; its place is held by a covered page showing only the reference; «أظهر النص»
// uncovers the verified text in that same frame (instantly, nothing moves near the text). The user
// rates their own recall with five fixed responses, may note where they struggled, and continues,
// skips or ends at any time without penalty.
//
// Selection, storage and the link to «خطتي» are in lib/hifzTests.ts. The text is the app's own Tanzil
// text (lib/quranText.ts), read at display time; nothing here types, stores or changes Qur'an text.
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import "./hifzTests.css";
import { useLanguage } from "../theme/LanguageContext";
import { useBackDismiss } from "../lib/backOverlays";
import { hifzTestLabels, passages as passagesText } from "../data/hifzTestLabels";
import type { TestLabels } from "../data/hifzTestLabels";
import { loadHifzMemorized } from "../lib/hifzMemorized";
import { dayNumber, loadHifzPlan, saveHifzPlan } from "../lib/hifzPlanModel";
import { syncUnits } from "../lib/hifzPlanEngine";
import { loadHifzMethod } from "../lib/hifzMethod";
import {
  TEST_KINDS,
  TEST_RESPONSES,
  WEAK_SPOTS,
  afterNewPassages,
  allPassages,
  answerItem,
  applyTestResults,
  drawAnother,
  editObservation,
  endSession,
  isRegistered,
  loadHifzTests,
  progress,
  recordObservation,
  removeObservation,
  revealItem,
  saveHifzTests,
  setPrefs,
  skipItem,
  startDailyCheck,
  startSession,
  suggestion,
} from "../lib/hifzTests";
import type { HifzTestsState, Observation, TestItem, TestKind, TestPrefs, TestResponse, TestSession, WeakSpot } from "../lib/hifzTests";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";
import { passageCues } from "../lib/hifzTestCues";
import type { Lang } from "../lib/hifzMemorizedFormat";

type TextModule = typeof import("../lib/quranText");
type View = "home" | "run" | "done" | "history";
/** Read when an action happens (handlers), never as render input. */
const clock = () => Date.now();

const display: CSSProperties = { fontFamily: "var(--font-display)", color: "var(--color-text-primary)" };
const muted: CSSProperties = { color: "var(--color-text-muted)" };
const quiet: CSSProperties = { boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-muted)" };

function dateText(day: number, language: Lang): string {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(day * 86_400_000));
}
/** «·» beside Arabic-Indic digits reads as a zero (٠), so Arabic lines use «،». */
const sep = (language: Lang) => (language === "ar" ? "، " : " · ");
const refText = (it: { surah: number; from: number; to: number }, language: Lang) => `${surahName(it.surah, language)} ${num(it.from, language)}${it.to !== it.from ? `–${num(it.to, language)}` : ""}`;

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

/** Thirty-odd verse numbers at most; wraps, read right to left in order. */
function VersePicker({ from, to, sel, onChange, t, language }: { from: number; to: number; sel: { a: number; b: number } | null; onChange: (s: { a: number; b: number } | null) => void; t: TestLabels; language: Lang }) {
  const lo = sel ? Math.min(sel.a, sel.b) : null;
  const hi = sel ? Math.max(sel.a, sel.b) : null;
  const tap = (v: number) => {
    if (!sel || sel.a !== sel.b) onChange({ a: v, b: v });
    else onChange({ a: sel.a, b: v });
  };
  return (
    <div>
      <p className="text-[13px] leading-[1.7]" style={muted}>
        {t.versesPick}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={t.versesPick} data-hifz-test-verses="">
        <button type="button" aria-pressed={sel === null} onClick={() => onChange(null)} className="min-h-[44px] rounded-full px-3 text-[13.5px]" style={sel === null ? primaryButton : fieldStyle} data-hifz-test-verse="all">
          {t.wholePassage}
        </button>
        {Array.from({ length: to - from + 1 }, (_, k) => from + k).map((v) => {
          const on = lo !== null && hi !== null && v >= lo && v <= hi;
          return (
            <button key={v} type="button" aria-pressed={on} onClick={() => tap(v)} className="h-11 min-w-11 rounded-full px-2 text-[14px] tabular-nums" style={on ? primaryButton : fieldStyle} data-hifz-test-verse={v}>
              {num(v, language)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SpotChips({ spots, onToggle, t }: { spots: WeakSpot[]; onToggle: (s: WeakSpot) => void; t: TestLabels }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.weakToggle}>
      {WEAK_SPOTS.map((s) => (
        <button key={s} type="button" aria-pressed={spots.includes(s)} onClick={() => onToggle(s)} className="min-h-[44px] rounded-full px-3.5 text-[13.5px]" style={spots.includes(s) ? primaryButton : fieldStyle} data-hifz-test-spot={s}>
          {t.spots[s]}
        </button>
      ))}
    </div>
  );
}

const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** One passage: reference → covered page → reveal → five responses → optional details → save. */
function PassageRun({ session, item, index, total, t, language, text, onReveal, onSave, onSkip, onEnd }: {
  session: TestSession;
  item: TestItem;
  index: number;
  total: number;
  t: TestLabels;
  language: Lang;
  text: { mod: TextModule | null; failed: boolean };
  onReveal: () => void;
  onSave: (r: TestResponse, details: { sel: { a: number; b: number } | null; spots: WeakSpot[]; note: string }) => void;
  onSkip: () => void;
  onEnd: () => void;
}) {
  const [response, setResponse] = useState<TestResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [spots, setSpots] = useState<WeakSpot[]>([]);
  const [sel, setSel] = useState<{ a: number; b: number } | null>(null);
  const [note, setNote] = useState("");
  const textRef = useRef<HTMLDivElement>(null);
  const revealed = item.revealed;
  useEffect(() => {
    if (revealed) textRef.current?.focus({ preventScroll: true });
  }, [revealed]);
  const random = session.kind === "random";
  const last = index + 1 >= total && !random;
  const verses = Array.from({ length: item.to - item.from + 1 }, (_, k) => item.from + k);
  // Where to start and where to stop, from the same verified text; never the ending verse number.
  const cues = useMemo(() => (text.mod ? passageCues(text.mod.verseForSharing, item.surah, item.from, item.to) : null), [text.mod, item.surah, item.from, item.to]);

  return (
    <section data-hifz-test-item={item.id} data-hifz-test-state={revealed ? "revealed" : "covered"}>
      <p className="flex items-baseline justify-between gap-3 text-[13px] font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-test-eyebrow="">
        <span>{t.kinds[session.kind].name}</span>
        {!random && total > 1 && <span className="shrink-0 tabular-nums">{t.of(num(index + 1, language), num(total, language))}</span>}
      </p>
      <h2 className="mt-3 text-center text-[26px] font-bold leading-snug" style={display} data-hifz-test-ref={`${item.surah}:${item.from}-${item.to}`}>
        {t.surah(surahName(item.surah, language))}
      </h2>
      <p className="mt-1 text-center text-[16px]" style={{ ...display, opacity: 0.9 }}>
        {t.startAt(num(item.from, language))}
      </p>
      <p className="mt-1 text-center text-[12.5px]" style={muted}>
        {t.page(num(item.page, language))}
        <br />
        {t.reasons[item.reason]}
      </p>

      <div className="dithar-hifz-page mt-4" data-state={revealed ? "revealed" : "covered"} data-hifz-test-page="">
        {!revealed ? (
          <>
            {text.failed || (text.mod && !cues) ? (
              <p className="text-[14px] leading-[1.8]" style={muted} data-hifz-test-cues="error">
                {t.textError}
              </p>
            ) : !cues ? (
              <p className="text-[14px]" style={muted} data-hifz-test-cues="loading">
                {t.loading}
              </p>
            ) : (
              <div className="flex w-full flex-col items-center gap-1" data-hifz-test-cues="shown">
                <p dir="rtl" lang="ar" className="dithar-hifz-cue" data-hifz-test-opening="">
                  {cues.opening.join(" ")} …
                </p>
                <p className="mt-1 text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
                  {t.stopAt}
                </p>
                <p dir="rtl" lang="ar" className="dithar-hifz-cue" data-hifz-test-ending="" data-hifz-test-ending-verses={cues.ending.length}>
                  …{" "}
                  {cues.ending.map((g, k) => (
                    <span key={k}>
                      {k > 0 && (
                        <>
                          <span role="img" aria-label={t.verseBreak} className="dithar-hifz-cue-break" data-hifz-test-verse-break="" />{" "}
                        </>
                      )}
                      {g.join(" ")}
                      {k < cues.ending.length - 1 ? " " : ""}
                    </span>
                  ))}
                </p>
                {cues.ending.length > 1 && (
                  <p className="max-w-[17rem] text-[12.5px] leading-[1.7]" style={muted} data-hifz-test-break-note="">
                    {t.verseBreakNote}
                  </p>
                )}
              </div>
            )}
            <p className="max-w-[17rem] text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
              {t.covered}
            </p>
            <button type="button" onClick={onReveal} className="min-h-[52px] rounded-full px-8 text-[16px] font-bold" style={primaryButton} data-hifz-test-reveal="">
              {t.reveal}
            </button>
          </>
        ) : text.failed ? (
          <p className="text-[14px] leading-[1.8]" style={muted} data-hifz-test-text="error">
            {t.textError}
          </p>
        ) : !text.mod ? (
          <p className="text-[14px]" style={muted} data-hifz-test-text="loading">
            {t.loading}
          </p>
        ) : (
          <div ref={textRef} tabIndex={-1} dir="rtl" lang="ar" className="dithar-hifz-text outline-none" data-hifz-test-text="shown">
            {verses.map((a) => (
              <span key={a} data-hifz-test-ayah={a}>
                {text.mod!.verseForSharing(item.surah, a)}
                <span className="dithar-hifz-ayah-no" aria-label={`${a}`}>
                  ({num(a, "ar")})
                </span>{" "}
              </span>
            ))}
          </div>
        )}
      </div>
      {revealed && (
        <p className="mt-1.5 text-[11.5px]" style={muted}>
          {t.source}
        </p>
      )}

      {revealed && !text.failed && (
        <>
          <h3 className="mt-5 text-[18px] font-bold" style={display} id={`ask-${item.id}`}>
            {t.ask}
          </h3>
          <div className="mt-2 flex flex-col gap-2" role="radiogroup" aria-labelledby={`ask-${item.id}`}>
            {TEST_RESPONSES.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={response === r} onClick={() => setResponse(r)} className="flex min-h-[50px] items-center gap-2.5 rounded-2xl px-4 text-start text-[15px]" style={{ ...fieldStyle, boxShadow: response === r ? "inset 0 0 0 2px var(--color-gold)" : fieldStyle.boxShadow, background: response === r ? "rgba(var(--color-gold-rgb), 0.14)" : undefined, fontWeight: response === r ? 700 : 500 }} data-hifz-test-response={r}>
                <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: response === r ? "var(--color-gold)" : "transparent" }}>
                  {response === r && <Check size={13} strokeWidth={3} style={{ color: "var(--color-gold-on-primary)" }} />}
                </span>
                <span className="flex-1">{t.responses[r]}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 border-t pt-1" style={{ borderColor: "var(--color-gold-soft)" }}>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[48px] w-full items-center gap-2 text-start text-[14.5px] font-semibold" style={{ color: "var(--color-text-primary)" }} data-hifz-test-weak-toggle="">
              <span className="flex-1">{t.weakToggle}</span>
              <ChevronDown size={17} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined, color: "var(--color-gold)" }} />
            </button>
            {open && (
              <div className="flex flex-col gap-4 pb-2" data-hifz-test-weak="">
                <SpotChips spots={spots} onToggle={(s) => setSpots((l) => toggleIn(l, s))} t={t} />
                {item.to > item.from && <VersePicker from={item.from} to={item.to} sel={sel} onChange={setSel} t={t} language={language} />}
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13.5px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.noteLabel}
                  </span>
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder={t.notePlaceholder} className="resize-none rounded-xl bg-transparent px-3 py-2 text-[14.5px]" style={fieldStyle} data-hifz-test-note="" />
                </label>
              </div>
            )}
          </div>
        </>
      )}

      {revealed && response && (
        <div className="dithar-hifz-savebar">
          <button type="button" onClick={() => onSave(response, { sel, spots, note })} className="min-h-[52px] w-full rounded-full text-[16px] font-bold" style={primaryButton} data-hifz-test-save="">
            {last ? t.saveLast : t.save}
          </button>
        </div>
      )}

      <div className="mt-5 flex gap-3">
        <button type="button" onClick={onSkip} className="min-h-[48px] flex-1 rounded-full px-3 text-[14px] font-semibold" style={quiet} data-hifz-test-skip="">
          {random ? t.another : t.skip}
        </button>
        <button type="button" onClick={onEnd} className="min-h-[48px] flex-1 rounded-full px-3 text-[14px] font-semibold" style={quiet} data-hifz-test-end="">
          {t.end}
        </button>
      </div>
      <p className="mt-2 text-center text-[12px] leading-[1.7]" style={muted}>
        {t.endNote}
      </p>
    </section>
  );
}

function ObservationRow({ o, item, t, language, onSave, onRemove }: { o: Observation; item: TestItem | undefined; t: TestLabels; language: Lang; onSave: (input: { from: number; to: number; spots: WeakSpot[]; note: string }) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [spots, setSpots] = useState<WeakSpot[]>(o.spots);
  const [note, setNote] = useState(o.note ?? "");
  const whole = item && o.from === item.from && o.to === item.to;
  const [sel, setSel] = useState<{ a: number; b: number } | null>(whole ? null : { a: o.from, b: o.to });
  const places = [whole ? t.wholePassage : t.chosenVerses(num(o.from, language), num(o.to, language)), ...o.spots.map((s) => t.spots[s])];
  if (!editing)
    return (
      <div className="mt-1.5 rounded-xl px-3 py-2 text-[13px] leading-[1.75]" style={fieldStyle} data-hifz-test-observation={o.id}>
        <p>
          <span style={muted}>{t.weakPlaces}: </span>
          {places.join(language === "ar" ? "، " : ", ")}
        </p>
        {o.note && (
          <p>
            <span style={muted}>{t.yourNote}: </span>
            {o.note}
          </p>
        )}
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing(true)} className="flex min-h-[44px] items-center gap-1 px-1 font-semibold" style={{ color: "var(--color-gold)" }} data-hifz-test-observation-edit="">
            <PencilLine size={14} aria-hidden="true" />
            {t.edit}
          </button>
          {!confirm ? (
            <button type="button" onClick={() => setConfirm(true)} className="min-h-[44px] px-1 font-semibold" style={muted} data-hifz-test-observation-remove="">
              {t.remove}
            </button>
          ) : (
            <>
              <button type="button" onClick={onRemove} className="min-h-[44px] px-1 font-bold" style={{ color: "var(--color-text-primary)" }} data-hifz-test-observation-remove-confirm="">
                {t.removeConfirm}
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="min-h-[44px] px-1" style={muted}>
                {t.cancel}
              </button>
            </>
          )}
        </div>
      </div>
    );
  const from = item?.from ?? o.from;
  const to = item?.to ?? o.to;
  return (
    <div className="mt-1.5 flex flex-col gap-3 rounded-xl px-3 py-3" style={fieldStyle} data-hifz-test-observation-editor={o.id}>
      <SpotChips spots={spots} onToggle={(s) => setSpots((l) => toggleIn(l, s))} t={t} />
      {to > from && <VersePicker from={from} to={to} sel={sel} onChange={setSel} t={t} language={language} />}
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} aria-label={t.noteLabel} placeholder={t.notePlaceholder} className="resize-none rounded-xl bg-transparent px-3 py-2 text-[14px]" style={fieldStyle} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            onSave({ from: sel ? Math.min(sel.a, sel.b) : from, to: sel ? Math.max(sel.a, sel.b) : to, spots, note });
            setEditing(false);
          }}
          className="min-h-[44px] flex-1 rounded-full text-[14px] font-bold"
          style={primaryButton}
          data-hifz-test-observation-save=""
        >
          {t.saveEdit}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="min-h-[44px] flex-1 rounded-full text-[14px]" style={quiet}>
          {t.cancel}
        </button>
      </div>
    </div>
  );
}

function Switch({ on, label, onChange, data }: { on: boolean; label: string; onChange: (v: boolean) => void; data: string }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
      <span className="flex-1 text-[14.5px]" style={{ color: "var(--color-text-primary)" }}>
        {label}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="relative h-7 w-12 shrink-0 rounded-full after:absolute after:-inset-2" style={{ background: on ? "var(--color-primary)" : "transparent", boxShadow: on ? "none" : "inset 0 0 0 1.5px var(--color-gold-soft)" }} {...{ [data]: on ? "on" : "off" }}>
        <span aria-hidden="true" className="absolute top-1 h-5 w-5 rounded-full transition-[inset-inline-start] motion-reduce:transition-none" style={{ insetInlineStart: on ? "calc(100% - 1.5rem)" : "0.25rem", background: on ? "var(--color-gold-on-primary)" : "var(--color-gold-soft)" }} />
      </button>
    </div>
  );
}

export function HifzTestsScreen({ onBack, onMemorized, initialKind = null, initialPlace = null }: { onBack: () => void; onMemorized: () => void; initialKind?: TestKind | null; initialPlace?: string | null }) {
  const { language, dir } = useLanguage();
  const t = hifzTestLabels[language];
  const today = dayNumber();
  const [ranges] = useState(() => loadHifzMemorized().ranges);
  const [tests, setTests] = useState<HifzTestsState>(() => loadHifzTests());
  const [view, setView] = useState<View>("home");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [doneCount, setDoneCount] = useState(0);
  const text = useQuranText();
  const plan = useMemo(() => loadHifzPlan(), []);
  const commit = (next: HifzTestsState) => setTests(saveHifzTests(next));
  const ctx = { ranges, plan, today };

  const session = tests.sessions.find((s) => s.id === sessionId) ?? null;
  const current = session?.items.find((i) => i.status === "pending") ?? null;

  const start = (kind: TestKind, place: string | null = null) => {
    // A daily check (D11) opens on the passage chosen in «خطتي».
    const r = kind === "daily-check" && place ? startDailyCheck(tests, place, ctx, clock()) : startSession(tests, kind, ctx, clock());
    // Never a passage that is not fully registered (selection guarantees it; checked once more here).
    if (!r.session || !r.session.items.every((i) => isRegistered(ranges, i))) return;
    commit(r.tests);
    setSessionId(r.session.id);
    setView("run");
  };
  // Opened from «خطتي» after memorizing: straight into that test (only if there is something to test).
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialKind) return;
    started.current = true;
    start(initialKind, initialPlace);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (next: HifzTestsState) => {
    const ended = sessionId ? endSession(next, sessionId, clock()) : next;
    commit(ended);
    const s = ended.sessions.find((x) => x.id === sessionId);
    setDoneCount(s ? s.items.filter((i) => i.status === "completed").length : 0);
    setView("done");
  };
  // Passes new results to the plan (per page; today's plan is left as it is).
  const informPlan = (next: HifzTestsState) => {
    const p = loadHifzPlan();
    const method = loadHifzMethod().current;
    // Pages registered since the plan last opened get their records first, so their results apply too.
    if (p.settings && method) saveHifzPlan(applyTestResults(syncUnits(p, ranges, today, method), next, today, clock()));
  };

  useBackDismiss(view !== "home", () => (view === "run" && session ? finish(tests) : setView("home")));

  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const frame = (title: string, back: () => void, body: ReactNode, data: string) => (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-8" data-hifz-tests={data}>
          <div className="dithar-sticky-header mt-1 flex items-center gap-2">
            <button type="button" onClick={back} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-tests-back="">
              <Back size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={display}>
              {title}
            </h1>
            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>
          <div className="mx-auto mt-4 flex w-full max-w-md flex-col px-1">{body}</div>
        </div>
      </AppShell>
    </DeviceFrame>
  );

  // ——— A test in progress ————————————————————————————————————————————————————————————————
  if (view === "run" && session && current) {
    const answerable = session.items.filter((i) => i.status !== "skipped" || session.kind !== "random");
    const index = answerable.findIndex((i) => i.id === current.id);
    return frame(
      t.title,
      () => finish(tests),
      <PassageRun
        key={current.id}
        session={session}
        item={current}
        index={index}
        total={answerable.length}
        t={t}
        language={language}
        text={text}
        onReveal={() => commit(revealItem(tests, session.id, current.id))}
        onSave={(r, d) => {
          const now = clock();
          let next = answerItem(tests, session.id, current.id, r, now);
          if (d.spots.length || d.note.trim()) next = recordObservation(next, session.id, current.id, { from: d.sel ? Math.min(d.sel.a, d.sel.b) : current.from, to: d.sel ? Math.max(d.sel.a, d.sel.b) : current.to, spots: d.spots, note: d.note }, now);
          informPlan(next);
          const more = next.sessions.find((s) => s.id === session.id)?.items.some((i) => i.status === "pending");
          if (session.kind === "random" || !more) finish(next);
          else commit(next);
        }}
        onSkip={() => {
          let next = skipItem(tests, session.id, current.id, clock());
          if (session.kind === "random") next = drawAnother(next, session.id, ctx, clock());
          const more = next.sessions.find((s) => s.id === session.id)?.items.some((i) => i.status === "pending");
          if (more) commit(next);
          else finish(next);
        }}
        onEnd={() => finish(tests)}
      />,
      "run",
    );
  }

  // ——— Finished ————————————————————————————————————————————————————————————————————————————
  if (view === "done" || (view === "run" && !current)) {
    return frame(
      t.title,
      () => setView("home"),
      <section data-hifz-tests-done={doneCount}>
        <h2 className="text-[22px] font-bold" style={display}>
          {t.doneTitle}
        </h2>
        <p className="mt-2 text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
          {doneCount > 0 ? t.doneBody(passagesText(doneCount, language)) : t.doneNone}
        </p>
        {doneCount > 0 && (
          <p className="mt-2 text-[13px] leading-[1.8]" style={muted}>
            {t.donePlan}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2">
          {initialKind && (
            <button type="button" onClick={onBack} className="min-h-[50px] rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-tests-to-plan="">
              {t.backToPlan}
            </button>
          )}
          <button type="button" onClick={() => setView("history")} className="min-h-[50px] rounded-full text-[15px] font-bold" style={initialKind ? fieldStyle : primaryButton} data-hifz-tests-to-history="">
            {t.historyLink}
          </button>
          <button type="button" onClick={() => setView("home")} className="min-h-[50px] rounded-full text-[15px] font-semibold" style={fieldStyle} data-hifz-tests-again="">
            {t.again}
          </button>
        </div>
      </section>,
      "done",
    );
  }

  // ——— History and progress ————————————————————————————————————————————————————————————————
  if (view === "history") {
    const pr = progress(tests);
    const changes = pr.places.filter((p) => p.results.length >= 2 && p.first !== p.latest);
    const recent = [...tests.sessions].reverse().filter((s) => s.items.some((i) => i.status !== "pending")).slice(0, 20);
    const placeRow = (p: (typeof pr.places)[number]) => (
      <li key={p.key} className="border-b py-2.5" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-test-place={p.key}>
        <p className="text-[16px] font-bold" style={display}>
          {refText(p, language)}
        </p>
        <p className="text-[13px] leading-[1.7]" style={muted}>
          {p.results.slice(-3).map((r) => t.responses[r.response]).join(sep(language))}
        </p>
      </li>
    );
    const group = (title: string, list: typeof pr.places, data: string) => (
      <section className="mt-6" data-hifz-test-group={data}>
        <h2 className="text-[18px] font-bold" style={display}>
          {title}
        </h2>
        {list.length ? <ul className="mt-1">{list.map(placeRow)}</ul> : <p className="mt-1 text-[13.5px]" style={muted}>{t.noneYet}</p>}
      </section>
    );
    return frame(
      t.historyTitle,
      () => setView("home"),
      <>
        <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
          {t.reported}
        </p>
        {pr.completedCount === 0 ? (
          <p className="mt-2 text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }} data-hifz-test-history-empty="">
            {t.historyEmpty}
          </p>
        ) : (
          <>
            <p className="mt-1 text-[14.5px]" style={{ color: "var(--color-text-primary)" }} data-hifz-test-counts={`${pr.testedCount}/${pr.completedCount}`}>
              {t.testedLine(num(pr.testedCount, language), num(pr.completedCount, language))}
            </p>
            {group(t.attentionTitle, pr.attention, "attention")}
            {group(t.confidentTitle, pr.confident, "confident")}
            {changes.length > 0 && (
              <section className="mt-6" data-hifz-test-group="changes">
                <h2 className="text-[18px] font-bold" style={display}>
                  {t.changesTitle}
                </h2>
                <ul className="mt-1">
                  {changes.map((p) => (
                    <li key={p.key} className="border-b py-2.5" style={{ borderColor: "var(--color-gold-soft)" }}>
                      <p className="text-[16px] font-bold" style={display}>
                        {refText(p, language)}
                      </p>
                      <p className="text-[13px] leading-[1.7]" style={muted}>
                        {t.change(t.responses[p.first], t.responses[p.latest])}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        {recent.length > 0 && (
          <section className="mt-6" data-hifz-test-group="recent">
            <h2 className="text-[18px] font-bold" style={display}>
              {t.recentTitle}
            </h2>
            <ul className="mt-1">
              {recent.map((s) => (
                <li key={s.id} className="border-b py-3" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-test-session={s.kind}>
                  <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
                    {dateText(s.day, language)}
                    {sep(language)}
                    {t.kinds[s.kind].name}
                    {s.endedEarly ? `${sep(language)}${t.endedEarly}` : ""}
                  </p>
                  {s.items
                    .filter((i) => i.status !== "pending")
                    .map((i) => {
                      const o = i.observationId ? tests.observations.find((x) => x.id === i.observationId && !x.removedAt) : undefined;
                      return (
                        <div key={i.id} className="mt-1.5" data-hifz-test-history-item={i.status}>
                          <p className="text-[15px]" style={{ color: "var(--color-text-primary)" }}>
                            <span style={display}>{refText(i, language)}</span>
                            <span style={muted}> — {i.status === "completed" && i.response ? t.responses[i.response] : i.revealed ? t.skippedRevealed : t.skipped}</span>
                          </p>
                          {o && (
                            <ObservationRow
                              o={o}
                              item={i}
                              t={t}
                              language={language}
                              onSave={(input) => {
                                const next = editObservation(tests, o.id, input, clock());
                                commit(next);
                              }}
                              onRemove={() => commit(removeObservation(tests, o.id, clock()))}
                            />
                          )}
                        </div>
                      );
                    })}
                </li>
              ))}
            </ul>
          </section>
        )}
      </>,
      "history",
    );
  }

  // ——— Home: the five kinds, a quiet suggestion, history and preferences ————————————————————
  const has = allPassages(ranges).length > 0;
  const hasNew = afterNewPassages({ ranges, tests, plan, today }).length > 0;
  const sug = suggestion(tests, ranges, plan, today);
  const setPref = (change: Partial<TestPrefs>) => commit(setPrefs(tests, change, clock()));
  return frame(
    t.title,
    onBack,
    <>
      <p className="text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-primary)", opacity: 0.88 }}>
        {t.intro}
      </p>
      {!has ? (
        <div className="mt-5" data-hifz-tests-empty="">
          <p className="text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
            {t.empty}
          </p>
          <button type="button" onClick={onMemorized} className="mt-4 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-tests-to-memorized="">
            {t.toMemorized}
          </button>
        </div>
      ) : (
        <>
          {sug && (
            <button type="button" onClick={() => start(sug)} className="mt-4 flex min-h-[52px] w-full items-center gap-2 rounded-2xl px-4 py-2 text-start text-[14.5px] leading-[1.8]" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-tests-suggestion={sug}>
              <span className="flex-1">{t.suggest[sug]}</span>
              <Forward size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
            </button>
          )}
          <ul className="mt-4" data-hifz-tests-kinds="">
            {/* The daily check (D11) is started from «خطتي», one passage at a time. */}
            {TEST_KINDS.filter((k) => k !== "daily-check").map((k) => {
              const off = k === "after-new" && !hasNew;
              return (
                <li key={k} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
                  <button type="button" disabled={off} onClick={() => start(k)} className="flex min-h-[64px] w-full items-center gap-3 py-3 text-start disabled:cursor-default" data-hifz-tests-kind={k}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] font-bold leading-snug" style={{ ...display, opacity: off ? 0.55 : 1 }}>
                        {t.kinds[k].name}
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-[1.7]" style={muted}>
                        {off ? t.noNew : t.kinds[k].desc}
                      </span>
                    </span>
                    {!off && <Forward size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <button type="button" onClick={() => setView("history")} className="mt-5 flex min-h-[52px] w-full items-center gap-2 rounded-full px-5 text-[15px] font-semibold" style={fieldStyle} data-hifz-tests-history="">
        <span className="flex-1 text-start">{t.historyLink}</span>
        <Forward size={17} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
      </button>
      <section className="mt-7" data-hifz-tests-prefs="">
        <h2 className="text-[17px] font-bold" style={display}>
          {t.prefsTitle}
        </h2>
        <Switch on={tests.prefs.suggestions} label={t.prefsSuggest} onChange={(v) => setPref({ suggestions: v })} data="data-hifz-tests-pref-suggestions" />
        {tests.prefs.suggestions && (
          <>
            <Switch on={tests.prefs.weekly} label={t.prefsWeekly} onChange={(v) => setPref({ weekly: v })} data="data-hifz-tests-pref-weekly" />
            <Switch on={tests.prefs.monthly} label={t.prefsMonthly} onChange={(v) => setPref({ monthly: v })} data="data-hifz-tests-pref-monthly" />
          </>
        )}
        <p className="mt-2 text-[12.5px] leading-[1.7]" style={muted}>
          {t.prefsNote}
        </p>
      </section>
    </>,
    "home",
  );
}
