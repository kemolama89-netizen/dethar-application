import type { ReactNode } from "react";
import { BarChart3, Bell, Info, BellRing, BookMarked, CalendarClock, ChevronLeft, ChevronRight, BookOpen, Compass, Heart, LayoutGrid, ListChecks, Mail, MapPin, Megaphone, Palette, SlidersHorizontal, Volume2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { navLabels } from "../data/content";
import { TasbihBeadsIcon } from "../icons/CustomIcons";
import { settingsLabels } from "../data/settings";
import { settingsMenuLabels } from "../data/settingsMenuLabels";
import { homeDashboardLabels } from "../data/homeDashboardLabels";
import { favoritesLabels, reminderLabels, summaryLabels } from "../data/reminderLabels";
import { appTourLabels } from "../data/onboardingLabels";
import { contactLabels } from "../data/contactLabels";
import { aboutLabels } from "../data/aboutLabels";
import { quranJourneyLabels } from "../data/quranJourneyLabels";
import { prayerNotificationLabels } from "../data/prayerNotificationLabels";
import { audioAdhkarSettingsLabels } from "../data/audioAdhkarSettingsLabels";
import { weeklyScheduleLabels } from "../data/scheduleLabels";
import { adhanAudioLabels } from "../data/adhanAudioLabels";
import { getAdhanRecordingById } from "../data/adhanRecordings";
import { LOOK_NAMES } from "../data/lookNames";
import { useTodayActivity } from "../lib/useTodayActivity";
import { loadFavorites } from "../lib/favorites";
import { resolveActiveLocationRecord } from "../lib/locationSettings";
import { loadPrayerReminderSettings } from "../lib/prayerReminderSettings";
import { loadAdhanAudioSettings } from "../lib/adhanAudioSettings";
import { loadAdhanRotationSettings } from "../lib/adhanVoiceRotation";
import { loadAudioAdhkarMasterEnabled, loadDailySchedule, loadMiscSchedule } from "../lib/audioAdhkarScheduleSettings";
import { loadReminderSettings } from "../lib/reminderSettings";
import { loadSummarySettings } from "../lib/dailySummary";
import { loadJourneyNotifySettings } from "../lib/quranJourneyNotify";
import { hifzNotifyLabels } from "../data/hifzNotifyLabels";
import { loadHifzNotifySettings } from "../lib/hifzNotifySettings";
import { loadHolidayStart } from "../lib/weeklySchedule";
import { loadLookSettings } from "../theme/looks";
import type { SettingsView } from "./SettingsScreen";

// Settings: one page, five titled groups. Each row opens its page — the same
// pages as before, none nested deeper — and shows its current value read from
// that page's own stored settings (display only; nothing here changes them).

interface Row {
  view: SettingsView;
  icon: LucideIcon | typeof TasbihBeadsIcon;
  title: string;
  value?: string;
}

function GroupRow({ row, onOpen, forward: Forward }: { row: Row; onOpen: (view: SettingsView) => void; forward: LucideIcon }) {
  const Icon = row.icon;
  return (
    <button
      type="button"
      onClick={() => onOpen(row.view)}
      data-settings-row={row.view}
      className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-start"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}>
        <Icon size={16} strokeWidth={1.8} />
      </span>
      <span className="shrink-0 text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
        {row.title}
      </span>
      {/* The value shows only when it fits whole: one line tall, it wraps out of sight (behind a zero-width
          first item) rather than being cut, so a long voice or city name never clips. */}
      <span className="flex h-[18px] min-w-0 flex-1 flex-wrap justify-end overflow-hidden text-[12px] leading-[18px]" style={{ color: "var(--color-text-muted)" }}>
        <span className="h-[18px] w-0" aria-hidden="true" />
        {row.value && (
          <span className="whitespace-nowrap" data-settings-value="">
            {row.value}
          </span>
        )}
      </span>
      <Forward size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
    </button>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" data-settings-group={id} aria-label={title}>
      <h2 className="flex items-center gap-3 px-1 text-[16px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {title}
        <span aria-hidden="true" className="h-px flex-1" style={{ background: "var(--color-gold-soft)" }} />
      </h2>
      <div className="flex flex-col divide-y divide-(--color-gold-soft) overflow-hidden rounded-2xl border" style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" }}>
        {children}
      </div>
    </section>
  );
}

export function SettingsMenu({ onOpen }: { onOpen: (view: SettingsView) => void }) {
  const { language, dir } = useLanguage();
  const t = settingsLabels[language];
  const m = settingsMenuLabels[language];
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const { activity } = useTodayActivity();
  const onOff = (on: boolean) => (on ? m.on : m.off);
  const timeOrOff = (s: { enabled: boolean; time: string }) => (s.enabled ? s.time : m.off);

  const favorites = loadFavorites().length;
  const location = resolveActiveLocationRecord();
  const adhan = loadAdhanAudioSettings();
  const rotation = loadAdhanRotationSettings();
  const audioAdhkarOn =
    loadAudioAdhkarMasterEnabled() && (loadDailySchedule("morning").enabled || loadDailySchedule("evening").enabled || loadMiscSchedule().enabled);

  const groups: { id: keyof typeof m.groups; rows: Row[] }[] = [
    {
      id: "record",
      rows: [
        { view: "statistics", icon: BarChart3, title: t.statisticsRow, value: m.today(homeDashboardLabels[language].sessionsCount(activity.wirds.length)) },
        { view: "favorites", icon: Heart, title: favoritesLabels[language].row, value: favorites > 0 ? String(favorites) : undefined },
      ],
    },
    {
      id: "prayer",
      rows: [
        { view: "location", icon: MapPin, title: t.locationRow, value: language === "ar" ? location.cityNameAr : location.cityNameEn },
        { view: "prayer-notifications", icon: BellRing, title: prayerNotificationLabels[language].row, value: onOff(loadPrayerReminderSettings().enabled) },
        {
          view: "adhan-audio",
          icon: Megaphone,
          title: adhanAudioLabels[language].row,
          value: rotation.regular.enabled ? adhanAudioLabels[language].rotate : getAdhanRecordingById(adhan.regular.recordingId)?.name[language],
        },
      ],
    },
    {
      id: "adhkar",
      rows: [
        { view: "audio-adhkar", icon: Volume2, title: audioAdhkarSettingsLabels[language].row, value: onOff(audioAdhkarOn) },
        { view: "tasbeeh", icon: TasbihBeadsIcon, title: navLabels[language].tasbih },
        { view: "reminders", icon: Bell, title: reminderLabels[language].row, value: onOff(loadReminderSettings().enabled) },
        { view: "daily-summary", icon: ListChecks, title: summaryLabels[language].row, value: timeOrOff(loadSummarySettings()) },
        { view: "journey-notify", icon: BookOpen, title: quranJourneyLabels[language].settingsRow, value: timeOrOff(loadJourneyNotifySettings()) },
        { view: "hifz-notify", icon: BookMarked, title: hifzNotifyLabels[language].settingsRow, value: timeOrOff(loadHifzNotifySettings()) },
        { view: "weekly-schedule", icon: CalendarClock, title: weeklyScheduleLabels[language].row, value: onOff(loadHolidayStart().enabled) },
      ],
    },
    {
      id: "sound",
      rows: [
        { view: "audio-settings", icon: SlidersHorizontal, title: t.audioSettingsRow },
        { view: "appearance", icon: Palette, title: t.appearanceRow, value: LOOK_NAMES[language][loadLookSettings().look] },
        { view: "widget", icon: LayoutGrid, title: reminderLabels[language].widgetTitle },
      ],
    },
    {
      id: "help",
      rows: [
        { view: "app-tour", icon: Compass, title: appTourLabels[language].row },
        { view: "contact", icon: Mail, title: contactLabels[language].row },
        { view: "about", icon: Info, title: aboutLabels[language].row },
      ],
    },
  ];

  return (
    <div className="flex flex-1 flex-col pb-3" data-settings-menu="">
      <h1 className="mt-2 text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
        {navLabels[language].settings}
      </h1>
      <div className="mt-4 flex flex-col gap-5">
        {groups.map((g) => (
          <Group key={g.id} id={g.id} title={m.groups[g.id]}>
            {g.rows.map((row) => (
              <GroupRow key={row.view} row={row} onOpen={onOpen} forward={Forward} />
            ))}
          </Group>
        ))}
      </div>
    </div>
  );
}
