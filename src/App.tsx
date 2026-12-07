import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useScreenNavigation } from "./lib/useScreenNavigation";
import { ThemeProvider } from "./theme/ThemeContext";
import { LanguageProvider, useLanguage } from "./theme/LanguageContext";
import { PaletteProvider } from "./theme/PaletteContext";
import { LookProvider } from "./theme/LookContext";
import { setLookSuspended } from "./theme/looks";
import { QuranReciterProvider } from "./theme/QuranReciterContext";
import { DeviceFrame } from "./components/DeviceFrame";
import { AppShell } from "./components/AppShell";
import { TopBar } from "./components/TopBar";
import { LogoHeader } from "./components/LogoHeader";
import { DateTimeStrip } from "./components/DateTimeStrip";
import { PrayerTimesPanel } from "./components/PrayerTimesPanel";
import { BottomNav } from "./components/BottomNav";
import { QuranNavContext } from "./lib/quranNav";
import { hifzOnboardingStage, loadHifzOnboarding } from "./lib/hifzOnboarding";
import { loadHifzMethod } from "./lib/hifzMethod";
import type { TestKind } from "./lib/hifzTests";
import { AdhkarNavContext } from "./lib/adhkarNav";
import { DailyProgressCard } from "./components/HomeDashboard";
import { HomeActivePlayback } from "./components/HomeAudioPlayer";
import { HomeDailyPicksCard } from "./components/HomeDailyPicksCard";
import type { OpenReminderRequest } from "./lib/reminderOpenRequests";
import type { QuranTarget } from "./components/QuranReaderScreen";
import type { HifzMapMemory } from "./components/HifzMemorizedScreen";
import type { SearchTarget } from "./lib/globalSearch";
import { loadQuranPosition, restoreQuranPosition, snapshotQuranPosition } from "./lib/quranReading";
import { LocationChangePrompt } from "./components/LocationChangePrompt";
import { useLocationChangeDetector } from "./lib/useLocationChangeDetector";
import { labels } from "./data/content";
import { useDateTime } from "./lib/useDateTime";
import { loadInstallationAnchorDateKey, saveInstallationAnchorDateKey } from "./lib/dailyContentProgress";
import type { WrittenAdhkarCategoryKey } from "./data/written-adhkar";
import type { WrittenSearchResult } from "./components/WrittenAdhkarSearchScreen";
import type { AudioAdhkarList } from "./components/AudioAdhkarScreen";
import { startFloatingOpenRouteRequests, startFloatingTasbeehSync } from "./lib/floatingTasbeehSync";
import { FloatingTasbeeh } from "./lib/floatingTasbeehBridge";
import { loadVoicePreferred, markFloatingHintSeen, saveOverlayPermissionDeclined, showFloatingTasbeeh, tasbeehLaunchTarget } from "./lib/tasbeehLaunch";
import { TasbeehFirstTapHint } from "./components/TasbeehFirstTapHint";
import { isAudioAdhkarNativeAvailable } from "./lib/audioAdhkarNative";
import { startPrayerNotificationSync, syncPrayerNotifications } from "./lib/prayerNotifications";
import { discardLegacyCalculationOverrides } from "./lib/legacyCalculationSettings";
import { discardRetiredAdhanDayTimes } from "./lib/weeklySchedule";
import { RemindersNative, isRemindersNativeAvailable } from "./lib/remindersNative";
import type { ShownReminder } from "./lib/remindersNative";
import { requestOpenReminder, subscribeOpenReminderRequests } from "./lib/reminderOpenRequests";
// Eager, not lazy: the launch intro must be in the very first paint, or the Home Screen shows before it.
import { StartupHadithOverlay } from "./components/StartupHadithOverlay";
import { dismissStartupOverlay, holdLaunchCover, startupIntroWillShow } from "./lib/startupOverlay";
import type { LaunchCoverHold } from "./lib/startupOverlay";
import { QuranJourneyNative, isJourneyNativeAvailable } from "./lib/quranJourneyNative";
import { isHifzNotifyNativeAvailable } from "./lib/hifzNotifyNative";
import { deliverAppRoute, parseAppRoute, subscribeAppRoutes, takeAppRoute } from "./lib/notificationRoutes";
import type { AppRoute } from "./lib/notificationRoutes";
import { OnboardingTour } from "./components/OnboardingTour";
import { tourPlace, type TourStep } from "./lib/tourSteps";
import type { SettingsView } from "./components/SettingsScreen";
import type { AudioAdhkarSettingsPage } from "./components/AudioAdhkarSettingsView";
import { saveOnboardingState, shouldAutoShowTour, subscribeTourReplay } from "./lib/onboarding";
import { notifyIntroClosed, subscribeIntroClosed, subscribeIntroReplay } from "./lib/introFilm";
import { reportReadingSession } from "./lib/encouragementActivity";

// DITHAR's film (components/IntroFilm.tsx), watched from Settings → «جولة داخل التطبيق»: its own chunk,
// fetched only when it is opened. It is not part of the first launch.
type IntroFilmProps = { firstLaunch: boolean; onShown?: () => void; onClose: (how: "finished" | "skipped") => void };
const loadIntroFilm = (): Promise<{ default: React.ComponentType<IntroFilmProps> }> =>
  import("./components/IntroFilm").catch(() => ({
    // Couldn't load: never stand between the user and Home.
    default: function IntroUnavailable({ onClose }: IntroFilmProps) {
      useEffect(() => onClose("skipped"), [onClose]);
      return null;
    },
  }));
const IntroFilm = lazy(loadIntroFilm);
import type { JourneyOpen } from "./lib/quranJourneyNative";

// Every screen except Home is loaded lazily, in its own chunk, fetched only
// the first time the user actually navigates there — Home is the one
// screen guaranteed to be needed at startup, so it alone stays a static
// import. Named exports need the .then() remap since React.lazy expects a
// module with a default export. Behavior is unchanged: AppRouter still
// picks exactly one of these to render, exactly as before.
//
// Each loader is kept as its own named function (rather than inlined into
// `lazy(...)`) so the SAME function can also be called directly, ahead of
// time, from the idle-prefetch effect below — `import()` for a module
// that's already loaded/loading just returns the cached promise instead
// of firing a second network request, so calling a loader early here and
// having React.lazy call it again later never double-fetches anything.
const loadTasbeehScreen = () => import("./components/TasbeehScreen").then((m) => ({ default: m.TasbeehScreen }));
const loadWrittenAdhkarScreen = () =>
  import("./components/WrittenAdhkarScreen").then((m) => ({ default: m.WrittenAdhkarScreen }));
const loadWrittenAdhkarReader = () =>
  import("./components/WrittenAdhkarReader").then((m) => ({ default: m.WrittenAdhkarReader }));
const loadWrittenAdhkarSearchScreen = () =>
  import("./components/WrittenAdhkarSearchScreen").then((m) => ({ default: m.WrittenAdhkarSearchScreen }));
const loadSettingsScreen = () => import("./components/SettingsScreen").then((m) => ({ default: m.SettingsScreen }));
const loadAudioAdhkarModule = () => import("./components/AudioAdhkarScreen");
const loadAdhkarScreen = () => import("./components/AdhkarScreen").then((m) => ({ default: m.AdhkarScreen }));
const loadSpiritualReminderView = () => import("./components/SpiritualReminderView").then((m) => ({ default: m.SpiritualReminderView }));
const SpiritualReminderView = lazy(loadSpiritualReminderView);

const TasbeehScreen = lazy(loadTasbeehScreen);
const WrittenAdhkarScreen = lazy(loadWrittenAdhkarScreen);
const WrittenAdhkarReader = lazy(loadWrittenAdhkarReader);
const WrittenAdhkarSearchScreen = lazy(loadWrittenAdhkarSearchScreen);
const SettingsScreen = lazy(loadSettingsScreen);
const AdhkarScreen = lazy(loadAdhkarScreen);
const AudioAdhkarScreen = lazy(() => loadAudioAdhkarModule().then((m) => ({ default: m.AudioAdhkarScreen })));
const AudioAdhkarListScreen = lazy(() => loadAudioAdhkarModule().then((m) => ({ default: m.AudioAdhkarListScreen })));
// The Qur'an reader brings the Mushaf text (~1.3 MB) with it, so it is only loaded when opened.
const HifzScreen = lazy(() => import("./components/HifzScreen").then((m) => ({ default: m.HifzScreen })));
const HifzMemorizedScreen = lazy(() => import("./components/HifzMemorizedScreen").then((m) => ({ default: m.HifzMemorizedScreen })));
const HifzPlanScreen = lazy(() => import("./components/HifzPlanScreen").then((m) => ({ default: m.HifzPlanScreen })));
const HifzTestsScreen = lazy(() => import("./components/HifzTestsScreen").then((m) => ({ default: m.HifzTestsScreen })));
const HifzPrayerScreen = lazy(() => import("./components/HifzPrayerScreen").then((m) => ({ default: m.HifzPrayerScreen })));
const HifzMethodsScreen = lazy(() => import("./components/HifzMethodsScreen").then((m) => ({ default: m.HifzMethodsScreen })));
const QuranGatewayScreen = lazy(() => import("./components/QuranGatewayScreen").then((m) => ({ default: m.QuranGatewayScreen })));
const QuranReaderScreen = lazy(() => import("./components/QuranReaderScreen").then((m) => ({ default: m.QuranReaderScreen })));
// Global search searches the Mushaf text too, so it is loaded only when opened.
const GlobalSearchScreen = lazy(() => import("./components/GlobalSearchScreen").then((m) => ({ default: m.GlobalSearchScreen })));

// Fetches a lazy screen's chunk ahead of the user actually navigating to
// it, once the browser is idle (never competing with the current screen's
// own render/paint work) — so by the time they tap the nav item, the
// chunk is already cached and Suspense resolves on the same tick instead
// of waiting on a network round trip. `requestIdleCallback` isn't in
// Safari, hence the timeout fallback; the failure catch is because a
// prefetch that's interrupted (e.g. the user navigates away first) should
// never surface as an unhandled rejection — the real navigation's own
// lazy() call just falls back to loading it normally.
function preloadOnIdle(loader: () => Promise<unknown>) {
  const run = () => {
    loader().catch(() => {});
  };
  if (typeof window === "undefined") return;
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run);
  } else {
    window.setTimeout(run, 200);
  }
}

// Shown for the brief moment a lazy screen's chunk is being fetched — just
// the same frame chrome every screen already renders first (see
// DeviceFrame/AppShell/TopBar below), so the transition never drops to a
// bare blank page. On a bundled production build this chunk fetch is
// typically imperceptible; this only guards the rare slow-network case.
function ScreenFallback() {
  return (
    <DeviceFrame>
      <AppShell>
        <TopBar />
      </AppShell>
    </DeviceFrame>
  );
}

// Resolving `language` -> the right content object happens once, here —
// InsightCard/PrayerTimesPanel/BottomNav stay simple/localization-agnostic,
// they just render whatever strings they're given.
//
// `onNavigateToTasbeeh`/`onNavigateToWritten` are the only additions
// needed to make BottomNav's السبحة/Tasbeeh and الأذكار المكتوبة/Written
// Adhkar items actually navigate — everything else in this function is
// unchanged from the approved Home Screen.
function HomeScreen({
  onNavigateToTasbeeh,
  onNavigateToWritten,
  onNavigateToSettings,
  onNavigateToAudio,
  onOpenDailyPick,
  onOpenWird,
  onOpenSearch,
}: {
  onOpenSearch: () => void;
  onNavigateToTasbeeh: () => void;
  onNavigateToWritten: () => void;
  onNavigateToSettings: () => void;
  onNavigateToAudio: () => void;
  onOpenDailyPick: (request: OpenReminderRequest) => void;
  onOpenWird: (section: "morning" | "evening") => void;
}) {
  const { language } = useLanguage();
  const t = labels[language];

  // Date & Time foundation — device clock + device timezone only (see
  // src/lib/dateTime.ts), the single source of truth for today's date and
  // the current time. `dateKey` is this same hook's stable LOCAL-calendar-
  // day identity ("YYYY-MM-DD"); Lataif/Hadith's own daily rotation below
  // is derived from it instead of each keeping its own separate UTC-epoch-
  // day calculation, so the day flips at the device's actual local
  // midnight rather than at UTC midnight. `date` feeds PrayerTimesPanel's
  // real calculation below (which LOCAL day to calculate for) — it reuses
  // this one foundation for "today" rather than creating its own.
  // PrayerTimesPanel gets its own timezone from useCoordinates instead of
  // from here — see that hook's own comment for why it's paired with
  // location, not with the device clock. This file's own daily-content
  // logic below is the ONLY thing that also derives an installation-day
  // number from `dateKey`; it never feeds back into `date`/PrayerTimesPanel.
  const { dateKey, date } = useDateTime(language);

  // Installation-based Day 1 anchor for Lataif/Hadith rotation: the local
  // dateKey of THIS INSTALL's first-ever launch, so every new user starts
  // at item #1 regardless of today's actual calendar date (see
  // src/lib/dailyContentProgress.ts for the full design rationale). Read
  // synchronously once via a useState initializer, the same
  // read-in-useState/write-in-useEffect split useCoordinates.ts already
  // uses for its own persisted location state (resolveActiveLocationRecord
  // in useState, saveLastActiveLocation in an effect) — never written
  // directly during render. Falls back to the CURRENT `dateKey` when no
  // anchor exists yet (this mount is the genuine first launch); the effect
  // below then persists exactly that value, once.
  const [installationAnchorDateKey] = useState(() => loadInstallationAnchorDateKey() ?? dateKey);
  // Prayer times are automatic now — drop any method/madhab choice an older
  // version stored (nothing reads it; this just keeps storage clean).
  useEffect(() => discardLegacyCalculationOverrides(), []);
  // The Adhan time by day was removed — drop any delays an older version stored.
  useEffect(() => discardRetiredAdhanDayTimes(), []);
  useEffect(() => {
    if (loadInstallationAnchorDateKey() === null) {
      saveInstallationAnchorDateKey(installationAnchorDateKey);
    }
  }, [installationAnchorDateKey]);
  // (The anchor is still kept: it is this install's Day 1 for any daily
  // rotation, even though the Home cards that used it were replaced.)

  // Step 5: location-change detection. Runs only while Home is mounted
  // (see useLocationChangeDetector.ts's own comment on this scoping
  // trade-off). `refreshToken` is passed as PrayerTimesPanel's `key` —
  // the same force-remount idiom AppRouter's own screen-switch routing
  // already uses (`key={screen}`) — so a CONFIRMED location update makes
  // PrayerTimesPanel's useCoordinates() re-read the freshly-saved
  // location instead of staying on its stale mount-time snapshot.
  const locationChange = useLocationChangeDetector();

  return (
    <DeviceFrame scrollLocked={locationChange.pending !== null} wallpaper>
      <AppShell>
        <TopBar showExitButton onOpenSearch={onOpenSearch} />
        <LogoHeader />
        <DateTimeStrip className="mt-1 [@media(max-height:940px)]:mt-0" />

        {/* The Quranic Insight and Hadith cards used to sit here; their
            content now reaches the user through the widget, reminders and
            the full-screen reflection (lib/reminderContent.ts — the Wamdat
            Lataif and the Hadith library are unchanged). In their place: */}
        {/* The dashboard fills the height between the header and the bottom
            navigation: the prayer times first — the main panel, with the
            Morning and Evening lamps — growing to take all the room left,
            then the dhikr player's controls while something actually plays,
            «مختارات اليوم» (a preview of the widget's item, which it opens) and today's counts.
            On a short phone or with large text everything keeps its natural
            size, and the screen scrolls inside its frame. */}
        <div className="dithar-home-dashboard" data-home-dashboard="">
          <PrayerTimesPanel key={locationChange.refreshToken} date={date} variant="hero" onOpenWird={onOpenWird} />
          <HomeActivePlayback />
          <HomeDailyPicksCard onOpen={onOpenDailyPick} />
          <DailyProgressCard />
        </div>

        <BottomNav
          className="mt-auto pt-1.5"
          onSelect={(key) => {
            if (key === "tasbih") onNavigateToTasbeeh();
            if (key === "written") onNavigateToWritten();
            if (key === "settings") onNavigateToSettings();
            if (key === "audio") onNavigateToAudio();
          }}
        />
      </AppShell>

      <LocationChangePrompt
        open={locationChange.pending !== null}
        title={t.locationChangeTitle}
        body={t.locationChangeBody}
        confirmLabel={t.locationChangeConfirm}
        declineLabel={t.locationChangeDecline}
        onConfirm={locationChange.confirmUpdate}
        onDecline={locationChange.decline}
      />
    </DeviceFrame>
  );
}

type Screen = "home" | "tasbeeh" | "adhkar" | "written" | "written-reader" | "written-search" | "settings" | "audio" | "audio-list" | "quran" | "search" | "quran-gateway" | "hifz" | "hifz-methods" | "hifz-memorized" | "hifz-plan" | "hifz-tests" | "hifz-prayer";

// Minimal in-memory screen switcher — no router dependency added. Screens
// don't keep their own transient state across a switch (theme/language are
// separate app-wide preferences and DO persist — see
// lib/appearancePreferences.ts): navigating away and back
// unmounts/remounts, so e.g. the domino reader's progress resets each
// visit.
//
// `writtenCategory` is the one extra piece of navigation state the
// Written Adhkar flow needs (Home -> Written Adhkar -> Category ->
// Reader) — which category the reader should open. It's set right before
// switching to "written-reader" and simply left as-is when navigating
// back to "written" (the category list doesn't read it).
//
// Every branch's returned screen is wrapped in the SAME
// `dithar-app-transition` element, keyed by `screen` — that key is what
// makes React remount (and so replay the fade-in) on every navigation,
// giving one unified transition language across all sections without
// touching HomeScreen's or TasbeehScreen's own markup at all: this only
// wraps their already-existing output at the router boundary.
function AppRouter() {
  // `setScreen` keeps its old name and call shape but now also records a
  // back stack (see lib/useScreenNavigation.ts) so system Back — Android's
  // hardware/gesture button and the browser's — returns to the previous
  // screen instead of leaving the app.
  const { screen, navigate: setScreen, back } = useScreenNavigation<Screen>("home");
  // «اختبر محفوظك» (Phase 5): opened from the journey (choose a kind) or from «خطتي» after memorizing (after-new).
  const [hifzTestKind, setHifzTestKind] = useState<TestKind | null>(null);
  // D11: a daily check opens on the passage tapped in «خطتي» (its place key).
  const [hifzTestPlace, setHifzTestPlace] = useState<string | null>(null);
  const openHifzTests = useCallback(
    (kind: TestKind | null, place: string | null = null) => {
      setHifzTestKind(kind);
      setHifzTestPlace(place);
      setScreen("hifz-tests");
    },
    [setScreen],
  );
  const [writtenCategory, setWrittenCategory] = useState<WrittenAdhkarCategoryKey>("morning");
  // While the Written Adhkar reader is open, no Encouragement & Dhikr reminder interrupts it (lib/encouragementReminders.ts).
  const readingOpen = screen === "written-reader";
  useEffect(() => {
    reportReadingSession(readingOpen);
    return () => reportReadingSession(false);
  }, [readingOpen]);
  // The Mushaf keeps its own appearance: the appearance theme (look) and the wallpaper never reach it
  // (theme/looks.ts LOOK_OFF_ATTRIBUTE). Set before paint, so it never shows a frame in the look's colours.
  useLayoutEffect(() => setLookSuspended(screen === "quran"), [screen]);

  // Android only: schedules prayer-time notifications from the saved
  // choices and keeps them current (launch, return to the app, location
  // changes — see lib/prayerNotifications.ts); a language change re-syncs
  // too, since each notification's text is in the interface language.
  const { language } = useLanguage();
  useEffect(() => startPrayerNotificationSync(), []);
  const languageSynced = useRef(language);
  useEffect(() => {
    if (languageSynced.current === language) return;
    languageSynced.current = language;
    void syncPrayerNotifications(new Date(), language).catch(() => {});
    // The Misc "paused for prayer" notifications are in the interface language too.
    if (isAudioAdhkarNativeAvailable()) void import("./lib/audioAdhkarSchedules").then((m) => m.syncAudioAdhkarSchedules()).catch(() => {});
    // So are reminders, the widget's text and the end-of-day summary.
    if (isRemindersNativeAvailable()) void import("./lib/remindersSync").then((m) => Promise.all([m.syncReminders({ withPool: true }), m.syncSummary(), m.syncTimedNotifications(), m.syncEncouragementReminders()])).catch(() => {});
    // And the Qur'an Journey's daily notification.
    if (isJourneyNativeAvailable()) void import("./lib/quranJourneyNotify").then((m) => m.syncJourneyNotice()).catch(() => {});
    // And the Hifz daily reminder.
    if (isHifzNotifyNativeAvailable()) void import("./lib/hifzNotify").then((m) => m.syncHifzNotices()).catch(() => {});
  }, [language]);
  // Android only: the Hifz daily reminder's prepared days (lib/hifzNotify.ts), kept current on every
  // plan, map, method or setting change and on every return to the app.
  useEffect(() => {
    if (!isHifzNotifyNativeAvailable()) return;
    let live = true;
    let stop = () => {};
    void import("./lib/hifzNotify")
      .then((m) => {
        if (live) stop = m.startHifzNotifySync();
      })
      .catch(() => {});
    return () => {
      live = false;
      stop();
    };
  }, []);
  // The specific Dhikr/dua a global search result pointed at — set ONLY
  // right before jumping into "written-reader" FROM a
  // search result (see handleSelectSearchResult below), read once by that
  // screen to scroll straight to it instead of starting at the top.
  // Explicitly cleared to `null` at every ORDINARY entry point into that
  // screen (the category tiles, the bottom-nav "written" tab) so a
  // stale target from a previous search never lingers into a normal visit.
  const [searchTargetItemId, setSearchTargetItemId] = useState<string | null>(null);
  // Which list the Audio Adhkar list screen shows — same pattern as
  // `writtenCategory` above.
  const [audioList, setAudioList] = useState<AudioAdhkarList>({ kind: "written", key: "morning" });
  // The navigation's المصحف item (on every screen, through QuranNavContext).
  // The reader opens at the saved reading position — read each time the
  // section opens (also when Back returns to it), never a stale copy — or
  // at the beginning of the Mushaf before any reading.
  // A global-search result can open the Mushaf at a verse, marked, or with the verse's Tafsir over it
  // (openSearchTarget below); every ordinary way into the Mushaf opens at the saved reading position.
  const [quranTarget, setQuranTarget] = useState<QuranTarget | null>(null);
  // «المصحف» in the navigation (Phase 2, 2026-12-04) opens a full screen with two doors —
  // «قراءة القرآن» and «الحفظ والمراجعة» (components/QuranGatewayScreen.tsx). Search results, the
  // daily-reading notification and the tour still open the reader directly.
  // `readerFromGateway`: the reader's own Back button returns to the gateway when it was opened from
  // there (system Back does so through the stack); from anywhere else it returns Home, as before.
  const [readerFromGateway, setReaderFromGateway] = useState(false);
  const openQuran = useCallback(() => setScreen("quran-gateway"), [setScreen]);
  const openReaderFromGateway = useCallback(() => {
    setQuranTarget(null);
    setReaderFromGateway(true);
    setScreen("quran");
  }, [setScreen]);
  // Every way into the reader other than the gateway: its Back button goes Home, as before.
  // (Adjusted while rendering, on a change of screen — not in an effect.)
  // «محفوظي» → the Mushaf at a passage (2026-12-05): opened to look only (`keepPosition`, so
  // «متابعة القراءة» never moves), and Back returns to the same juz', surah or page of the map, at
  // the same scroll. The map's place is kept here in memory only, never stored.
  const [hifzMapResume, setHifzMapResume] = useState<HifzMapMemory | null>(null);
  const [readerFromHifzMap, setReaderFromHifzMap] = useState(false);
  const openQuranFromHifzMap = useCallback(
    (at: { surah: number; ayah: number }, memory: HifzMapMemory) => {
      setHifzMapResume(memory);
      setReaderFromHifzMap(true);
      setQuranTarget({ surah: at.surah, ayah: at.ayah, keepPosition: true });
      setScreen("quran");
    },
    [setScreen],
  );
  const [seenScreen, setSeenScreen] = useState(screen);
  if (seenScreen !== screen) {
    setSeenScreen(screen);
    if (screen !== "quran" && screen !== "quran-gateway") setReaderFromGateway(false);
    if (screen !== "quran") {
      setReaderFromHifzMap(false);
      // A look-only target never outlives its visit: the next ordinary opening saves as before.
      if (quranTarget?.keepPosition) setQuranTarget(null);
    }
    if (screen !== "quran" && screen !== "hifz-memorized") setHifzMapResume(null);
  }
  // The navigation's الأذكار item (on every screen, through AdhkarNavContext): the Adhkar screen's two cards.
  const openAdhkar = useCallback(() => setScreen("adhkar"), [setScreen]);
  const [settingsStart, setSettingsStart] = useState<SettingsStart>({ view: "menu", n: 0 });
  // The «السبحة» tab (lib/tasbeehLaunch.ts): the floating counter where it can run — the one
  // running instance, never a second — otherwise the in-app counter; the first time on a phone
  // that can float, a one-time hint first (TasbeehFirstTapHint).
  const [tasbeehHint, setTasbeehHint] = useState<{ needsPermission: boolean } | null>(null);
  const [tasbeehListen, setTasbeehListen] = useState(false);
  const openInAppTasbeeh = useCallback(() => {
    setTasbeehListen(loadVoicePreferred());
    setScreen("tasbeeh");
  }, [setScreen]);
  const openTasbeeh = useCallback(() => {
    const target = tasbeehLaunchTarget();
    if (target === "in-app") {
      openInAppTasbeeh();
      return;
    }
    if (target === "hint") {
      Promise.resolve()
        .then(() => FloatingTasbeeh.isOverlayPermissionGranted())
        .then(
        ({ granted }) => setTasbeehHint({ needsPermission: !granted }),
        () => setTasbeehHint({ needsPermission: true }),
      );
      return;
    }
    void showFloatingTasbeeh().then((shown) => {
      if (shown === "in-app") openInAppTasbeeh();
    });
  }, [openInAppTasbeeh]);
  const openTasbeehSettings = useCallback(() => {
    setSettingsStart((s) => ({ view: "tasbeeh", n: s.n + 1 }));
    setScreen("settings");
  }, [setScreen]);
  const audioNav = {
    onNavigateHome: () => setScreen("home"),
    onNavigateToTasbeeh: openTasbeeh,
    onNavigateToWritten: () => setScreen("written"),
    onNavigateToSettings: () => openSettingsMenu(),
    onNavigateToAudio: () => setScreen("audio"),
  };

  // A tapped notification (or the Floating Tasbeeh menu's «الإعدادات») opens its own screen
  // (lib/notificationRoutes.ts): the one taken before this router existed is its first screen —
  // applied before the first paint, so Home is never seen first — and later ones navigate.
  // Settings opened on Statistics (the end-of-day summary); `n` remounts it for a new request.
  const openRoute = useCallback(
    (route: AppRoute) => {
      switch (route.kind) {
        case "settings":
        case "statistics":
          // "settings" comes only from the floating counter's «الإعدادات»: its own page, Settings → السبحة.
          setSettingsStart((s) => ({ view: route.kind === "statistics" ? "statistics" : "tasbeeh", n: s.n + 1 }));
          setScreen("settings");
          return;
        case "prayer":
          setScreen("home");
          // Home's top is the prayer times: brought into view if Home was scrolled.
          window.requestAnimationFrame(() => document.querySelector("[data-prayer-panel]")?.scrollIntoView?.({ block: "start" }));
          return;
        case "tasbeeh":
          // The floating counter's notification: the same as the «السبحة» tab.
          openTasbeeh();
          return;
        case "audio":
          setScreen("audio");
          return;
        case "audio-list":
          setAudioList(route.section === "misc" ? { kind: "various" } : { kind: "written", key: route.section });
          setScreen("audio-list");
          return;
        case "hifz-plan":
          // The Hifz daily reminder: «خطتي» on today's plan. Opening it completes and records nothing.
          setScreen("hifz-plan");
          return;
      }
    },
    [setScreen, openTasbeeh],
  );
  useLayoutEffect(() => {
    const first = takeAppRoute();
    if (first) openRoute(first);
    return subscribeAppRoutes(() => {
      const next = takeAppRoute();
      if (next) openRoute(next);
    });
  }, [openRoute]);
  // The first-time guided tour (components/OnboardingTour.tsx): it starts on Home and opens the screens
  // its steps are on (Adhkar, Tasbeeh, the Mushaf, Settings), so it is hosted here, above the screens.
  // Automatically once for a new install — after the launch intro has gone and only when nothing else is
  // open (a reminder or insight opened from a notification comes first: the tour then waits for the next
  // launch) — and on request from Settings. It never presses or plays anything; when it ends the app
  // returns Home and the Mushaf's reading position is put back as it was (opening the reader saves it).
  const [tourOpen, setTourOpen] = useState(false);
  // The film (opened from Settings) comes first: when it closes, a waiting tour gets its turn.
  const [introClosed, setIntroClosed] = useState(0);
  useEffect(() => subscribeIntroClosed(() => setIntroClosed((n) => n + 1)), []);
  useEffect(() => {
    if (screen !== "home" || tourOpen || !shouldAutoShowTour()) return;
    let timer = 0;
    const check = (waited: number) => {
      // The launch Hadith (and the film) are waited for — on a new install's first launch the Hadith is still
      // on screen when Home is ready. Anything a notification opened comes first: the tour waits for the next launch.
      if (document.querySelector("[data-spiritual-reminder], [data-reminder-loading], [data-journey-leaf], [data-journey-loading], [data-basair]")) return;
      if (document.querySelector("[data-startup-overlay], [data-intro-film]")) {
        if (waited < 15_000) timer = window.setTimeout(() => check(waited + 600), 600);
        return;
      }
      setTourOpen(true);
    };
    timer = window.setTimeout(() => check(1200), 1200);
    return () => window.clearTimeout(timer);
  }, [screen, tourOpen, introClosed]);
  useEffect(
    () =>
      subscribeTourReplay(() => {
        setScreen("home");
        window.setTimeout(() => setTourOpen(true), 450);
      }),
    [setScreen],
  );
  const tourPosition = useRef<string | null>(null);
  useEffect(() => {
    if (tourOpen) tourPosition.current = snapshotQuranPosition();
  }, [tourOpen]);
  const closeTour = useCallback(
    (how: "finished" | "skipped") => {
      saveOnboardingState(how);
      setTourOpen(false);
      setScreen("home");
      const saved = tourPosition.current;
      restoreQuranPosition(saved);
      // The reader may still save as it unmounts: put it back once more after Home is showing.
      window.setTimeout(() => restoreQuranPosition(saved), 400);
    },
    [setScreen],
  );

  // Ordinary visits to Settings start at its menu: a notification's page applies to its own opening only.
  const openSettingsMenu = useCallback(() => {
    setSettingsStart((st) => (st.view === "menu" ? st : { view: "menu", n: st.n + 1 }));
    setScreen("settings");
  }, [setScreen]);
  // The guided tour opens each step's screen; on Settings, the page (and Audio Adhkar section) it explains.
  // A plain function: the tour keeps the latest one itself, so it needn't be memoized here.
  function tourNavigate(step: TourStep) {
    const { screen: to, settingsView: view = "menu", settingsPage: page } = step;
    if (to === "settings") setSettingsStart((st) => settingsStartFor(st, view, page));
    if (to === "quran") setQuranTarget(null);
    if (to === "tasbeeh") setTasbeehListen(false); // the tour never starts the microphone
    setScreen(to);
  }

  // A global-search result opens its own place (lib/globalSearch.ts SearchTarget).
  function openSearchTarget(target: SearchTarget) {
    switch (target.kind) {
      case "quran":
        setQuranTarget({ surah: target.surah, ayah: target.ayah, found: target.found && target.found.length > 0 ? target.found : undefined });
        setScreen("quran");
        return;
      case "tafsir":
        setQuranTarget({ surah: target.surah, ayah: target.ayah, tafsir: target.book });
        setScreen("quran");
        return;
      case "written":
        handleSelectSearchResult({ kind: "written", category: target.category, itemId: target.itemId });
        return;
      case "reminder":
        // The same full-screen view a tapped widget or «مختارات اليوم» opens, over the search.
        requestOpenReminder({ id: target.id, commentId: null });
        return;
      case "settings":
        setSettingsStart((st) => ({ view: target.view, n: st.n + 1 }));
        setScreen("settings");
        return;
    }
  }

  function handleSelectSearchResult(result: WrittenSearchResult) {
    setSearchTargetItemId(result.itemId);
    setWrittenCategory(result.category);
    setScreen("written-reader");
  }

  // Warms the chunk for whichever screen is the
  // likely NEXT hop from wherever the user currently is, once the browser
  // is idle. This is what makes Home -> Settings/Tasbeeh and
  // Written -> Reader feel instant instead of waiting on a chunk
  // fetch triggered only at the moment of navigation. Deliberately not
  // "prefetch everything from Home": screens two hops away (the reader,
  // the search screen) only get warmed once the user has
  // actually entered that flow, so the initial idle work stays small.
  useEffect(() => {
    if (screen === "home") {
      preloadOnIdle(loadAdhkarScreen);
      preloadOnIdle(loadTasbeehScreen);
      preloadOnIdle(loadWrittenAdhkarScreen);
      preloadOnIdle(loadSettingsScreen);
    } else if (screen === "written") {
      preloadOnIdle(loadWrittenAdhkarReader);
      preloadOnIdle(loadWrittenAdhkarSearchScreen);
    }
  }, [screen]);

  // Every screen's BottomNav reaches the Mushaf through this one provider.
  const routed = (() => {
    if (screen === "tasbeeh") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <TasbeehScreen onClose={back} onOpenSettings={openTasbeehSettings} autoListen={tasbeehListen} />
          </Suspense>
        </div>
      );
    }
    if (screen === "adhkar") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <AdhkarScreen
              onOpenAudio={() => setScreen("audio")}
              onOpenWritten={() => setScreen("written")}
              onNavigateHome={() => setScreen("home")}
              onNavigateToTasbeeh={openTasbeeh}
              onNavigateToSettings={openSettingsMenu}
              onBack={back}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "written") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <WrittenAdhkarScreen
              onNavigateHome={() => setScreen("home")}
              onNavigateToTasbeeh={openTasbeeh}
              onNavigateToSettings={openSettingsMenu}
              onNavigateToAudio={() => setScreen("audio")}
              onSelectCategory={(key) => {
                setSearchTargetItemId(null);
                setWrittenCategory(key);
                setScreen("written-reader");
              }}
              onOpenSearch={() => setScreen("written-search")}
              onBack={() => setScreen("adhkar")}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "written-reader") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <WrittenAdhkarReader
              category={writtenCategory}
              onNavigateHome={() => setScreen("home")}
              onNavigateToTasbeeh={openTasbeeh}
              onNavigateToSettings={openSettingsMenu}
              onNavigateToAudio={() => setScreen("audio")}
              onBackToCategories={() => setScreen("written")}
              targetItemId={searchTargetItemId ?? undefined}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "written-search") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <WrittenAdhkarSearchScreen
              onBack={() => setScreen("written")}
              onNavigateHome={() => setScreen("home")}
              onNavigateToTasbeeh={openTasbeeh}
              onNavigateToSettings={openSettingsMenu}
              onNavigateToAudio={() => setScreen("audio")}
              onSelectResult={handleSelectSearchResult}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "audio") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <AudioAdhkarScreen
              {...audioNav}
              onBack={() => setScreen("adhkar")}
              onSelectCategory={(key) => {
                setAudioList(key === "misc" ? { kind: "various" } : { kind: "written", key });
                setScreen("audio-list");
              }}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "audio-list") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <AudioAdhkarListScreen
              {...audioNav}
              list={audioList}
              onBack={() => setScreen("audio")}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "quran") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <QuranReaderScreen
              start={quranTarget ?? quranStart()}
              onBack={() => setScreen(readerFromHifzMap ? "hifz-memorized" : readerFromGateway ? "quran-gateway" : "home")}
              onNavigate={(key) => {
                if (key === "home") setScreen("home");
                if (key === "tasbih") openTasbeeh();
                if (key === "written") setScreen("written");
                if (key === "settings") openSettingsMenu();
                if (key === "audio") setScreen("audio");
              }}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzScreen onBack={back} onMethods={() => setScreen("hifz-methods")} onMemorized={() => setScreen("hifz-memorized")} onPlan={() => setScreen("hifz-plan")} onTests={() => openHifzTests(null)} onPrayer={() => setScreen("hifz-prayer")} />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz-memorized") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzMemorizedScreen onBack={back} onOpenQuran={openQuranFromHifzMap} resume={hifzMapResume} />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz-plan") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzPlanScreen onBack={back} onMemorized={() => setScreen("hifz-memorized")} onMethods={() => setScreen("hifz-methods")} onTestNew={() => openHifzTests("after-new")} onDailyCheck={(place) => openHifzTests("daily-check", place)} />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz-tests") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzTestsScreen onBack={back} onMemorized={() => setScreen("hifz-memorized")} initialKind={hifzTestKind} initialPlace={hifzTestPlace} />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz-prayer") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzPrayerScreen onBack={back} onMemorized={() => setScreen("hifz-memorized")} />
          </Suspense>
        </div>
      );
    }
    if (screen === "hifz-methods") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <HifzMethodsScreen onBack={back} />
          </Suspense>
        </div>
      );
    }
    if (screen === "quran-gateway") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <QuranGatewayScreen
              onBack={() => setScreen("home")}
              onRead={openReaderFromGateway}
              onHifz={() => {
                // The Phase 1 questions first; once answered, choosing a method — and once chosen,
                // the journey as described, with the method shown and changeable.
                const answered = hifzOnboardingStage(loadHifzOnboarding()) === "complete";
                setScreen(answered && !loadHifzMethod().current ? "hifz-methods" : "hifz");
              }}
              onNavigate={(key) => {
                if (key === "home") setScreen("home");
                if (key === "tasbih") openTasbeeh();
                if (key === "settings") openSettingsMenu();
              }}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "search") {
      return (
        <div key={screen} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <GlobalSearchScreen
              onBack={() => setScreen("home")}
              onOpen={openSearchTarget}
              onNavigate={(key) => {
                if (key === "home") setScreen("home");
                if (key === "tasbih") openTasbeeh();
                if (key === "written") setScreen("written");
                if (key === "settings") openSettingsMenu();
                if (key === "audio") setScreen("audio");
              }}
            />
          </Suspense>
        </div>
      );
    }
    if (screen === "settings") {
      return (
        <div key={`${screen}:${settingsStart.n}`} className="dithar-app-transition">
          <Suspense fallback={<ScreenFallback />}>
            <SettingsScreen
              initialView={settingsStart.view}
              initialAudioAdhkarPage={settingsStart.page}
              onNavigateHome={() => setScreen("home")}
              onNavigateToTasbeeh={openTasbeeh}
              onNavigateToWritten={() => setScreen("written")}
              onNavigateToAudio={() => setScreen("audio")}
            />
          </Suspense>
        </div>
      );
    }
    return (
      <div key={screen} className="dithar-app-transition">
        <HomeScreen
          onOpenSearch={() => setScreen("search")}
          onNavigateToTasbeeh={openTasbeeh}
          onNavigateToWritten={() => setScreen("written")}
          onNavigateToSettings={openSettingsMenu}
          onNavigateToAudio={() => setScreen("audio")}
          // «مختارات اليوم» opens like a tap on the widget: the same full-screen
          // view, on the very item the card previews (the widget's own request).
          onOpenDailyPick={requestOpenReminder}
          onOpenWird={(section) => {
            setSearchTargetItemId(null);
            setWrittenCategory(section);
            setScreen("written-reader");
          }}
        />
      </div>
    );
  })();
  return (
    <QuranNavContext.Provider value={openQuran}>
      <AdhkarNavContext.Provider value={openAdhkar}>
        {routed}
        {tasbeehHint && (
          <TasbeehFirstTapHint
            needsPermission={tasbeehHint.needsPermission}
            onDismiss={() => setTasbeehHint(null)}
            onInApp={() => {
              markFloatingHintSeen();
              // Chose the in-app counter over giving the permission: the tab won't open Android's page unasked.
              if (tasbeehHint.needsPermission) saveOverlayPermissionDeclined(true);
              setTasbeehHint(null);
              openInAppTasbeeh();
            }}
            onContinue={() => {
              markFloatingHintSeen();
              setTasbeehHint(null);
              void showFloatingTasbeeh(true).then((shown) => {
                if (shown === "in-app") openInAppTasbeeh();
              });
            }}
          />
        )}
        {tourOpen && (
          <OnboardingTour
            onClose={closeTour}
            place={tourPlace(screen, settingsStart.view, settingsStart.page)}
            onNavigate={tourNavigate}
          />
        )}
      </AdhkarNavContext.Provider>
    </QuranNavContext.Provider>
  );
}

type SettingsStart = { view: SettingsView; page?: AudioAdhkarSettingsPage; n: number };

/** Settings opened at a guided-tour step's page: remounted (a new n) only when the page differs. */
function settingsStartFor(current: SettingsStart, view: SettingsView, page: AudioAdhkarSettingsPage | undefined): SettingsStart {
  return current.view === view && current.page === page ? current : { view, page, n: current.n + 1 };
}

/** Where the Qur'an section opens: the saved reading position, or the beginning of the Mushaf. */
function quranStart(): QuranTarget {
  const saved = loadQuranPosition();
  return saved ? { surah: saved.surah, ayah: saved.ayah } : { surah: 1, ayah: 1 };
}

// A reminder notification or the home-screen widget opened the app (Android):
// that reminder is shown full screen over whatever screen is open
// (SpiritualReminderView; lib/remindersSync.ts keeps native in step).
function ReminderOverlayHost() {
  // The reminder to show, as the widget/notification showed it: its id, the
  // DITHAR comment shown with it, and the very strings it drew (so exactly
  // that content opens — lib/reminderOpen.ts).
  // [tap] counts the opens: tapping the reminder that is already open still has to take native's cover away.
  const [openReminder, setOpenReminder] = useState<{ id: string; commentId: string | null; shown?: ShownReminder; tap: number } | null>(null);
  const tapCount = useRef(0);
  const nextTap = () => ++tapCount.current;
  // A tap on a notification or the widget opens its reminder DIRECTLY — never Home first:
  //  - native covers the WebView with the page colour before the activity draws, whatever state the app
  //    was in (ReminderOpenCover.kt), and takes the cover away when told the reminder has painted, below;
  //  - cold start: the launch cover (index.html) is also held from the first frame until native has said
  //    whether the app was opened from a reminder (consumeLaunchReminder); if it was, the cover stays
  //    until the reminder's view has painted, then goes — Home, mounted beneath, is never seen;
  //  - running (background or open): native's "openReminder" event opens the view over the current
  //    screen; its code is fetched ahead (idle), and while it loads an opaque cover stands in.
  // Taken in a layout effect that runs before the launch intro's (this host comes first in App), so the
  // intro can't remove the cover before the answer.
  const launchHold = useRef<LaunchCoverHold | null>(null);
  const launchReminderPending = useRef(false);
  useLayoutEffect(() => {
    if (!isRemindersNativeAvailable()) return;
    const hold = holdLaunchCover();
    launchHold.current = hold;
    return () => hold.cancel();
  }, []);
  // The reminder's view has painted: the cover can go (at once — the logo's time doesn't apply).
  const reminderPainted = useCallback(() => {
    launchReminderPending.current = false;
    launchHold.current?.release(true);
    if (isRemindersNativeAvailable()) void RemindersNative.reminderViewShown().catch(() => {});
  }, []);
  // Closing also covers a reminder that turned out to have nothing to show: it closes itself before it paints.
  const closeReminder = useCallback(() => {
    setOpenReminder(null);
    reminderPainted();
  }, [reminderPainted]);
  // The reminder the user tapped is what they came for: the launch intro steps aside at once.
  useEffect(() => {
    if (openReminder) dismissStartupOverlay();
  }, [openReminder]);
  // In-app requests (Home's «مختارات اليوم») take the very same path as a tapped notification.
  useEffect(
    () => subscribeOpenReminderRequests(({ id, commentId, shown }) => setOpenReminder({ id, commentId, shown, tap: nextTap() })),
    [],
  );
  useEffect(() => {
    if (!isRemindersNativeAvailable()) return;
    preloadOnIdle(loadSpiritualReminderView);
    const handle = RemindersNative.addListener("openReminder", ({ id, commentId, shown }) => setOpenReminder({ id, commentId: commentId ?? null, shown: shown ?? undefined, tap: nextTap() }));
    void RemindersNative.consumeLaunchReminder()
      .then(({ id, commentId, shown }) => {
        if (id) {
          launchReminderPending.current = true;
          setOpenReminder({ id, commentId: commentId ?? null, shown: shown ?? undefined, tap: nextTap() });
        } else if (!launchReminderPending.current) {
          // Not opened from a reminder: the launch goes on as usual (logo, intro, Home).
          launchHold.current?.release();
        }
      })
      .catch(() => launchHold.current?.release());
    return () => void handle.then((h) => h.remove());
  }, []);
  if (!openReminder) return null;
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[80]" style={{ background: "var(--color-bg)" }} aria-hidden="true" data-reminder-loading="" />}>
      <SpiritualReminderView
        key={`${openReminder.id}|${openReminder.commentId ?? ""}|${openReminder.shown?.text ?? ""}`}
        itemId={openReminder.id}
        commentId={openReminder.commentId}
        shownAs={openReminder.shown}
        onClose={closeReminder}
      />
      <AfterPaint key={openReminder.tap} onPainted={reminderPainted} />
    </Suspense>
  );
}

// A tapped notification that points at a screen (lib/notificationRoutes.ts): taken here, at the app's
// top level, from the first moment — before the router exists — so a cold start's route is never lost
// and the router opens on it. The launch intro steps aside at once (as for a tapped reminder): the
// user came for that screen. Pull-and-clear (startFloatingOpenRouteRequests): never applied twice.
function NotificationRouteHost() {
  useEffect(
    () =>
      startFloatingOpenRouteRequests((raw) => {
        const route = parseAppRoute(raw);
        if (!route) return;
        // The Floating Tasbeeh menu's «الإعدادات» is not a launch: the intro, if any, carries on as before.
        if (route.kind !== "settings") dismissStartupOverlay();
        deliverAppRoute(route);
      }),
    [],
  );
  return null;
}

const loadJourneyTafsirView = () => import("./components/basair/TafsirReadingView").then((m) => ({ default: m.VerseTafsirView }));
const JourneyTafsirView = lazy(loadJourneyTafsirView);

/** The verse a tap opens on: today's assignment (what the notification invited to — a missed day keeps the same page), else the tapped one. */
async function journeyVerse(tapped: JourneyOpen): Promise<{ surah: number; ayah: number } | null> {
  const [{ dailyAssignment }, { todayLocalDate }, { isValidVerse }] = await Promise.all([import("./lib/quranJourney"), import("./lib/stats"), import("./lib/quranMeta")]);
  const status = await dailyAssignment(todayLocalDate()).catch(() => null);
  const insight = status?.kind === "assigned" ? status.assignment.insight : tapped.insight;
  const [surah, ayah] = (insight ?? "").split(":").map(Number);
  return isValidVerse(surah, ayah) ? { surah, ayah } : null;
}

// The Qur'an Journey's daily notification opened the app (Android): Basa'ir opens over whatever
// screen is open, straight on the day's leaf — the assigned insight — never the Mushaf or
// Basa'ir's start first. Like a reminder: native covers the WebView until the insight has painted
// (journeyViewShown), and on a cold start the launch cover is held until native has answered.
// Opening counts nothing: the leaf counts the page once the insight has stayed on screen (TafsirReadingView).
function JourneyOpenHost() {
  const [open, setOpen] = useState<{ surah: number; ayah: number; tap: number } | null>(null);
  const tapCount = useRef(0);
  const launchHold = useRef<LaunchCoverHold | null>(null);
  useLayoutEffect(() => {
    if (!isJourneyNativeAvailable()) return;
    const hold = holdLaunchCover();
    launchHold.current = hold;
    return () => hold.cancel();
  }, []);
  const shown = useCallback(() => {
    launchHold.current?.release(true);
    if (isJourneyNativeAvailable()) void QuranJourneyNative.journeyViewShown().catch(() => {});
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    shown();
  }, [shown]);
  useEffect(() => {
    if (!isJourneyNativeAvailable()) return;
    // Keep the notification sync current: the notice native posts, re-sent on every change (lib/quranJourneyNotify.ts).
    let stopSync: (() => void) | undefined;
    let live = true;
    void import("./lib/quranJourneyNotify").then((m) => {
      if (live) stopSync = m.startJourneyNotifySync();
    });
    const openFrom = (tapped: JourneyOpen) => {
      dismissStartupOverlay();
      void journeyVerse(tapped).then((verse) => {
        if (!live) return;
        if (verse) setOpen({ ...verse, tap: ++tapCount.current });
        else shown();
      }, shown);
    };
    preloadOnIdle(loadJourneyTafsirView);
    const handle = QuranJourneyNative.addListener("openJourney", openFrom);
    void QuranJourneyNative.consumeLaunchJourney()
      .then((tapped) => {
        if (tapped.page) openFrom(tapped);
        else launchHold.current?.release();
      })
      .catch(() => launchHold.current?.release());
    return () => {
      live = false;
      stopSync?.();
      void handle.then((h) => h.remove());
    };
  }, [shown]);
  if (!open) return null;
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[86]" style={{ background: "var(--color-bg)" }} aria-hidden="true" data-journey-loading="" />}>
      <JourneyTafsirView key={open.tap} surah={open.surah} ayah={open.ayah} openDailyLeaf onDailyLeafShown={shown} onClose={close} />
    </Suspense>
  );
}

/** Calls [onPainted] once what was committed with it is on screen (two frames later). */
function AfterPaint({ onPainted }: { onPainted: () => void }) {
  useEffect(() => {
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(onPainted);
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [onPainted]);
  return null;
}

export default function App() {
  // A safe no-op everywhere except the native Android build (see
  // isFloatingTasbeehAvailable in floatingTasbeehSync.ts) — the one place
  // that starts Floating Tasbeeh reconciliation and pushes the dhikr list
  // to native, once per app launch regardless of the landing screen.
  // (Removed in 8d240c4 while floatingTasbeehSync.ts was still untracked;
  // the module is committed now, so it belongs back here.)
  useEffect(() => {
    startFloatingTasbeehSync();
  }, []);

  // Android only: re-arms scheduled Audio Adhkar (Morning, Evening, Misc)
  // from saved settings and mirrors the native background player's state
  // (see lib/audioAdhkarSchedules.ts). Loaded lazily so the adhkar data stays
  // out of the startup bundle.
  useEffect(() => {
    if (!isAudioAdhkarNativeAvailable()) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void import("./lib/audioAdhkarSchedules").then((m) => {
      if (!cancelled) stop = m.startAudioAdhkarNativeSync();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // Android only: reminders, the home-screen widget and the end-of-day
  // summary (lib/remindersSync.ts), loaded lazily like the schedules above.
  useEffect(() => {
    if (!isRemindersNativeAvailable()) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void import("./lib/remindersSync").then((m) => {
      if (!cancelled) stop = m.startRemindersSync();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // With the launch intro, the Home Screen mounts once the intro's text is on
  // screen (so the two never compete for the first frames); without it, at once.
  // The film, opened from Settings → «جولة داخل التطبيق»: over the screen it was opened from, which is
  // where it returns.
  const [intro, setIntro] = useState(false);
  useEffect(() => subscribeIntroReplay(() => setIntro(true)), []);
  const closeIntro = useCallback(() => {
    setIntro(false);
    notifyIntroClosed();
  }, []);
  const [homeMounted, setHomeMounted] = useState(() => !startupIntroWillShow());
  const mountHome = useCallback(() => setHomeMounted(true), []);
  // The first screen has painted (one frame after it mounted): the launch
  // intro may leave as soon as its brief display is over.
  const [appReady, setAppReady] = useState(false);
  useEffect(() => {
    if (!homeMounted) return;
    const frame = window.requestAnimationFrame(() => setAppReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, [homeMounted]);

  return (
    <LanguageProvider>
      <ThemeProvider>
        <PaletteProvider>
          <LookProvider>
            <QuranReciterProvider>
              {homeMounted && <AppRouter />}
              <ReminderOverlayHost />
              <JourneyOpenHost />
              <NotificationRouteHost />
              <StartupHadithOverlay appReady={appReady} onShown={mountHome} />
              {intro && (
                <Suspense fallback={<div className="fixed inset-0 z-[95]" style={{ background: "var(--launch-bg, var(--color-bg))" }} data-intro-film="loading" />}>
                  <IntroFilm firstLaunch={false} onClose={closeIntro} />
                </Suspense>
              )}
            </QuranReciterProvider>
          </LookProvider>
        </PaletteProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
