// «محفوظي» (Phase 3, 2026-12-04): registering what is already memorized, and the Qur'an map.
//
// Views, one at a time, each with Back (header and system): the overview (summary, add, the map by
// juz' or by surah) → a juz' (its surahs) → a surah (its registered passages and its gaps) → edit
// a passage; and «أضف» from any of them. Everything saves at once (lib/hifzMemorized.ts); an
// unfinished addition is kept as a draft and offered again on return.
//
// What Phase 1 already said is used, not asked again: «أبدأ من الصفر» is confirmed with one tap,
// and juz'/surahs named earlier are offered as a one-tap addition. Statuses are the user's own
// description — nothing here tests or verifies memorization, and opening a passage changes nothing.
import { useLayoutEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { useLanguage } from "../theme/LanguageContext";
import { hifzMemorizedLabels, hifzStatusLabels } from "../data/hifzMemorizedLabels";
import { useBackDismiss } from "../lib/backOverlays";
import { JUZ_STARTS, SURAH_META } from "../lib/quranMeta";
import { confirmStartingFromZero, juzSegments, loadHifzMemorized, pagesSegments, rangePlace, surahSegment } from "../lib/hifzMemorized";
import type { HifzMemorizedState } from "../lib/hifzMemorized";
import { juzPages, juzSummary, mainStatus, pageRuns, pageSummary, runsFor, surahSummary } from "../lib/hifzMapModel";
import type { PlaceSummary, Run } from "../lib/hifzMapModel";
import { loadHifzOnboarding } from "../lib/hifzOnboarding";
import { suggestFromAnswers } from "../lib/hifzMemorizedSuggest";
import { HifzMemorizedAdd } from "./HifzMemorizedAdd";
import { emptyDraft, loadAddDraft, saveAddDraft } from "../lib/hifzAddDraft";
import type { AddDraft } from "../lib/hifzAddDraft";
import { HifzRangeEdit } from "./HifzRangeEdit";
import { PageLeaf, RunsBar, StatusKey, StatusSwatch } from "./hifzMemorizedUi";
import { fieldStyle, num, primaryButton, surahName } from "../lib/hifzMemorizedFormat";
import type { Lang } from "../lib/hifzMemorizedFormat";

type View = { kind: "surah"; n: number } | { kind: "juz"; n: number } | { kind: "page"; n: number } | { kind: "add" } | { kind: "edit"; id: string };

/**
 * Where the user was, kept in App's memory (never stored) while the Mushaf is open from here, so
 * coming back lands on the same juz', surah or page, on the same tab and at the same scroll.
 */
export type HifzMapMemory = { stack: View[]; tab: "juz" | "surah"; scrollTop: number };

/** The scroll position of the screen (the device frame's screen in the browser, else the window). */
const scrollBox = () => document.querySelector<HTMLElement>(".device-screen");
const readScroll = () => scrollBox()?.scrollTop || window.scrollY || 0;

/** Distinct Mushaf pages touched by the registered verses. */
function pagesTouched(state: HifzMemorizedState): number {
  const pages = new Set<number>();
  for (const r of state.ranges) {
    const p = rangePlace(r.surah, r.from, r.to);
    for (let i = p.pageFrom; i <= p.pageTo; i++) pages.add(i);
  }
  return pages.size;
}

/** More than one status among the registered verses. */
const isMixed = (s: PlaceSummary) => Object.values(s.byStatus).filter((n) => n > 0).length > 1;

/** One-line text for a place's coverage: «كاملة · جيد», «١٢ من ٢٨٦ آية», or «—». */
function coverageText(s: PlaceSummary, language: Lang, wholeWord: string): string {
  const t = hifzMemorizedLabels[language];
  if (s.state === "none") return t.none;
  const main = mainStatus(s.byStatus);
  const status = isMixed(s) ? t.mixed : main ? hifzStatusLabels[language][main].label : "";
  if (s.state === "whole") return `${wholeWord} · ${status}`;
  return `${t.partOf(num(s.memorized, language), num(s.total, language))} · ${status}`;
}

/** A page's state in words, under its leaf: «—», «جيد», «جيد · جزئية», «حالات مختلفة · جزئية». */
const pageStateText = (s: PlaceSummary, language: Lang): string => pageStateLines(s, language).join(" · ");
/** The same words for under a narrow leaf: the status, then «جزئية» on its own line. */
function pageStateLines(s: PlaceSummary, language: Lang): string[] {
  const t = hifzMemorizedLabels[language];
  if (s.state === "none") return [t.none];
  const main = mainStatus(s.byStatus);
  const status = isMixed(s) ? t.mixed : main ? hifzStatusLabels[language][main].label : "";
  return s.state === "whole" ? [status] : [status, t.partial];
}

export function HifzMemorizedScreen({
  onBack,
  onOpenQuran,
  resume = null,
}: {
  onBack: () => void;
  /** Opens the Mushaf at a verse to look at it; `memory` is handed back as `resume` on return. */
  onOpenQuran?: (at: { surah: number; ayah: number }, memory: HifzMapMemory) => void;
  resume?: HifzMapMemory | null;
}) {
  const { language, dir } = useLanguage();
  const t = hifzMemorizedLabels[language];
  const sl = hifzStatusLabels[language];
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;

  const [state, setState] = useState<HifzMemorizedState>(() => loadHifzMemorized());
  const [stack, setStack] = useState<View[]>(() => resume?.stack ?? []);
  const [draft, setDraftState] = useState<AddDraft | null>(() => loadAddDraft());
  const [tab, setTab] = useState<"juz" | "surah">(() => resume?.tab ?? "juz");
  // Back from the Mushaf: the same scroll as when it was opened.
  const [arrival] = useState(resume);
  useLayoutEffect(() => {
    if (!arrival) return;
    const box = scrollBox();
    if (box) box.scrollTop = arrival.scrollTop;
    else window.scrollTo?.(0, arrival.scrollTop);
  }, [arrival]);
  const openMushaf = onOpenQuran ? (surah: number, ayah: number) => onOpenQuran({ surah, ayah }, { stack, tab, scrollTop: readScroll() }) : null;
  const [flash, setFlash] = useState<string | null>(null);
  const answers = useMemo(() => loadHifzOnboarding().answers, []);
  const suggestion = useMemo(() => suggestFromAnswers(answers), [answers]);

  const view = stack[stack.length - 1] ?? null;
  const push = (v: View) => {
    setFlash(null);
    setStack((s) => [...s, v]);
    window.scrollTo?.(0, 0);
    document.querySelector(".device-screen")?.scrollTo?.(0, 0);
  };
  const pop = () => setStack((s) => s.slice(0, -1));
  useBackDismiss(stack.length > 0, pop);

  const setDraft = (d: AddDraft | null) => {
    setDraftState(d);
    saveAddDraft(d);
  };
  const startAdd = (over: Partial<AddDraft> = {}) => {
    setDraft(emptyDraft(over));
    push({ kind: "add" });
  };

  const header = (
    <div className="mt-1 flex items-center gap-2">
      <button type="button" onClick={view ? pop : onBack} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-memorized-back="">
        <Back size={19} strokeWidth={1.8} aria-hidden="true" />
      </button>
      <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {t.title}
      </h1>
      <div className="h-11 w-11 shrink-0" aria-hidden="true" />
    </div>
  );

  /**
   * One stretch of a surah or a page: a registered passage (edit it, or open it in the Mushaf) or a
   * gap (register it). A passage may run past the stretch shown (a page shows only its own part).
   */
  const passageRow = (r: Run, withSurah: boolean) => {
    const rec = r.status ? state.ranges.find((x) => x.surah === r.surah && x.from <= r.from && x.to >= r.from) : null;
    const place = rangePlace(r.surah, r.from, r.to);
    const verses = t.ayahs(num(r.from, language), num(r.to, language));
    const what = withSurah ? `${surahName(r.surah, language)} · ${verses}` : verses;
    const where = t.pages(num(place.pageFrom, language), num(place.pageTo, language));
    return (
      <li key={`${r.surah}:${r.from}`}>
        {rec ? (
          <div className="flex items-center gap-1 border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
            <button type="button" onClick={() => push({ kind: "edit", id: rec.id })} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2 text-start" data-hifz-range={rec.id} data-status={rec.status}>
              <StatusSwatch status={rec.status} size={14} />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                  {what}
                </span>
                <span className="block text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
                  {sl[rec.status].label} · {where}
                  {rec.note ? ` · ${rec.note}` : ""}
                </span>
              </span>
              <Forward size={16} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
            </button>
            {openMushaf && (
              <button type="button" onClick={() => openMushaf(r.surah, r.from)} aria-label={t.openPassageInMushaf(`${surahName(r.surah, language)} ${verses}`)} title={t.openInMushaf} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ color: "var(--color-gold)", boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }} data-hifz-open-passage={`${r.surah}:${r.from}`}>
                <BookOpen size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex min-h-[56px] items-center gap-3 border-b py-2" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-gap={withSurah ? `${r.surah}:${r.from}-${r.to}` : `${r.from}-${r.to}`}>
            <StatusSwatch status={null} size={14} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-muted)" }}>
                {what}
              </span>
              <span className="block text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
                {sl.none.label} · {where}
              </span>
            </span>
            <button type="button" onClick={() => startAdd({ unit: "ayahs", surah: r.surah, from: String(r.from), to: String(r.to), step: "place" })} className="min-h-[44px] rounded-full px-3 text-[13.5px] font-bold" style={{ color: "var(--color-gold)", boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }} data-hifz-gap-add="">
              {t.gapAdd}
            </button>
          </div>
        )}
      </li>
    );
  };

  let body: React.ReactNode;
  if (view?.kind === "add" && draft) {
    body = (
      <HifzMemorizedAdd
        state={state}
        draft={draft}
        onDraft={setDraft}
        onCancel={() => {
          setDraft(null);
          pop();
        }}
        onSaved={(s, added, already) => {
          setState(s);
          setDraft(null);
          pop();
          setFlash(added === 0 ? t.nothingNew : `${t.added(t.verses(added, num(added, language)))}${already ? ` ${t.addedAlready(t.verses(already, num(already, language)))}` : ""}`);
        }}
      />
    );
  } else if (view?.kind === "edit") {
    const range = state.ranges.find((r) => r.id === view.id);
    body = range ? (
      <HifzRangeEdit
        state={state}
        range={range}
        onDone={(s) => {
          if (s !== state) setFlash(t.saved);
          setState(s);
          pop();
        }}
      />
    ) : null;
  } else if (view?.kind === "surah") {
    const n = view.n;
    const summary = surahSummary(state.ranges, n);
    const runs = runsFor(state.ranges, surahSegment(n));
    body = (
      <section data-hifz-surah={n}>
        <h2 className="text-[24px] font-bold leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
          {t.surah(surahName(n, language))}
        </h2>
        <p className="text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-surah-coverage={summary.state}>
          {coverageText(summary, language, t.whole)}
        </p>
        <div className="mt-3">
          <RunsBar runs={runs} height={14} label={coverageText(summary, language, t.whole)} />
        </div>
        <ul className="mt-4 flex flex-col">{runs.map((r) => passageRow(r, false))}</ul>
        <StatusKey language={language} />
      </section>
    );
  } else if (view?.kind === "page") {
    const p = view.n;
    const summary = pageSummary(state.ranges, p);
    const runs = pageRuns(state.ranges, p);
    const segs = pagesSegments(p, p);
    const text = pageStateText(summary, language);
    body = (
      <section data-hifz-page-view={p}>
        <h2 className="text-[24px] font-bold leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
          {t.page(num(p, language))}
        </h2>
        {/* Each on its own line: numbers side by side across a «·» would be reordered in Arabic. */}
        <p className="text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-page-verses="">
          {segs.map((s) => `${surahName(s.surah, language)}: ${t.ayahs(num(s.from, language), num(s.to, language))}`).join(language === "ar" ? "، " : ", ")}
        </p>
        <p className="text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-page-coverage={summary.state}>
          {summary.state === "none" ? sl.none.label : summary.state === "whole" ? `${t.pageWhole} · ${text}` : `${t.partOf(num(summary.memorized, language), num(summary.total, language))} · ${text}`}
        </p>
        <div className="mt-3">
          <RunsBar runs={runs} height={14} label={t.pageLeaf(num(p, language), text)} />
        </div>
        <h3 className="mt-5 text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }}>
          {t.onPage}
        </h3>
        <ul className="mt-1 flex flex-col">{runs.map((r) => passageRow(r, true))}</ul>
        {openMushaf && segs.length > 0 && (
          <>
            <button type="button" onClick={() => openMushaf(segs[0].surah, segs[0].from)} className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-open-page={p}>
              <BookOpen size={17} aria-hidden="true" /> {t.openPageInMushaf}
            </button>
            <p className="mt-2 text-center text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
              {t.mushafKeepsPosition}
            </p>
          </>
        )}
        <StatusKey language={language} />
      </section>
    );
  } else if (view?.kind === "juz") {
    const j = view.n;
    const summary = juzSummary(state.ranges, j);
    const segs = juzSegments(j);
    body = (
      <section data-hifz-juz={j}>
        <h2 className="text-[24px] font-bold leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
          {t.juz(num(j, language))}
        </h2>
        <p className="text-[13.5px]" style={{ color: "var(--color-text-muted)" }} data-hifz-juz-coverage={summary.state}>
          {coverageText(summary, language, t.juzWhole)}
        </p>
        <div className="mt-3">
          <RunsBar runs={runsFor(state.ranges, segs)} height={14} label={coverageText(summary, language, t.juzWhole)} />
        </div>
        <h3 className="mt-5 text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }}>
          {t.pagesInJuz}
        </h3>
        <ul className="mt-2 grid grid-cols-4 gap-x-2 gap-y-3" data-hifz-pages={j}>
          {juzPages(j).map((p) => {
            const s = pageSummary(state.ranges, p);
            const text = pageStateText(s, language);
            return (
              <li key={p}>
                <button type="button" onClick={() => push({ kind: "page", n: p })} aria-label={t.pageLeaf(num(p, language), s.state === "none" ? sl.none.label : text)} className="flex w-full flex-col items-center gap-1 rounded-lg pb-1" data-hifz-page={p} data-state={s.state}>
                  <PageLeaf runs={pageRuns(state.ranges, p)} />
                  <span aria-hidden="true" className="text-[13px] font-bold leading-none" style={{ color: "var(--color-text-primary)" }}>
                    {num(p, language)}
                  </span>
                  <span aria-hidden="true" className="flex flex-col items-center text-center text-[11.5px] leading-[1.25]" style={{ color: "var(--color-text-muted)" }} data-hifz-page-state={text}>
                    {pageStateLines(s, language).map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <h3 className="mt-5 text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }}>
          {t.surahsInJuz}
        </h3>
        <ul className="mt-1 flex flex-col">
          {segs.map((seg) => {
            const s = summaryOf(state, seg);
            const partOfSurah = !(seg.from === 1 && seg.to === SURAH_META[seg.surah - 1].ayahCount);
            return (
              <li key={seg.surah}>
                <button type="button" onClick={() => push({ kind: "surah", n: seg.surah })} className="flex min-h-[56px] w-full items-center gap-3 border-b py-2 text-start" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-juz-surah={seg.surah} data-state={s.state}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                      {surahName(seg.surah, language)}
                      {partOfSurah && <span className="text-[12.5px]" style={{ fontFamily: "inherit", color: "var(--color-text-muted)" }}> ({t.ayahs(num(seg.from, language), num(seg.to, language))})</span>}
                    </span>
                    <span className="mt-1 block">
                      <RunsBar runs={runsFor(state.ranges, [seg])} height={6} />
                    </span>
                    <span className="mt-1 block text-[12.5px]" style={{ color: "var(--color-text-muted)" }}>
                      {coverageText(s, language, t.whole)}
                    </span>
                  </span>
                  <Forward size={16} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        {summary.state !== "whole" && (
          <button type="button" onClick={() => startAdd({ unit: "juz", juz: [j], step: "details" })} className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-add-juz={j}>
            <Plus size={17} aria-hidden="true" /> {t.addJuz}
          </button>
        )}
        <StatusKey language={language} />
      </section>
    );
  } else {
    const empty = state.ranges.length === 0;
    const verses = state.ranges.reduce((n, r) => n + r.to - r.from + 1, 0);
    const isNew = answers.situation === "new";
    body = (
      <section data-hifz-memorized-overview="">
        <p className="mt-3 text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-muted)" }}>
          {t.intro}
        </p>

        {flash && (
          <p role="status" className="mt-3 rounded-2xl px-4 py-3 text-[14px] leading-relaxed" style={{ background: "rgba(var(--color-gold-rgb), 0.16)", boxShadow: "inset 0 0 0 1px rgba(var(--color-gold-rgb), 0.45)", color: "var(--color-text-primary)" }} data-hifz-flash="">
            {flash}
          </p>
        )}

        {draft && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl px-4 py-3" style={fieldStyle} data-hifz-draft="">
            <span className="min-w-0 flex-1 text-[14px]">{t.draftTitle}</span>
            <button type="button" onClick={() => push({ kind: "add" })} className="min-h-[40px] rounded-full px-3 text-[13.5px] font-bold" style={primaryButton} data-hifz-draft-resume="">
              {t.draftResume}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="min-h-[40px] px-2 text-[13px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-draft-discard="">
              {t.draftDiscard}
            </button>
          </div>
        )}

        {empty && isNew && state.startingFromZeroAt === null && (
          <div className="mt-4 rounded-2xl px-4 py-4" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-zero="">
            <p className="text-[17px] leading-[1.7]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {t.zeroAsk}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button type="button" onClick={() => setState(confirmStartingFromZero(state))} className="min-h-[48px] rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-zero-yes="">
                {t.zeroYes}
              </button>
              <button type="button" onClick={() => startAdd()} className="min-h-[48px] rounded-full text-[15px] font-semibold" style={fieldStyle} data-hifz-zero-no="">
                {t.zeroNo}
              </button>
            </div>
          </div>
        )}
        {empty && state.startingFromZeroAt !== null && (
          <p className="mt-4 rounded-2xl px-4 py-4 text-[15px] leading-[1.8]" style={{ background: "color-mix(in srgb, var(--color-surface) 84%, var(--color-gold))", color: "var(--color-text-primary)" }} data-hifz-zero-done="">
            {t.zeroDone}
          </p>
        )}

        {empty && !isNew && suggestion && (
          <div className="mt-4 rounded-2xl px-4 py-4" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-suggest="">
            <p className="text-[13px] font-semibold" style={{ color: "var(--color-gold)" }}>
              {t.suggestTitle}
            </p>
            <p className="mt-1 text-[14px] leading-relaxed" style={{ color: "var(--color-text-primary)" }}>
              {t.suggestBody}
            </p>
            <p className="mt-2 text-[16px] leading-[1.8]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {[...suggestion.juz.map((j) => t.juz(num(j, language))), ...suggestion.surahs.map((s) => surahName(s, language))].join(language === "ar" ? "، " : ", ")}
            </p>
            <button type="button" onClick={() => startAdd({ unit: "suggested", juz: suggestion.juz, surahs: suggestion.surahs, step: "details" })} className="mt-3 min-h-[48px] w-full rounded-full text-[15px] font-bold" style={primaryButton} data-hifz-suggest-add="">
              {t.addSuggested}
            </button>
          </div>
        )}

        {!empty && (
          <p className="mt-4 text-[18px] leading-[1.6]" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }} data-hifz-summary="">
            {t.verses(verses, num(verses, language))}
            <span className="block text-[13px]" style={{ fontFamily: "inherit", color: "var(--color-text-muted)" }}>
              {t.aboutPages(num(pagesTouched(state), language))}
            </span>
          </p>
        )}

        <button type="button" onClick={() => startAdd()} className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold" style={empty && (suggestion || isNew) ? fieldStyle : primaryButton} data-hifz-add-open="">
          <Plus size={17} aria-hidden="true" /> {empty ? t.add : t.addMore}
        </button>

        <h2 className="mt-8 text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
          {t.mapTitle}
        </h2>
        <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
          {t.selfNote}
        </p>
        <div role="tablist" className="mt-2 grid grid-cols-2 gap-1 rounded-full p-1" style={fieldStyle}>
          {(["juz", "surah"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="min-h-[40px] rounded-full text-[14px] font-bold" style={tab === k ? primaryButton : { color: "var(--color-text-primary)" }} data-hifz-map-tab={k}>
              {k === "juz" ? t.byJuz : t.bySurah}
            </button>
          ))}
        </div>

        {tab === "juz" ? (
          <ul className="mt-3 grid grid-cols-3 gap-2" data-hifz-map="juz">
            {JUZ_STARTS.map((_, i) => {
              const j = i + 1;
              const s = juzSummary(state.ranges, j);
              const main = mainStatus(s.byStatus);
              const amount = s.state === "none" ? t.none : s.state === "whole" ? t.juzWhole : t.percent(num(Math.max(1, Math.floor((s.memorized / s.total) * 100)), language));
              const statusWord = isMixed(s) ? t.mixed : main ? sl[main].label : null;
              const text = statusWord ? `${amount} · ${statusWord}` : amount;
              return (
                <li key={j}>
                  <button type="button" onClick={() => push({ kind: "juz", n: j })} aria-label={`${t.juz(num(j, language))}: ${text}`} className="flex min-h-[76px] w-full flex-col items-start justify-between gap-1.5 rounded-2xl px-2.5 py-2 text-start" style={{ boxShadow: s.state === "none" ? "inset 0 0 0 1px var(--color-gold-soft)" : "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-map-juz={j} data-state={s.state}>
                    <span className="text-[17px] font-bold leading-none" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                      {num(j, language)}
                    </span>
                    <RunsBar runs={runsFor(state.ranges, juzSegments(j))} height={7} />
                    <span className="w-full text-[11px] leading-tight" style={{ color: "var(--color-text-muted)" }}>
                      {amount}
                      {statusWord && <span className="block">{statusWord}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="mt-2 flex flex-col" data-hifz-map="surah">
            {SURAH_META.map((m) => {
              const s = surahSummary(state.ranges, m.number);
              const text = coverageText(s, language, t.whole);
              return (
                <li key={m.number}>
                  <button type="button" onClick={() => push({ kind: "surah", n: m.number })} aria-label={`${surahName(m.number, language)}: ${text}`} className="flex min-h-[52px] w-full items-center gap-3 border-b py-1.5 text-start" style={{ borderColor: "var(--color-gold-soft)" }} data-hifz-map-surah={m.number} data-state={s.state}>
                    <span className="w-7 shrink-0 text-center text-[12px]" style={{ color: "var(--color-text-muted)" }}>
                      {num(m.number, language)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] leading-snug" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                        {surahName(m.number, language)}
                      </span>
                      <span className="block truncate text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                        {text}
                      </span>
                    </span>
                    <span className="w-[32%] shrink-0">
                      <RunsBar runs={runsFor(state.ranges, surahSegment(m.number))} height={7} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <StatusKey language={language} />
      </section>
    );
  }

  return (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-8" data-hifz-memorized={view?.kind ?? "overview"}>
          {header}
          <div className="mx-auto mt-3 w-full max-w-md">{body}</div>
        </div>
      </AppShell>
    </DeviceFrame>
  );
}

function summaryOf(state: HifzMemorizedState, seg: { surah: number; from: number; to: number }): PlaceSummary {
  const runs = runsFor(state.ranges, [seg]);
  const byStatus = { new: 0, consolidating: 0, good: 0, "needs-review": 0 };
  let memorized = 0;
  for (const r of runs)
    if (r.status) {
      byStatus[r.status] += r.to - r.from + 1;
      memorized += r.to - r.from + 1;
    }
  const total = seg.to - seg.from + 1;
  return { total, memorized, byStatus, state: memorized === 0 ? "none" : memorized === total ? "whole" : "partial" };
}
