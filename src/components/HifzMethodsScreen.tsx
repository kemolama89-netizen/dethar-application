// «الحفظ والمراجعة», Phase 2 (2026-12-04): choosing a method (data/hifzMethods.ts).
// The list: three quiet sections — name, author or «من تصميم دِثار», one sentence, «قد تناسبك إن…» —
// each wholly tappable. A method's own page: its parts (for the Five Fortresses, the author's five
// concentric circles, with the list below as the real control), how they connect, the author's own
// figures folded under «كما وردت عند المؤلف» with page numbers, a short «ما سيبنيه دِثار لاحقًا», the
// source, and «أختار هذه الطريقة» → an inline confirmation with «ليس الآن». Nothing is preselected;
// leaving at any step is fine. The choice is saved apart from the Phase 1 answers (lib/hifzMethod.ts).
import { useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { useLanguage } from "../theme/LanguageContext";
import { hifzLabels } from "../data/hifzLabels";
import { HIFZ_METHOD_IDS, hifzMethods } from "../data/hifzMethods";
import type { HifzMethod, HifzMethodId, MethodPartId } from "../data/hifzMethods";
import { chooseHifzMethod, loadHifzMethod } from "../lib/hifzMethod";
import type { HifzMethodState } from "../lib/hifzMethod";
import { useBackDismiss } from "../lib/backOverlays";
import { arabicDigits } from "../lib/quranMeta";

type Lang = "ar" | "en";
const num = (n: number, language: Lang) => (language === "ar" ? arabicDigits(n) : String(n));

const display = { fontFamily: "var(--font-display)", color: "var(--color-text-primary)" } as const;

/** «من تصميم دِثار» is set as a tag, never like a scholar's or an institution's attribution. */
function Byline({ method }: { method: HifzMethod }) {
  if (method.origin === "dithar") {
    return (
      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold)", color: "var(--color-gold)" }} data-hifz-method-origin="dithar">
        {method.byline}
      </span>
    );
  }
  return (
    <span className="text-[14px] font-semibold" style={{ color: "var(--color-text-muted)" }} data-hifz-method-origin="scholarly">
      {method.byline}
    </span>
  );
}

/** The author's own figure: five circles inside one another, resting on one base — outermost
 *  continuous reading, innermost new memorization. Illustrative; the list below is the control. */
function FortressFigure({ order, open, label }: { order: MethodPartId[]; open: MethodPartId | null; label: string }) {
  const W = 300;
  const base = 196;
  const radii = [96, 78, 60, 42, 25];
  return (
    <svg viewBox={`0 0 ${W} 200`} className="mx-auto block w-full max-w-[300px]" role="img" aria-label={label} data-hifz-fortress-figure="">
      {radii.map((r, i) => {
        const on = open === order[i];
        return (
          <circle
            key={order[i]}
            cx={W / 2}
            cy={base - r}
            r={r}
            fill={on ? "rgba(var(--color-gold-rgb), 0.22)" : i === radii.length - 1 ? "rgba(var(--color-gold-rgb), 0.10)" : "var(--color-surface)"}
            stroke="var(--color-gold)"
            strokeWidth={on ? 2.2 : 1.1}
            data-hifz-ring={order[i]}
            data-on={on ? "" : undefined}
          />
        );
      })}
    </svg>
  );
}

function MethodPage({ method, state, onChose, language }: { method: HifzMethod; state: HifzMethodState; onChose: (s: HifzMethodState) => void; language: Lang }) {
  const t = hifzLabels[language];
  const [open, setOpen] = useState<MethodPartId | null>(null);
  const [confirming, setConfirming] = useState(false);
  const isCurrent = state.current === method.id;
  const quotes = method.parts.filter((p) => p.quotes?.length);

  return (
    <div className="flex flex-col" data-hifz-method-page={method.id}>
      <h2 className="text-[26px] font-bold leading-snug" style={display}>
        {method.name}
      </h2>
      <div className="mt-1">
        <Byline method={method} />
      </div>
      <p className="mt-3 text-[15px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
        {method.summary}
      </p>
      {method.originNote && (
        <p className="mt-3 border-s-2 ps-3 text-[13.5px] leading-[1.8]" style={{ borderColor: "var(--color-gold)", color: "var(--color-text-muted)" }} data-hifz-method-origin-note="">
          {method.originNote}
        </p>
      )}

      {method.id === "five-fortresses" && (
        <div className="mt-5">
          <FortressFigure order={method.parts.map((p) => p.id)} open={open} label={t.figureLabel} />
        </div>
      )}

      <h3 className="mt-5 text-[17px] font-bold" style={display}>
        {method.partsTitle}
      </h3>
      <ol className="mt-1 flex flex-col" data-hifz-method-parts="">
        {method.parts.map((part, i) => {
          const expanded = open === part.id;
          return (
            <li key={part.id} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
              <button type="button" onClick={() => setOpen(expanded ? null : part.id)} aria-expanded={expanded} className="flex min-h-[52px] w-full items-center gap-3 py-2.5 text-start" data-hifz-method-part={part.id}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold" style={{ boxShadow: "inset 0 0 0 1.2px var(--color-gold)", color: "var(--color-gold)", background: expanded ? "rgba(var(--color-gold-rgb), 0.18)" : "transparent" }} aria-hidden="true">
                  {num(i + 1, language)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] leading-snug" style={display}>
                    {part.name}
                  </span>
                  {part.alias && (
                    <span className="block text-[12.5px] leading-snug" style={{ color: "var(--color-text-muted)" }}>
                      {part.alias}
                    </span>
                  )}
                </span>
                <ChevronDown size={17} strokeWidth={1.8} className="shrink-0 transition-transform" style={{ color: "var(--color-gold)", transform: expanded ? "rotate(180deg)" : undefined }} aria-hidden="true" />
              </button>
              {expanded && (
                <p className="pb-3 ps-10 text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }} data-hifz-method-explain={part.id}>
                  {part.explain}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <h3 className="mt-5 text-[17px] font-bold" style={display}>
        {t.howRelate}
      </h3>
      <p className="mt-1 text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
        {method.relation}
      </p>

      {quotes.length > 0 && (
        <details className="mt-4 rounded-2xl px-4 py-1" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }} data-hifz-method-quotes="">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-bold" style={{ color: "var(--color-text-primary)" }}>
            {t.fromAuthor}
            <ChevronDown size={17} strokeWidth={1.8} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
          </summary>
          <p className="pb-2 text-[13px] leading-[1.8]" style={{ color: "var(--color-text-muted)" }}>
            {t.fromAuthorNote}
          </p>
          {quotes.map((part) => (
            <div key={part.id} className="border-t py-3" style={{ borderColor: "var(--color-gold-soft)" }}>
              <p className="text-[13px] font-bold" style={{ color: "var(--color-gold)" }}>
                {part.name}
              </p>
              {part.quotes!.map((q) => (
                <blockquote key={q.quote} dir="rtl" lang="ar" className="mt-1.5 text-[14px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
                  «{q.quote}» <span className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>({t.page(num(q.page, language))})</span>
                </blockquote>
              ))}
            </div>
          ))}
          {method.relationQuote && (
            <div className="border-t py-3" style={{ borderColor: "var(--color-gold-soft)" }}>
              <p className="text-[13px] font-bold" style={{ color: "var(--color-gold)" }}>
                {t.howRelate}
              </p>
              <blockquote dir="rtl" lang="ar" className="mt-1.5 text-[14px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
                «{method.relationQuote.quote}» <span className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>({t.page(num(method.relationQuote.page, language))})</span>
              </blockquote>
            </div>
          )}
          {method.dayQuote && (
            <div className="border-t py-3" style={{ borderColor: "var(--color-gold-soft)" }}>
              <p className="text-[13px] font-bold" style={{ color: "var(--color-gold)" }}>
                {t.dayExample}
              </p>
              <blockquote dir="rtl" lang="ar" className="mt-1.5 text-[14px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
                «{method.dayQuote.quote}» <span className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>({t.page(num(method.dayQuote.page, language))})</span>
              </blockquote>
            </div>
          )}
        </details>
      )}

      <div className="mt-5 rounded-2xl px-4 py-3" style={{ border: "1px dashed var(--color-gold-soft)" }} data-hifz-method-later="">
        <p className="text-[13px] font-bold" style={{ color: "var(--color-text-muted)" }}>
          {t.laterTitle}
        </p>
        <p className="mt-1 text-[14px] leading-[1.8]" style={{ color: "var(--color-text-primary)" }}>
          {method.later}
        </p>
      </div>

      {method.source && (
        <div className="mt-4 text-[13px] leading-[1.8]" style={{ color: "var(--color-text-muted)" }} data-hifz-method-source="">
          <p className="font-bold">{t.sourceTitle}</p>
          <p dir="rtl" lang="ar" style={{ color: "var(--color-text-primary)" }}>
            «{method.source.title}» — {method.source.author}
          </p>
          <p>{method.source.description}</p>
          <a href={method.source.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-bold" style={{ color: "var(--color-gold)" }}>
            <ExternalLink size={15} strokeWidth={1.8} aria-hidden="true" />
            {t.openSource} ({method.source.host})
          </a>
        </div>
      )}

      <div className="mt-6" data-hifz-method-choose-area="">
        {isCurrent ? (
          <p className="flex min-h-[48px] items-center justify-center gap-2 rounded-full text-[15px] font-bold" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-method-is-current="">
            <Check size={17} strokeWidth={2.2} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
            {t.currentMethod}
          </p>
        ) : confirming ? (
          <div className="rounded-2xl p-4" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)" }} data-hifz-method-confirm="">
            <p className="text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
              {t.confirmText(method.name)}
            </p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => onChose(chooseHifzMethod(state, method.id))} className="min-h-[48px] flex-1 rounded-full text-[15px] font-bold" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} data-hifz-method-confirm-yes="">
                {t.confirm}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="min-h-[48px] flex-1 rounded-full text-[15px] font-bold" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-method-confirm-no="">
                {t.notNow}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-[50px] w-full rounded-full text-[15.5px] font-bold" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} data-hifz-method-choose="">
            {t.chooseThis}
          </button>
        )}
      </div>
    </div>
  );
}

export function HifzMethodsScreen({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const t = hifzLabels[language];
  const methods = hifzMethods[language];
  const [state, setState] = useState<HifzMethodState>(() => loadHifzMethod());
  const [viewing, setViewing] = useState<HifzMethodId | null>(null);
  const [justChose, setJustChose] = useState<HifzMethodId | null>(null);
  // System Back on a method's page returns to the three methods first.
  useBackDismiss(viewing !== null, () => setViewing(null));
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;

  const goBack = () => (viewing ? setViewing(null) : onBack());
  const scrollTop = () => {
    document.querySelector(".device-screen")?.scrollTo?.({ top: 0 });
  };

  return (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-[max(2.5rem,env(safe-area-inset-bottom))]" data-hifz-methods={viewing ?? "list"}>
          <div className="dithar-sticky-header mt-1 flex items-center gap-2">
            <button type="button" onClick={goBack} aria-label={viewing ? t.backToMethods : t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-hifz-methods-back="">
              <Back size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={display}>
              {t.methodsTitle}
            </h1>
            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>

          <div className="mx-auto mt-4 flex w-full max-w-md flex-col px-1">
            {viewing ? (
              <MethodPage
                key={viewing}
                method={methods[viewing]}
                state={state}
                language={language}
                onChose={(next) => {
                  setState(next);
                  setJustChose(viewing);
                  setViewing(null);
                  scrollTop();
                }}
              />
            ) : (
              <>
                {justChose ? (
                  <p className="mb-4 flex items-start gap-2 rounded-2xl px-4 py-3 text-[14.5px] leading-[1.8]" style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", color: "var(--color-text-primary)" }} role="status" data-hifz-method-chosen={justChose}>
                    <Check size={18} strokeWidth={2.2} className="mt-1 shrink-0" style={{ color: "var(--color-gold)" }} aria-hidden="true" />
                    {t.chosen(methods[justChose].name)}
                  </p>
                ) : (
                  <p className="mb-3 text-[14.5px] leading-[1.9]" style={{ color: "var(--color-text-muted)" }} data-hifz-methods-intro="">
                    {t.methodsIntro}
                  </p>
                )}
                <ul className="flex flex-col">
                  {HIFZ_METHOD_IDS.map((id) => {
                    const m = methods[id];
                    const current = state.current === id;
                    return (
                      <li key={id} className="border-b" style={{ borderColor: "var(--color-gold-soft)" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setViewing(id);
                            setJustChose(null);
                            scrollTop();
                          }}
                          className="flex w-full flex-col items-start gap-1 py-3.5 text-start"
                          data-hifz-method={id}
                          data-current={current ? "" : undefined}
                        >
                          <span className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span className="text-[21px] font-bold leading-snug" style={display}>
                              {m.name}
                            </span>
                            {current && (
                              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }} data-hifz-method-current="">
                                <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                                {t.currentMethod}
                              </span>
                            )}
                          </span>
                          <Byline method={m} />
                          <span className="text-[14.5px] leading-[1.85]" style={{ color: "var(--color-text-primary)" }}>
                            {m.short}
                          </span>
                          <span className="text-[13.5px] leading-[1.8]" style={{ color: "var(--color-text-muted)" }}>
                            {m.suits}
                          </span>
                          <span className="mt-1 inline-flex min-h-[32px] items-center gap-1 text-[14px] font-bold" style={{ color: "var(--color-gold)" }}>
                            {t.explore}
                            <Forward size={16} strokeWidth={2} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      </AppShell>
    </DeviceFrame>
  );
}
