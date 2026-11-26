import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Mic, Search, X } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { BottomNav } from "./BottomNav";
import { useLanguage } from "../theme/LanguageContext";
import { globalSearchLabels } from "../data/globalSearchLabels";
import { quranLabels } from "../data/quranLabels";
import { arabicDigits, pageOf, surahMeta } from "../lib/quranMeta";
import { SEARCH_CATEGORIES, TAFSIR_MAX_HITS, prepareQuery, searchContent, searchTafsir, warmTafsirSearch } from "../lib/globalSearch";
import type { SearchCategory, SearchHit, SearchTarget } from "../lib/globalSearch";
import "./globalSearch.css";
import { startVoiceSearch, voiceSearchSupported } from "../lib/voiceSearch";
import type { VoiceSearchError, VoiceSearchLang, VoiceSearchSession } from "../lib/voiceSearch";

// Home → البحث: one query across the Qur'an, the Tafsir, the Adhkar, the
// published duas, Hadiths and reminders, and the Settings pages
// (lib/globalSearch.ts). Results appear as the query is typed; the Tafsir,
// loaded surah by surah, joins as it is searched. Every text is shown as
// written — a verse whole, anything else as an excerpt around the match.
// Tapping a result opens its own place (App.tsx openSearchTarget).

type Filter = "all" | SearchCategory;

/** The last query and filter, kept while the app is open: coming back from a result finds them again. */
const memory: { query: string; filter: Filter } = { query: "", filter: "all" };
const remember = (next: Partial<typeof memory>) => Object.assign(memory, next);

const IN_ALL = 3;
const STEP = 20;

export function GlobalSearchScreen({ onBack, onOpen, onNavigate }: { onBack: () => void; onOpen: (target: SearchTarget) => void; onNavigate: (key: string) => void }) {
  const { language, dir } = useLanguage();
  const t = globalSearchLabels[language];
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const [query, setQuery] = useState(memory.query);
  const [filter, setFilterState] = useState<Filter>(memory.filter);
  const setFilter = (f: Filter) => {
    remember({ filter: f });
    setFilterState(f);
  };
  const deferred = useDeferredValue(query);
  // The Tafsir books start loading as the screen opens, once it has painted.
  useEffect(() => {
    const timer = window.setTimeout(() => void warmTafsirSearch().catch(() => {}), 600);
    return () => window.clearTimeout(timer);
  }, []);
  const prepared = prepareQuery(deferred);
  const content = useMemo(() => searchContent(deferred, language), [deferred, language]);

  // The Tafsir: searched after a short pause in typing, its results added as each surah is searched.
  const [tafsir, setTafsir] = useState<{ query: string; hits: SearchHit[]; done: boolean; capped: boolean }>({ query: "", hits: [], done: true, capped: false });
  useEffect(() => {
    const q = prepareQuery(deferred);
    // Nothing to search: the results below only count Tafsir hits for the query on screen, so none show.
    if (!q.ok || !q.arabic) return;
    let stop = false;
    const timer = window.setTimeout(() => {
      setTafsir({ query: deferred, hits: [], done: false, capped: false });
      void searchTafsir(
        deferred,
        language,
        (hits, done, capped) => {
          if (stop) return;
          setTafsir((prev) => (prev.query === deferred ? { query: deferred, hits: hits.length ? [...prev.hits, ...hits] : prev.hits, done, capped } : prev));
        },
        () => stop,
      );
    }, 280);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [deferred, language]);

  const all = useMemo(() => {
    const byCategory = new Map<SearchCategory, SearchHit[]>(SEARCH_CATEGORIES.map((c) => [c, []]));
    for (const h of content) byCategory.get(h.category)!.push(h);
    byCategory.set("tafsir", tafsir.query === deferred ? tafsir.hits : []);
    return byCategory;
  }, [content, tafsir, deferred]);
  const tafsirPending = prepared.ok && prepared.arabic && !(tafsir.query === deferred && tafsir.done);
  const tafsirCapped = tafsir.query === deferred && tafsir.capped;
  const total = SEARCH_CATEGORIES.reduce((n, c) => n + all.get(c)!.length, 0);

  // How many of a filter's results are shown: the first STEP of each new query, more on request.
  const [more, setMore] = useState({ key: "", shown: STEP });
  const listKey = `${deferred}|${filter}`;
  const shown = more.key === listKey ? more.shown : STEP;
  const setShown = (n: number) => setMore({ key: listKey, shown: n });
  const input = useRef<HTMLInputElement>(null);

  // ---- Voice search (lib/voiceSearch.ts): what is said goes into the field, to edit or search ----
  const [voiceOk] = useState(voiceSearchSupported);
  const [voice, setVoice] = useState<{ phase: "idle" | "starting" | "listening" | "processing" | "error" | "done"; error?: VoiceSearchError }>({ phase: "idle" });
  const [voiceLang, setVoiceLang] = useState<VoiceSearchLang>(language);
  const session = useRef<VoiceSearchSession | null>(null);
  /** The query before listening began: put back when listening is cancelled or hears nothing. */
  const beforeVoice = useRef("");
  const setQueryText = (text: string) => {
    remember({ query: text });
    setQuery(text);
  };
  const startVoice = (lang: VoiceSearchLang = voiceLang) => {
    // Restarting (another language): the query from before the first listening is the one to keep.
    const before = session.current ? beforeVoice.current : query;
    if (session.current) cancelVoice();
    beforeVoice.current = before;
    let heard = false;
    let failed = false;
    setVoice({ phase: "starting" });
    const current = startVoiceSearch(lang, {
      onListening: () => setVoice({ phase: "listening" }),
      onProcessing: () => setVoice((v) => (v.phase === "listening" || v.phase === "starting" ? { phase: "processing" } : v)),
      onText: (text) => {
        if (!text) return;
        heard = true;
        setQueryText(text);
      },
      onError: (error) => {
        failed = true;
        setVoice({ phase: "error", error });
      },
      onEnd: () => {
        // Cancelled (or replaced by a new session): cancelVoice has already put things back.
        if (session.current !== current) return;
        session.current = null;
        if (!heard) {
          setQueryText(before);
          if (!failed) setVoice({ phase: "error", error: "no-speech" });
          return;
        }
        // Recognised: the words are in the field (already searched), ready to edit.
        setVoice({ phase: "done" });
        input.current?.focus();
      },
    });
    session.current = current;
  };
  const cancelVoice = () => {
    const current = session.current;
    session.current = null;
    current?.cancel();
    setQueryText(beforeVoice.current);
    setVoice({ phase: "idle" });
  };
  useEffect(() => () => session.current?.cancel(), []);
  const voiceActive = voice.phase === "starting" || voice.phase === "listening" || voice.phase === "processing";

  const count = (c: SearchCategory) => {
    const n = all.get(c)!.length;
    return c === "tafsir" && tafsirCapped ? `${digits(n)}+` : digits(n);
  };

  return (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col pb-3" data-global-search="">
          <div className="dithar-sticky-header mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
            >
              <BackIcon size={18} strokeWidth={1.8} />
            </button>
            <h1 className="min-w-0 flex-1 truncate text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {t.title}
            </h1>
            <div className="h-9 w-9 shrink-0" aria-hidden="true" />
          </div>

          <div className="relative mt-3">
            <Search size={17} strokeWidth={1.8} className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5" style={{ color: "var(--color-text-muted)" }} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              autoFocus
              value={query}
              onChange={(e) => {
                // Typing takes over from voice: any listening stops, the text stays as typed.
                if (session.current) cancelVoice();
                else if (voice.phase !== "idle") setVoice({ phase: "idle" });
                remember({ query: e.target.value });
                setQuery(e.target.value);
              }}
              placeholder={t.placeholder}
              aria-label={t.title}
              dir="auto"
              enterKeyHint="search"
              className={`dithar-gs-input w-full rounded-full border py-2.5 ps-10 text-[14px] ${voiceOk ? "pe-20" : "pe-10"}`}
              style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
              data-global-search-input=""
            />
            <div className="absolute top-1/2 flex -translate-y-1/2 items-center end-1">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    if (session.current) cancelVoice();
                    setQueryText("");
                    input.current?.focus();
                  }}
                  aria-label={t.clear}
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={{ color: "var(--color-text-muted)" }}
                  data-global-search-clear=""
                >
                  <X size={16} strokeWidth={1.8} />
                </button>
              )}
              {voiceOk && (
                <button
                  type="button"
                  onClick={() => (voiceActive ? session.current?.stop() : startVoice())}
                  aria-label={voiceActive ? t.voice.stop : t.voice.start}
                  aria-pressed={voiceActive}
                  className={`flex h-9 w-9 items-center justify-center rounded-full${voice.phase === "listening" ? " dithar-gs-mic-live" : ""}`}
                  style={voiceActive ? { background: "var(--color-primary)", color: "var(--color-surface)" } : { color: "var(--color-primary)" }}
                  data-global-search-mic={voice.phase}
                >
                  <Mic size={17} strokeWidth={1.8} />
                </button>
              )}
            </div>
          </div>

          {voice.phase !== "idle" && (
            <VoicePanel
              phase={voice.phase}
              error={voice.error}
              lang={voiceLang}
              onLang={(next) => {
                setVoiceLang(next);
                if (voiceActive) startVoice(next);
              }}
              onCancel={cancelVoice}
              onRetry={() => startVoice()}
              onDismiss={() => setVoice({ phase: "idle" })}
            />
          )}

          <div role="group" aria-label={t.filters} className="dithar-gs-chips -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1" data-global-search-filters="">
            <Chip label={t.all} count={prepared.ok ? digits(total) + (tafsirCapped ? "+" : "") : null} active={filter === "all"} onClick={() => setFilter("all")} id="all" />
            {SEARCH_CATEGORIES.map((c) => (
              <Chip key={c} label={t.categories[c]} count={prepared.ok ? count(c) : null} empty={prepared.ok && all.get(c)!.length === 0} busy={c === "tafsir" && tafsirPending} active={filter === c} onClick={() => setFilter(c)} id={c} />
            ))}
          </div>

          {prepared.ok && (filter === "all" || filter === "tafsir") && <TafsirStatus pending={tafsirPending} arabic={prepared.arabic} capped={tafsirCapped} />}

          <div className="mt-2 flex flex-col gap-4" aria-live="polite">
            {!prepared.ok ? (
              <p className="mt-6 px-2 text-center text-[12.5px] leading-relaxed" style={{ color: "var(--color-text-muted)" }} data-global-search-hint="">
                {t.hint}
              </p>
            ) : filter === "all" ? (
              <>
                {SEARCH_CATEGORIES.filter((c) => all.get(c)!.length > 0).map((c) => {
                  const hits = all.get(c)!;
                  return (
                    <section key={c} className="flex flex-col gap-2" data-global-search-section={c}>
                      <h2 className="flex items-center gap-3 px-1 text-[15px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
                        {t.categories[c]}
                        <span aria-hidden="true" className="h-px flex-1" style={{ background: "var(--color-gold-soft)" }} />
                      </h2>
                      {hits.slice(0, IN_ALL).map((h) => (
                        <ResultCard key={h.key} hit={h} onOpen={onOpen} />
                      ))}
                      {hits.length > IN_ALL && (
                        <MoreButton label={t.showAll(count(c))} onClick={() => setFilter(c)} data={`all-${c}`} />
                      )}
                    </section>
                  );
                })}
                {total === 0 && !tafsirPending && <Empty text={t.noResults} />}
              </>
            ) : (
              <section className="flex flex-col gap-2" data-global-search-section={filter}>
                {all
                  .get(filter)!
                  .slice(0, shown)
                  .map((h) => (
                    <ResultCard key={h.key} hit={h} onOpen={onOpen} />
                  ))}
                {all.get(filter)!.length > shown && <MoreButton label={t.showMore(digits(all.get(filter)!.length - shown))} onClick={() => setShown(shown + STEP)} data="more" />}
                {all.get(filter)!.length === 0 && !(filter === "tafsir" && tafsirPending) && <Empty text={filter === "tafsir" && !prepared.arabic ? t.tafsirArabicOnly : t.noResults} />}
              </section>
            )}
          </div>
        </div>

        <BottomNav className="mt-2" activeKey="home" onSelect={onNavigate} />
      </AppShell>
    </DeviceFrame>
  );
}

function Chip({ label, count, empty, active, busy, onClick, id }: { label: string; count: string | null; empty?: boolean; active: boolean; busy?: boolean; onClick: () => void; id: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="flex min-h-[38px] shrink-0 items-baseline gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold leading-none"
      style={{
        ...(active
          ? { borderColor: "var(--color-primary)", background: "var(--color-primary)", color: "var(--color-surface)" }
          : { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" }),
        // No results for this query: still selectable, but quiet.
        opacity: empty && !active && !busy ? 0.5 : 1,
      }}
      data-global-search-filter={id}
      data-empty={empty && !busy ? "" : undefined}
    >
      {label}
      {count !== null && (
        <span className="text-[12px] font-medium tabular-nums" data-global-search-count={id}>
          {busy ? "…" : count}
        </span>
      )}
    </button>
  );
}

function VoicePanel({
  phase,
  error,
  lang,
  onLang,
  onCancel,
  onRetry,
  onDismiss,
}: {
  phase: "starting" | "listening" | "processing" | "error" | "done";
  error?: VoiceSearchError;
  lang: VoiceSearchLang;
  onLang: (lang: VoiceSearchLang) => void;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const { language } = useLanguage();
  const v = globalSearchLabels[language].voice;
  const active = phase === "starting" || phase === "listening" || phase === "processing";
  const message = phase === "error" ? v.errors[error ?? "failed"] : phase === "done" ? v.edit : v[phase];
  const small = "min-h-[36px] rounded-full px-3 text-[12px] font-semibold";
  return (
    <div
      role={phase === "error" ? "alert" : "status"}
      className={`mt-2 flex flex-col rounded-2xl border px-3.5 ${phase === "done" ? "py-1" : "gap-2 py-2.5"}`}
      style={{ borderColor: phase === "error" ? "var(--color-gold)" : "var(--color-gold-soft)", background: "var(--color-surface)" }}
      data-global-search-voice={phase}
    >
      <div className="flex items-start gap-2">
        <p className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-[12.5px] leading-relaxed" style={{ color: phase === "error" ? "var(--color-text-primary)" : "var(--color-text-muted)" }}>
          {active && <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full${phase === "listening" ? " dithar-gs-live-dot" : ""}`} style={{ background: "var(--color-gold)" }} />}
          {message}
        </p>
        {(phase === "error" || phase === "done") && (
          <button type="button" onClick={onDismiss} aria-label={v.dismiss} className="-me-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ color: "var(--color-text-muted)" }} data-global-search-voice-dismiss="">
            <X size={16} strokeWidth={1.8} />
          </button>
        )}
      </div>
      {phase !== "done" && (
      <div className="flex flex-wrap items-center gap-2">
        {(active || phase === "error") && (
          <div role="group" aria-label={v.language} className="flex rounded-full p-0.5" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)" }}>
            {(["ar", "en"] as VoiceSearchLang[]).map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                onClick={() => onLang(l)}
                aria-pressed={lang === l}
                className="min-h-[32px] rounded-full px-3 text-[12px] font-semibold"
                style={lang === l ? { background: "var(--color-primary)", color: "var(--color-surface)" } : { color: "var(--color-text-primary)" }}
                data-global-search-voice-lang={l}
              >
                {v[l]}
              </button>
            ))}
          </div>
        )}
        <span className="flex-1" />
        {active && (
          <button type="button" onClick={onCancel} className={small} style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)" }} data-global-search-voice-cancel="">
            {v.cancel}
          </button>
        )}
        {phase === "error" && (
          <button type="button" onClick={onRetry} className={small} style={{ background: "var(--color-primary)", color: "var(--color-surface)" }} data-global-search-voice-retry="">
            {v.retry}
          </button>
        )}
      </div>
      )}
    </div>
  );
}

function TafsirStatus({ pending, arabic, capped }: { pending: boolean; arabic: boolean; capped: boolean }) {
  const { language } = useLanguage();
  const t = globalSearchLabels[language];
  const text = pending ? t.tafsirSearching : capped && arabic ? t.tafsirCapped(language === "ar" ? arabicDigits(TAFSIR_MAX_HITS) : String(TAFSIR_MAX_HITS)) : null;
  if (!text) return null;
  return (
    <p className="px-1 text-[11.5px]" style={{ color: "var(--color-text-muted)" }} data-global-search-tafsir-status={pending ? "pending" : "capped"}>
      {text}
    </p>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="mt-6 text-center text-[13px]" style={{ color: "var(--color-text-muted)" }} data-global-search-empty="">
      {text}
    </p>
  );
}

function MoreButton({ label, onClick, data }: { label: string; onClick: () => void; data: string }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[40px] w-full rounded-full text-[12.5px] font-semibold" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-primary)" }} data-global-search-more={data}>
      {label}
    </button>
  );
}

function ResultCard({ hit, onOpen }: { hit: SearchHit; onOpen: (target: SearchTarget) => void }) {
  const { language } = useLanguage();
  const q = quranLabels[language];
  const digits = (n: number) => (language === "ar" ? arabicDigits(n) : String(n));
  const target = hit.target;
  // A verse's reference, as the reader's own search names it.
  const verseRef =
    hit.verse && target.kind === "quran"
      ? `${q.surah(language === "ar" ? (surahMeta(target.surah)?.nameAr ?? "") : (surahMeta(target.surah)?.nameTranslit ?? ""))} · ${q.ayah(digits(target.ayah))} · ${q.page(digits(pageOf(target.surah, target.ayah) ?? 0))}`
      : null;
  return (
    <button
      type="button"
      onClick={() => onOpen(target)}
      className="dithar-gs-result flex w-full flex-col items-stretch gap-1 rounded-2xl border px-4 py-3 text-start"
      style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
      data-global-search-result={hit.key}
    >
      {hit.verse ? (
        // A verse: its reference alone says what it is.
        <span className="text-[11.5px] font-semibold" style={{ color: "var(--color-primary)" }}>
          {verseRef}
        </span>
      ) : !hit.excerpt ? (
        // A surah: its name, and how many verses it has.
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[16px] font-bold" style={{ fontFamily: "var(--font-display)" }}>
            {hit.title}
          </span>
          {target.kind === "quran" && (
            <span className="text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
              {q.ayahCount(digits(surahMeta(target.surah)?.ayahCount ?? 0))}
            </span>
          )}
        </span>
      ) : (
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[11px] font-semibold" style={{ color: "var(--color-primary)" }}>
            {hit.label}
          </span>
          {hit.title && (
            <span className="text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
              {hit.title}
            </span>
          )}
        </span>
      )}
      {hit.verse && (
        <span dir="rtl" lang="ar" className="dithar-gs-verse">
          {hit.verse.words.map((w, i) => (
            <span key={i}>
              {i > 0 ? " " : ""}
              {hit.verse!.matched.includes(i) ? <mark data-global-search-match="">{w}</mark> : w}
            </span>
          ))}
        </span>
      )}
      {hit.excerpt && (
        <span dir={hit.dir} lang={hit.dir === "rtl" ? "ar" : "en"} className="whitespace-pre-line text-[13.5px] leading-[1.9]" data-global-search-excerpt="">
          {hit.excerpt.cutStart && "… "}
          {hit.excerpt.segments.map((s, i) => {
            const body = s.match ? <mark data-global-search-match="">{s.text}</mark> : s.text;
            return s.style === "quran" ? (
              <span key={i} className="dithar-gs-quote">
                {body}
              </span>
            ) : (
              <span key={i}>{body}</span>
            );
          })}
          {hit.excerpt.cutEnd && " …"}
        </span>
      )}
    </button>
  );
}
