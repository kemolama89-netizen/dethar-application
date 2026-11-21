import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { scrollIntoScreen } from "../lib/screenScroll";
import { BarChart3, Bell, BellRing, CalendarClock, CalendarDays, Circle, ChevronDown, ChevronLeft, ChevronRight, ListChecks, BookOpen, Clapperboard, Compass, LifeBuoy, Map, MapPin, Megaphone, Palette, SlidersHorizontal, Trash2, Volume2, Heart, Mail } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { isFloatingTasbeehAvailable } from "../lib/floatingTasbeehSync";
import { FloatingTasbeeh } from "../lib/floatingTasbeehBridge";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";
import { AppearanceSettings } from "./AppearanceSettings";
import { LocationSettingsView } from "./LocationSettingsView";
import { AudioAdhkarSettingsView, type AudioAdhkarSettingsPage } from "./AudioAdhkarSettingsView";
import { ContactView } from "./ContactView";
import { contactLabels } from "../data/contactLabels";
import { AudioSettingsView } from "./AudioSettingsView";
import { PrayerNotificationsSettingsView } from "./PrayerNotificationsSettingsView";
import { prayerNotificationLabels } from "../data/prayerNotificationLabels";
import { audioAdhkarSettingsLabels } from "../data/audioAdhkarSettingsLabels";
import { AdhanAudioSettingsView } from "./AdhanAudioSettingsView";
import { QuranJourneyStatCard } from "./QuranJourneyStatCard";
import { RemindersSettingsView } from "./RemindersSettingsView";
import { FavoritesView } from "./FavoritesView";
import { DailySummarySettingsView } from "./DailySummarySettingsView";
import { QuranJourneySettingsView } from "./QuranJourneySettingsView";
import { appTourLabels } from "../data/onboardingLabels";
import { requestTourReplay } from "../lib/onboarding";
import { requestIntroReplay } from "../lib/introFilm";
import { quranJourneyLabels } from "../data/quranJourneyLabels";
import { WeeklyScheduleView } from "./WeeklyScheduleView";
import { FeatureGuideView } from "./FeatureGuideView";
import { AppTourView } from "./AppTourView";
import { FirstVisitHint } from "./FirstVisitHint";
import { featureGuideLabels } from "../data/featureGuideLabels";
import type { GuideSectionId } from "../data/featureGuideLabels";
import { favoritesLabels, reminderLabels, summaryLabels } from "../data/reminderLabels";
import { weeklyScheduleLabels } from "../data/scheduleLabels";
import { adhanAudioLabels } from "../data/adhanAudioLabels";
import { useLanguage } from "../theme/LanguageContext";
import { navLabels } from "../data/content";
import { settingsLabels } from "../data/settings";
import { writtenAdhkarCategoryLabels, writtenAdhkarItems } from "../data/written-adhkar";
import type { WrittenAdhkarCategoryKey, WrittenAdhkarItem } from "../data/written-adhkar";
import { dhikrItems } from "../data/tasbeeh";
import { useBackDismiss } from "../lib/backOverlays";
import {
  addDays,
  clearAllStats,
  getEarliestLocalDate,
  getPrayerStats,
  getTasbeehStats,
  getAudioStats,
  resolveCustomRange,
  getWirdDayStats,
  startOfWeek,
  todayLocalDate,
  type DhikrBreakdownEntry,
  type StatSelection,
} from "../lib/stats";

interface SettingsScreenProps {
  onNavigateHome: () => void;
  onNavigateToTasbeeh: () => void;
  onNavigateToWritten: () => void;
  onNavigateToAudio: () => void;
  /**
   * Opened at one of its pages: Statistics from the end-of-day summary notification
   * (lib/notificationRoutes.ts), or the page a guided-tour step explains (components/OnboardingTour.tsx).
   */
  initialView?: SettingsView;
  /** With "audio-adhkar": the section page it opens at (a guided-tour step). */
  initialAudioAdhkarPage?: AudioAdhkarSettingsPage;
}

export type SettingsView =
  | "menu"
  | "statistics"
  | "appearance"
  | "floating-tasbeeh"
  | "audio-settings"
  | "location"
  | "audio-adhkar"
  | "adhan-audio"
  | "prayer-notifications"
  | "reminders"
  | "favorites"
  | "daily-summary"
  | "journey-notify"
  | "weekly-schedule"
  | "guide"
  | "app-tour"
  | "contact";

/** A Settings menu row (same look as the rows written out below). */
function MenuRow({ icon: Icon, title, hint, onClick, rowKey, forwardIcon: ForwardIcon }: { icon: LucideIcon; title: string; hint: string; onClick: () => void; rowKey: string; forwardIcon: LucideIcon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-settings-row={rowKey}
      className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
      style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}>
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
          {title}
        </span>
        <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
          {hint}
        </span>
      </span>
      <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
    </button>
  );
}

type PeriodKind = "daily" | "weekly" | "monthly" | "yearly" | "custom" | "all";

const PERIOD_KINDS: PeriodKind[] = ["daily", "weekly", "monthly", "yearly", "custom", "all"];

// "YYYY-MM-DD" -> local-midnight Date, for display formatting only (never
// for period bucketing — that logic lives entirely in src/lib/stats.ts).
function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDisplayDate(dateStr: string, language: "ar" | "en"): string {
  return parseDateStr(dateStr).toLocaleDateString(language === "ar" ? "ar-u-nu-latn" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatMonthYear(year: number, month: number, language: "ar" | "en"): string {
  return new Date(year, month - 1, 1).toLocaleDateString(language === "ar" ? "ar-u-nu-latn" : "en-US", {
    month: "long",
    year: "numeric",
  });
}

interface BreakdownRow {
  id: string;
  label: string;
  total: number;
}

function writtenLabel(item: WrittenAdhkarItem, language: "ar" | "en"): string {
  if (language === "ar") return item.title_ar ?? item.text_ar;
  return item.title_en ?? item.text_en;
}

function toWrittenRows(category: WrittenAdhkarCategoryKey, entries: DhikrBreakdownEntry[], language: "ar" | "en"): BreakdownRow[] {
  const items = writtenAdhkarItems[category];
  return entries
    .map((e) => {
      const item = items.find((i) => i.id === e.dhikrId);
      return { id: e.dhikrId, label: item ? writtenLabel(item, language) : e.dhikrId, total: e.total };
    })
    .sort((a, b) => b.total - a.total);
}

// Audio Adhkar rows are keyed "<list>:<dhikrId>" (getAudioStats): Morning/
// Evening name their Written dhikr, Various its Tasbeeh dhikr — each row
// prefixed with its list, since the same dhikr can be in Morning and Evening.
function toAudioRows(entries: DhikrBreakdownEntry[], language: "ar" | "en"): BreakdownRow[] {
  return entries
    .map((e) => {
      const [list, id] = e.dhikrId.split(/:(.*)/s) as [string, string];
      let label = id;
      if (list === "misc") {
        const item = dhikrItems.find((d) => String(d.id) === id);
        if (item) label = language === "ar" ? item.dhikr_ar : item.dhikr_en;
      } else if (list === "morning" || list === "evening") {
        const item = writtenAdhkarItems[list].find((i) => i.id === id);
        if (item) label = writtenLabel(item, language);
      }
      const listName = list === "morning" || list === "evening" || list === "misc" ? writtenAdhkarCategoryLabels[list][language] : list;
      return { id: e.dhikrId, label: `${listName} — ${label}`, total: e.total };
    })
    .sort((a, b) => b.total - a.total);
}

function toTasbeehRows(entries: DhikrBreakdownEntry[], language: "ar" | "en"): BreakdownRow[] {
  return entries
    .map((e) => {
      const item = dhikrItems.find((d) => String(d.id) === e.dhikrId);
      return { id: e.dhikrId, label: item ? (language === "ar" ? item.dhikr_ar : item.dhikr_en) : e.dhikrId, total: e.total };
    })
    .sort((a, b) => b.total - a.total);
}

// One collapsible summary row — collapsed state IS the "clean summary"
// (title + headline number) the spec asks for at the top of the page;
// expanding it in place reveals the per-Dhikr breakdown, so the same card
// serves both roles without a second nested screen.
function StatCategoryCard({
  title,
  headline,
  expanded,
  onToggle,
  rows,
  emptyLabel,
}: {
  title: string;
  headline: string;
  expanded: boolean;
  onToggle: () => void;
  rows: BreakdownRow[];
  emptyLabel: string;
}) {
  return (
    <div
      className="overflow-hidden rounded-2xl border"
      style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
    >
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start">
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-semibold" style={{ color: "var(--color-text-muted)" }}>
            {title}
          </p>
          <p className="mt-0.5 text-[18px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-gold)" }}>
            {headline}
          </p>
        </div>
        <ChevronDown
          size={18}
          strokeWidth={2}
          className="shrink-0 transition-transform duration-200"
          style={{ color: "var(--color-text-muted)", transform: expanded ? "rotate(180deg)" : undefined }}
        />
      </button>

      {expanded && (
        <div className="border-t px-4 py-3" style={{ borderColor: "var(--color-gold-soft)" }}>
          {rows.length === 0 ? (
            <p className="text-[12px]" style={{ color: "var(--color-text-muted)" }}>
              {emptyLabel}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[12.5px]" style={{ color: "var(--color-text-primary)" }}>
                    {row.label}
                  </span>
                  <span className="shrink-0 text-[12.5px] font-semibold" style={{ color: "var(--color-gold)" }}>
                    {`× ${row.total.toLocaleString("en-US")}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// Prev/next stepper shared by the weekly/monthly/yearly anchor controls —
// a centered label with two small arrow buttons, matching the app's
// restrained icon-button language (same treatment as BackHeader's own
// circular back button) rather than a native, hard-to-restyle input.
function PeriodStepper({
  label,
  onPrev,
  onNext,
  nextDisabled,
  prevLabel,
  nextLabel,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  nextDisabled: boolean;
  prevLabel: string;
  nextLabel: string;
}) {
  const { dir } = useLanguage();
  // In RTL, "forward in time" (next) still reads as the LEFT arrow visually
  // consistent with how BackHeader/SettingsScreen already mirror chevrons —
  // "previous" points toward the start-of-reading edge, "next" away from it.
  const PrevIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <div className="flex items-center justify-center gap-3">
      <button
        type="button"
        onClick={onPrev}
        aria-label={prevLabel}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", color: "var(--color-text-primary)" }}
      >
        <PrevIcon size={16} strokeWidth={1.8} />
      </button>
      <p className="min-w-0 flex-1 truncate text-center text-[13.5px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
        {label}
      </p>
      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        aria-label={nextLabel}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        style={{
          boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)",
          color: nextDisabled ? "var(--color-text-muted)" : "var(--color-text-primary)",
          opacity: nextDisabled ? 0.45 : 1,
        }}
      >
        <NextIcon size={16} strokeWidth={1.8} />
      </button>
    </div>
  );
}

// Styled wrapper around a native `<input type="date">` — kept native (not a
// bespoke calendar widget) for reliable cross-platform mobile date-picking,
// but boxed in the app's own card/gold-hairline language so it still reads
// as part of DITHAR rather than a bare browser control.
function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className="flex flex-1 items-center gap-2 rounded-xl border px-3 py-2"
      style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
    >
      <CalendarDays size={15} strokeWidth={1.8} style={{ color: "var(--color-gold)" }} className="shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[10px] font-medium" style={{ color: "var(--color-text-muted)" }}>
          {label}
        </span>
        <input
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="min-w-0 bg-transparent text-[12.5px] font-semibold"
          style={{ color: "var(--color-text-primary)", colorScheme: "light" }}
        />
      </span>
    </label>
  );
}

function StatisticsView({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const t = settingsLabels[language];
  const [periodKind, setPeriodKind] = useState<PeriodKind>("daily");
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  // System Back cancels the confirmation, like the backdrop (see lib/backOverlays.ts).
  useBackDismiss(confirmingReset, () => setConfirmingReset(false));
  // Bumped once after the user confirms "حذف سجل الإحصائيات" — it exists
  // purely to force the data-reading useMemos below (earliest/morning/
  // evening/prayer/tasbeeh) to recompute, since clearAllStats() mutates
  // src/lib/stats.ts's own module-level store, which none of those memos'
  // OTHER dependencies (selection, language) would otherwise notice changed.
  const [refreshKey, setRefreshKey] = useState(0);
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;

  const today = todayLocalDate();
  // `refreshKey` is intentionally not read inside the callback — it exists
  // solely to invalidate this memo after handleConfirmReset() mutates
  // stats.ts's own module-level store, which this memo has no other way of
  // observing.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const earliest = useMemo(() => getEarliestLocalDate(), [refreshKey]);
  const [todayYear, todayMonth] = useMemo(() => today.split("-").map(Number), [today]);

  const [dailyDate, setDailyDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const [monthYear, setMonthYear] = useState(() => ({ year: todayYear, month: todayMonth }));
  const [yearValue, setYearValue] = useState(todayYear);
  const [customFrom, setCustomFrom] = useState(earliest ?? today);
  const [customTo, setCustomTo] = useState(today);

  const periodLabel: Record<PeriodKind, string> = {
    daily: t.periodDaily,
    weekly: t.periodWeekly,
    monthly: t.periodMonthly,
    yearly: t.periodYearly,
    custom: t.periodCustom,
    all: t.periodAllTime,
  };

  const selection: StatSelection = useMemo(() => {
    switch (periodKind) {
      case "daily":
        return { kind: "daily", date: dailyDate };
      case "weekly":
        return { kind: "weekly", weekStart };
      case "monthly":
        return { kind: "monthly", year: monthYear.year, month: monthYear.month };
      case "yearly":
        return { kind: "yearly", year: yearValue };
      case "custom":
        return { kind: "custom", ...resolveCustomRange(customFrom, customTo, today) };
      case "all":
        return { kind: "all" };
    }
  }, [periodKind, dailyDate, weekStart, monthYear, yearValue, customFrom, customTo, today]);

  // Same reasoning as `earliest` above: `refreshKey` forces these four to
  // recompute after a Statistics reset even when `selection` itself hasn't
  // changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const morning = useMemo(() => getWirdDayStats("morning", selection), [selection, refreshKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const evening = useMemo(() => getWirdDayStats("evening", selection), [selection, refreshKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prayer = useMemo(() => getPrayerStats(selection), [selection, refreshKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tasbeeh = useMemo(() => getTasbeehStats(selection), [selection, refreshKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const audio = useMemo(() => getAudioStats(selection), [selection, refreshKey]);

  const morningRows = useMemo(() => toWrittenRows("morning", morning.perDhikr, language), [morning, language]);
  const eveningRows = useMemo(() => toWrittenRows("evening", evening.perDhikr, language), [evening, language]);
  const prayerRows = useMemo(() => toWrittenRows("prayer", prayer.perDhikr, language), [prayer, language]);
  const tasbeehRows = useMemo(() => toTasbeehRows(tasbeeh.perDhikr, language), [tasbeeh, language]);
  const audioRows = useMemo(() => toAudioRows(audio.perDhikr, language), [audio, language]);

  function toggle(key: string) {
    setExpandedKey((prev) => (prev === key ? null : key));
  }

  // The user's explicit, confirmed choice to delete their recorded
  // Statistics history and start collecting it again from zero. Never
  // touches src/lib/tasbeehCounters.ts (the separate, persistent Tasbih
  // counter store) — clearAllStats() only ever removes stats.ts's own
  // localStorage key, so current Tasbih counters, language/theme, and
  // every other piece of local data are structurally untouched.
  function handleConfirmReset() {
    clearAllStats();
    // Return every anchor to what a fresh mount would compute today —
    // "منذ البداية" and the Daily/Custom pickers should read as a clean
    // slate starting from now, not still pointing at a now-nonexistent
    // old date range.
    setDailyDate(today);
    setWeekStart(startOfWeek(today));
    setMonthYear({ year: todayYear, month: todayMonth });
    setYearValue(todayYear);
    setCustomFrom(today);
    setCustomTo(today);
    setExpandedKey(null);
    setConfirmingReset(false);
    setRefreshKey((k) => k + 1);
  }

  const isCurrentOrFutureWeek = weekStart >= startOfWeek(today);
  const isCurrentOrFutureMonth = monthYear.year > todayYear || (monthYear.year === todayYear && monthYear.month >= todayMonth);
  const isCurrentOrFutureYear = yearValue >= todayYear;

  return (
    <div className="flex flex-1 flex-col">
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
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={{ color: "var(--color-text-primary)" }}>
          {t.statisticsPageTitle}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {PERIOD_KINDS.map((p) => {
          const active = p === periodKind;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPeriodKind(p)}
              aria-pressed={active}
              className="rounded-full border px-1.5 py-1.5 text-center font-medium"
              style={{
                fontSize: "clamp(9.5px, 2.6vw, 11px)",
                borderColor: active ? "var(--color-gold)" : "var(--color-gold-soft)",
                background: active ? "var(--color-primary)" : "var(--color-surface)",
                color: active ? "var(--color-gold)" : "var(--color-text-primary)",
              }}
            >
              {periodLabel[p]}
            </button>
          );
        })}
      </div>

      {/* Per-kind anchor selector — how the user picks WHICH day / week /
          month / year / range is being reported, per spec 4B. Hidden for
          "since the beginning", which has no anchor to pick. */}
      {periodKind !== "all" && (
        <div className="mt-2.5 rounded-xl border px-3 py-2.5" style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}>
          {periodKind === "daily" && (
            <DateField label={t.chooseDate} value={dailyDate} max={today} onChange={setDailyDate} />
          )}
          {periodKind === "weekly" && (
            <PeriodStepper
              label={t.weekOf(formatDisplayDate(weekStart, language), formatDisplayDate(addDays(weekStart, 6), language))}
              onPrev={() => setWeekStart((prev) => addDays(prev, -7))}
              onNext={() => setWeekStart((prev) => addDays(prev, 7))}
              nextDisabled={isCurrentOrFutureWeek}
              prevLabel={t.previousPeriod}
              nextLabel={t.nextPeriod}
            />
          )}
          {periodKind === "monthly" && (
            <PeriodStepper
              label={formatMonthYear(monthYear.year, monthYear.month, language)}
              onPrev={() =>
                setMonthYear((prev) => (prev.month === 1 ? { year: prev.year - 1, month: 12 } : { year: prev.year, month: prev.month - 1 }))
              }
              onNext={() =>
                setMonthYear((prev) => (prev.month === 12 ? { year: prev.year + 1, month: 1 } : { year: prev.year, month: prev.month + 1 }))
              }
              nextDisabled={isCurrentOrFutureMonth}
              prevLabel={t.previousPeriod}
              nextLabel={t.nextPeriod}
            />
          )}
          {periodKind === "yearly" && (
            <PeriodStepper
              label={String(yearValue)}
              onPrev={() => setYearValue((y) => y - 1)}
              onNext={() => setYearValue((y) => y + 1)}
              nextDisabled={isCurrentOrFutureYear}
              prevLabel={t.previousPeriod}
              nextLabel={t.nextPeriod}
            />
          )}
          {periodKind === "custom" && (
            <div className="flex items-center gap-2">
              {/* Both fields are bounded only by "not in the future" — never by
                  each other or by the earliest recorded date — so any past
                  date stays selectable in either field, in any order (see
                  resolveCustomRange in stats.ts). */}
              <DateField label={t.fromDate} value={customFrom} max={today} onChange={setCustomFrom} />
              <DateField label={t.toDate} value={customTo} max={today} onChange={setCustomTo} />
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2.5 pb-2">
        <StatCategoryCard
          title={t.morningTitle}
          headline={t.daysCompleted(morning.daysCompleted)}
          expanded={expandedKey === "morning"}
          onToggle={() => toggle("morning")}
          rows={morningRows}
          emptyLabel={t.noDataYet}
        />
        <StatCategoryCard
          title={t.eveningTitle}
          headline={t.daysCompleted(evening.daysCompleted)}
          expanded={expandedKey === "evening"}
          onToggle={() => toggle("evening")}
          rows={eveningRows}
          emptyLabel={t.noDataYet}
        />
        <StatCategoryCard
          title={t.prayerTitle}
          headline={t.sessionsCompleted(prayer.sessionsCompleted)}
          expanded={expandedKey === "prayer"}
          onToggle={() => toggle("prayer")}
          rows={prayerRows}
          emptyLabel={t.noDataYet}
        />
        <StatCategoryCard
          title={t.tasbeehTitle}
          headline={t.totalRepetitions(tasbeeh.total)}
          expanded={expandedKey === "tasbeeh"}
          onToggle={() => toggle("tasbeeh")}
          rows={tasbeehRows}
          emptyLabel={t.noDataYet}
        />
        <StatCategoryCard
          title={t.audioTitle}
          headline={t.totalRepetitions(audio.total)}
          expanded={expandedKey === "audio"}
          onToggle={() => toggle("audio")}
          rows={audioRows}
          emptyLabel={t.noDataYet}
        />
        {/* The Qur'an Journey: its own record (lib/quranJourney.ts), apart from the Adhkar and Tasbeeh above and untouched by their reset. */}
        <QuranJourneyStatCard selection={selection} expanded={expandedKey === "journey"} onToggle={() => toggle("journey")} />

        {/* Deliberately separated (its own quiet, secondary row, not a 5th
            StatCategoryCard) and worded specifically as Statistics HISTORY
            deletion — distinct from Tasbih Reset / Repeat-Restart, which
            live entirely elsewhere and are untouched by this. */}
        <button
          type="button"
          onClick={() => setConfirmingReset(true)}
          className="mt-1 flex items-center justify-center gap-1.5 py-1.5 text-[11.5px] font-medium"
          style={{ color: "var(--color-text-muted)" }}
        >
          <Trash2 size={13} strokeWidth={1.8} />
          {t.resetStatisticsRow}
        </button>
      </div>

      {confirmingReset && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center p-4"
          style={{ background: "rgba(11, 21, 38, 0.45)" }}
          role="presentation"
          onClick={() => setConfirmingReset(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t.resetConfirmTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border p-5"
            style={{
              background: "var(--color-surface)",
              borderColor: "var(--color-gold-soft)",
              borderRadius: "var(--card-radius)",
              boxShadow: "0 20px 50px -20px rgba(var(--color-shadow-rgb), 0.5)",
            }}
          >
            <h3 className="text-[16px] font-bold" style={{ color: "var(--color-text-primary)" }}>
              {t.resetConfirmTitle}
            </h3>
            <p className="mt-2 text-[13px] leading-[1.6]" style={{ color: "var(--color-text-muted)" }}>
              {t.resetConfirmBody}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="w-full rounded-full py-2.5 text-[13.5px] font-bold"
                style={{ background: "#8a3b3b", color: "#fbf2ee" }}
              >
                {t.resetConfirmConfirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="w-full rounded-full py-2.5 text-[13.5px] font-semibold"
                style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold-soft)", color: "var(--color-text-primary)" }}
              >
                {t.resetConfirmCancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Floating Tasbeeh's Settings entry. On the native Android build (see
// isFloatingTasbeehAvailable) this is a REAL enable/disable toggle wired to
// FloatingTasbeehPlugin — Phase 2's native bridge. On every other platform
// (iOS, plain web/browser, this app's own dev server) there is no bridge
// to wire to at all, so it falls back to Phase 1's truthful "coming soon"
// status card rather than presenting a toggle that would silently do
// nothing. Same header/back-button pattern as StatisticsView above.
function FloatingTasbeehView({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const t = settingsLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;

  // Computed once — the platform doesn't change during the component's
  // lifetime.
  const [available] = useState(() => isFloatingTasbeehAvailable());
  const [loading, setLoading] = useState(available);
  const [enabled, setEnabled] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    if (!available) return;
    let cancelled = false;
    Promise.all([FloatingTasbeeh.isEnabled(), FloatingTasbeeh.isOverlayPermissionGranted()]).then(
      ([enabledResult, permissionResult]) => {
        if (cancelled) return;
        setEnabled(enabledResult.enabled);
        setPermissionGranted(permissionResult.granted);
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [available]);

  async function handleToggle() {
    if (!available || loading) return;
    if (enabled) {
      await FloatingTasbeeh.setEnabled({ enabled: false });
      setEnabled(false);
      return;
    }
    let granted = permissionGranted;
    if (!granted) {
      granted = (await FloatingTasbeeh.requestOverlayPermission()).granted;
      setPermissionGranted(granted);
    }
    // The user declined the system permission dialog — stay off rather
    // than calling setEnabled(true) into a state where the overlay can't
    // actually be drawn.
    if (!granted) return;
    await FloatingTasbeeh.setEnabled({ enabled: true });
    setEnabled(true);
  }

  return (
    <div className="flex flex-1 flex-col">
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
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={{ color: "var(--color-text-primary)" }}>
          {t.floatingTasbeehPageTitle}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      {available && <FirstVisitHint id="settings-floating" text={featureGuideLabels[language].hints.floating} />}
      {!available ? (
        <div
          className="mt-4 flex flex-col items-center gap-3 rounded-2xl border px-5 py-8 text-center"
          style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
        >
          <span
            className="flex h-14 w-14 items-center justify-center rounded-full"
            style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
          >
            <Circle size={24} strokeWidth={1.8} />
          </span>
          <p className="text-[13px] font-bold" style={{ color: "var(--color-gold)" }}>
            {t.floatingTasbeehComingSoonTitle}
          </p>
          <p className="max-w-[260px] text-[12.5px] leading-[1.7]" style={{ color: "var(--color-text-muted)" }}>
            {t.floatingTasbeehComingSoonBody}
          </p>
        </div>
      ) : (
        <div
          className="mt-4 flex flex-col gap-3 rounded-2xl border p-4"
          style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                {t.floatingTasbeehRow}
              </p>
              <p className="mt-0.5 text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                {enabled ? t.floatingTasbeehEnabledStatus : t.floatingTasbeehDisabledStatus}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggle}
              disabled={loading}
              aria-pressed={enabled}
              aria-label={enabled ? t.floatingTasbeehDisableLabel : t.floatingTasbeehEnableLabel}
              className="shrink-0 rounded-full border px-4 py-1.5 text-[12.5px] font-medium"
              style={{
                borderColor: enabled ? "var(--color-gold)" : "var(--color-gold-soft)",
                background: enabled ? "var(--color-primary)" : "var(--color-surface)",
                color: enabled ? "var(--color-gold)" : "var(--color-text-primary)",
                opacity: loading ? 0.6 : 1,
              }}
            >
              {enabled ? t.floatingTasbeehDisableLabel : t.floatingTasbeehEnableLabel}
            </button>
          </div>

          {!permissionGranted && !enabled && (
            <p className="text-[11.5px] leading-[1.6]" style={{ color: "var(--color-text-muted)" }}>
              {t.floatingTasbeehPermissionNeeded}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Settings is otherwise empty today — Statistics is its first (and only)
// section, reached as a sub-view rather than a new main navigation item,
// per spec. BottomNav's own "settings" nav item is what lands here; this
// screen keeps that item active and lets the other four keys navigate away
// exactly like every other screen already does.
export function SettingsScreen({ onNavigateHome, onNavigateToTasbeeh, onNavigateToWritten, onNavigateToAudio, initialView = "menu", initialAudioAdhkarPage }: SettingsScreenProps) {
  const { language, dir } = useLanguage();
  const nav = navLabels[language];
  const t = settingsLabels[language];
  const [view, setView] = useState<SettingsView>(initialView);
  // A page opened from «دليل الميزات» goes back to the guide, at the section it came from.
  const [fromGuide, setFromGuide] = useState(false);
  const [guideSection, setGuideSection] = useState<GuideSectionId | null>(null);
  const back = () => {
    setView(fromGuide ? "guide" : "menu");
    setFromGuide(false);
  };
  // Each page starts at its top (its first-visit hint sits there), not where the last page was scrolled.
  const topRef = useRef<HTMLDivElement>(null);
  const firstView = useRef(true);
  useLayoutEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    // Only the screen's own scroll area (lib/screenScroll.ts): scrollIntoView also scrolled the frame's
    // backdrop by the system bar's inset, sliding the page under the status bar.
    scrollIntoScreen(topRef.current, "start");
  }, [view]);
  const ForwardIcon = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <DeviceFrame>
      <AppShell>
        <div ref={topRef} aria-hidden="true" />
        <TopBar />
        {view === "statistics" ? (
          <StatisticsView onBack={back} />
        ) : view === "appearance" ? (
          <AppearanceSettings onBack={back} />
        ) : view === "floating-tasbeeh" ? (
          <FloatingTasbeehView onBack={back} />
        ) : view === "audio-settings" ? (
          <AudioSettingsView onBack={back} />
        ) : view === "location" ? (
          <LocationSettingsView onBack={back} />
        ) : view === "prayer-notifications" ? (
          <PrayerNotificationsSettingsView onBack={back} />
        ) : view === "audio-adhkar" ? (
          <AudioAdhkarSettingsView onBack={back} initialPage={initialAudioAdhkarPage} />
        ) : view === "adhan-audio" ? (
          <AdhanAudioSettingsView onBack={back} />
        ) : view === "reminders" ? (
          <RemindersSettingsView onBack={back} />
        ) : view === "favorites" ? (
          <FavoritesView onBack={back} />
        ) : view === "daily-summary" ? (
          <DailySummarySettingsView onBack={back} />
        ) : view === "journey-notify" ? (
          <QuranJourneySettingsView onBack={back} />
        ) : view === "weekly-schedule" ? (
          <WeeklyScheduleView onBack={back} />
        ) : view === "contact" ? (
          <ContactView onBack={back} />
        ) : view === "app-tour" ? (
          <AppTourView onBack={() => setView("menu")}>
            <MenuRow
              rowKey="intro-film"
              icon={Clapperboard}
              title={appTourLabels[language].film}
              hint={appTourLabels[language].filmHint}
              // It opens over this page, and comes back to it.
              onClick={requestIntroReplay}
              forwardIcon={ForwardIcon}
            />
            <MenuRow
              rowKey="feature-guide"
              icon={LifeBuoy}
              title={appTourLabels[language].guide}
              hint={appTourLabels[language].guideHint}
              onClick={() => setView("guide")}
              forwardIcon={ForwardIcon}
            />
            <MenuRow
              rowKey="onboarding-tour"
              icon={Map}
              title={appTourLabels[language].tour}
              hint={appTourLabels[language].tourHint}
              onClick={() => {
                // Home, where the tour points at the real controls.
                onNavigateHome();
                requestTourReplay();
              }}
              forwardIcon={ForwardIcon}
            />
          </AppTourView>
        ) : view === "guide" ? (
          <FeatureGuideView
            onBack={() => setView("app-tour")}
            onOpen={(target) => {
              setFromGuide(true);
              setView(target);
            }}
            openSection={guideSection}
            onToggleSection={setGuideSection}
          />
        ) : (
          <div className="flex flex-1 flex-col">
            <h1 className="mt-2 text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {nav.settings}
            </h1>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setView("statistics")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <BarChart3 size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.statisticsRow}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.statisticsRowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <MenuRow
                rowKey="favorites"
                icon={Heart}
                title={favoritesLabels[language].row}
                hint={favoritesLabels[language].rowHint}
                onClick={() => setView("favorites")}
                forwardIcon={ForwardIcon}
              />

              <MenuRow
                rowKey="daily-summary"
                icon={ListChecks}
                title={summaryLabels[language].row}
                hint={summaryLabels[language].rowHint}
                onClick={() => setView("daily-summary")}
                forwardIcon={ForwardIcon}
              />

              <MenuRow
                rowKey="app-tour"
                icon={Compass}
                title={appTourLabels[language].row}
                hint={appTourLabels[language].rowHint}
                onClick={() => setView("app-tour")}
                forwardIcon={ForwardIcon}
              />

              <MenuRow
                rowKey="contact"
                icon={Mail}
                title={contactLabels[language].row}
                hint={contactLabels[language].rowHint}
                onClick={() => setView("contact")}
                forwardIcon={ForwardIcon}
              />

              <MenuRow
                rowKey="journey-notify"
                icon={BookOpen}
                title={quranJourneyLabels[language].settingsRow}
                hint={quranJourneyLabels[language].settingsRowHint}
                onClick={() => setView("journey-notify")}
                forwardIcon={ForwardIcon}
              />

              <button
                type="button"
                onClick={() => setView("appearance")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <Palette size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.appearanceRow}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.appearanceRowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <button
                type="button"
                onClick={() => setView("floating-tasbeeh")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <Circle size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.floatingTasbeehRow}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.floatingTasbeehRowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <button
                type="button"
                onClick={() => setView("audio-settings")}
                data-settings-row="audio-settings"
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <SlidersHorizontal size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.audioSettingsRow}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.audioSettingsRowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <button
                type="button"
                onClick={() => setView("prayer-notifications")}
                data-settings-row="prayer-notifications"
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <BellRing size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {prayerNotificationLabels[language].row}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {prayerNotificationLabels[language].rowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <MenuRow
                rowKey="reminders"
                icon={Bell}
                title={reminderLabels[language].row}
                hint={reminderLabels[language].rowHint}
                onClick={() => setView("reminders")}
                forwardIcon={ForwardIcon}
              />

              <button
                type="button"
                onClick={() => setView("location")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <MapPin size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.locationRow}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {t.locationRowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <button
                type="button"
                onClick={() => setView("audio-adhkar")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <Volume2 size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {audioAdhkarSettingsLabels[language].row}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {audioAdhkarSettingsLabels[language].rowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>

              <MenuRow
                rowKey="weekly-schedule"
                icon={CalendarClock}
                title={weeklyScheduleLabels[language].row}
                hint={weeklyScheduleLabels[language].rowHint}
                onClick={() => setView("weekly-schedule")}
                forwardIcon={ForwardIcon}
              />

              <button
                type="button"
                onClick={() => setView("adhan-audio")}
                className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-start"
                style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}
                >
                  <Megaphone size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {adhanAudioLabels[language].row}
                  </span>
                  <span className="block text-[11.5px]" style={{ color: "var(--color-text-muted)" }}>
                    {adhanAudioLabels[language].rowHint}
                  </span>
                </span>
                <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
              </button>
            </div>
          </div>
        )}

        <BottomNav
          className="mt-2"
          activeKey="settings"
          onSelect={(key) => {
            if (key === "home") onNavigateHome();
            if (key === "tasbih") onNavigateToTasbeeh();
            if (key === "written") onNavigateToWritten();
            if (key === "audio") onNavigateToAudio();
          }}
        />
      </AppShell>
    </DeviceFrame>
  );
}
