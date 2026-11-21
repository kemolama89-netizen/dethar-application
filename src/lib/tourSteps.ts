// The essential guided tour's steps, in order (components/OnboardingTour.tsx shows them): the screen each
// is on, the real control it lights (an existing data-* marker, or a language-independent data-tour one),
// and what the Mushaf reader shows for it (lib/tourBridge.ts).
import type { TourStepId } from "../data/onboardingLabels";
import type { ReaderTourState } from "./tourBridge";
import type { SettingsView } from "../components/SettingsScreen";
import type { AudioAdhkarSettingsPage } from "../components/AudioAdhkarSettingsView";

export type TourScreen = "home" | "adhkar" | "tasbeeh" | "quran" | "settings";

export interface TourStep {
  id: TourStepId;
  /** The screen the step is on (the tour opens it first). */
  screen: TourScreen;
  /** What it lights; none = a centred note over the dimmed app. */
  target?: string;
  /** Lit together with the target, when it is there. */
  with?: string;
  /** What the Mushaf reader shows for this step. */
  reader?: ReaderTourState;
  /** On Settings: the page the step is on (its menu when absent). */
  settingsView?: SettingsView;
  /** On Settings → Audio Adhkar settings: the section page. */
  settingsPage?: AudioAdhkarSettingsPage;
}

/**
 * Where a step is, as one key: the screen, and on Settings its page. App.tsx gives the tour the same key
 * for what is showing, so the tour opens a step's place only when it isn't already there.
 */
export function tourPlace(screen: string, settingsView?: string, settingsPage?: string): string {
  return screen === "settings" ? `settings:${settingsView ?? "menu"}:${settingsPage ?? ""}` : screen;
}
export const stepPlace = (step: TourStep) => tourPlace(step.screen, step.settingsView, step.settingsPage);

export const READER_PAGE: ReaderTourState = { controls: false, selectFirstVerse: false };
const READER_TOOLS: ReaderTourState = { controls: true, selectFirstVerse: false };
const READER_VERSE: ReaderTourState = { controls: true, selectFirstVerse: true };

/** Steps 1–15: the app's main places. */
const ESSENTIAL_STEPS: readonly TourStep[] = [
  { id: "welcome", screen: "home" },
  { id: "prayer", screen: "home", target: "[data-prayer-times]", with: "[data-next-prayer]" },
  { id: "switches", screen: "home", target: "[data-toggles-row]" },
  { id: "lamps", screen: "home", target: "[data-home-wirds]" },
  { id: "picks", screen: "home", target: "[data-home-daily-picks]" },
  { id: "language", screen: "home", target: "[data-tour='language']" },
  { id: "adhkar", screen: "adhkar", target: "[data-adhkar-cards]" },
  { id: "counter", screen: "tasbeeh", target: "[data-tour='tasbeeh-counter']" },
  { id: "dhikr", screen: "tasbeeh", target: "[data-tour='tasbeeh-dhikr']" },
  { id: "mushaf", screen: "quran", target: "[data-quran-sheet]", reader: READER_PAGE },
  { id: "tools", screen: "quran", target: "[data-quran-tools]", reader: READER_TOOLS },
  { id: "pages", screen: "quran", target: "[data-quran-pager]", reader: READER_TOOLS },
  { id: "verse", screen: "quran", target: "[data-quran-selection]", reader: READER_VERSE },
  { id: "pageTafsir", screen: "quran", target: "[data-quran-page-tafsir-toggle]", reader: READER_TOOLS },
  { id: "more", screen: "settings", target: "[data-settings-row='app-tour']" },
];

/**
 * Steps 16–32: Prayer and Adhan, straight on from step 15 (the Settings menu) — Location, Prayer
 * notifications, Adhan audio, the Weekly schedule and the scheduled Audio Adhkar, all inside Settings.
 * They light controls and never press them: no sound, no setting changed. They don't visit Home: Home's
 * prayer panel reads the device location as it opens (lib/useCoordinates.ts), which can ask for the
 * permission; the Home switches are explained on the settings they open.
 */
const PRAYER_STEPS: readonly TourStep[] = [
  { id: "pLocation", screen: "settings", settingsView: "location", target: "[data-tour='location-current']" },
  { id: "pLocationModes", screen: "settings", settingsView: "location", target: "[data-tour='location-modes']" },
  { id: "pLocationSearch", screen: "settings", settingsView: "location", target: "[data-tour='location-search']" },
  { id: "pNotifyMaster", screen: "settings", settingsView: "prayer-notifications", target: "[data-tour='prayer-master']" },
  { id: "pNotifyPrayers", screen: "settings", settingsView: "prayer-notifications", target: "[data-tour='prayer-list']" },
  { id: "pNextPrayer", screen: "settings", settingsView: "prayer-notifications", target: "[data-next-prayer-setting]" },
  { id: "pAdhanModes", screen: "settings", settingsView: "adhan-audio", target: "[data-tour='adhan-modes-regular']", with: "[data-tour='adhan-head-regular']" },
  { id: "pAdhanVoices", screen: "settings", settingsView: "adhan-audio", target: "[data-adhan-section='regular'] [data-adhan-voice-controls]", with: "[data-tour='adhan-voices-label-regular']" },
  { id: "pAdhanAuto", screen: "settings", settingsView: "adhan-audio", target: "[data-adhan-autoplay='regular']", with: "[data-tour='adhan-rotate-regular']" },
  { id: "pAdhanFajr", screen: "settings", settingsView: "adhan-audio", target: "[data-tour='adhan-head-fajr']", with: "[data-tour='adhan-modes-fajr']" },
  { id: "pAdhanDelay", screen: "settings", settingsView: "adhan-audio", target: "[data-adhan-day-times]" },
  { id: "pWeekly", screen: "settings", settingsView: "weekly-schedule", target: "[data-holiday-start]" },
  { id: "pAdhkarMaster", screen: "settings", settingsView: "audio-adhkar", target: "[data-audio-adhkar-master]", with: "[data-audio-schedule-row='misc']" },
  { id: "pAdhkarReciter", screen: "settings", settingsView: "audio-adhkar", settingsPage: "morning", target: "[data-section-reciter='morning']" },
  { id: "pAdhkarPause", screen: "settings", settingsView: "audio-adhkar", settingsPage: "morning", target: "[data-adhan-pause-note]" },
  { id: "pOccasions", screen: "settings", settingsView: "audio-adhkar", settingsPage: "misc", target: "[data-occasions-switch]", with: "[data-occasion-today]" },
  { id: "pHijri", screen: "settings", settingsView: "audio-adhkar", settingsPage: "misc", target: "#hijri-adjustment" },
];

/**
 * Steps 33–40: Reminders and the home-screen widget, straight on from step 32 — Settings → «التذكيرات
 * والودجت», top to bottom. Lit only: no reminder turned on, nothing scheduled, no widget added, no
 * background changed, no preview opened.
 */
const REMINDER_STEPS: readonly TourStep[] = [
  { id: "rMaster", screen: "settings", settingsView: "reminders", target: "[data-reminders-master]" },
  { id: "rTimed", screen: "settings", settingsView: "reminders", target: "[data-timed-content]" },
  { id: "rCategories", screen: "settings", settingsView: "reminders", target: "[data-reminder-categories]" },
  { id: "rSchedule", screen: "settings", settingsView: "reminders", target: "[data-tour='reminder-schedule']" },
  { id: "rFullScreen", screen: "settings", settingsView: "reminders", target: "[data-reminder-fullscreen]" },
  { id: "rPreview", screen: "settings", settingsView: "reminders", target: "[data-reminder-preview]" },
  { id: "rBackground", screen: "settings", settingsView: "reminders", target: "[data-reminder-background]" },
  { id: "rWidget", screen: "settings", settingsView: "reminders", target: "[data-widget-info]" },
];

/** The guided tour: one continuous sequence of 40 steps. */
export const TOUR_STEPS: readonly TourStep[] = [...ESSENTIAL_STEPS, ...PRAYER_STEPS, ...REMINDER_STEPS];
/** Where the Prayer and Adhan part starts (step 16). */
export const PRAYER_SECTION_START = ESSENTIAL_STEPS.length;
