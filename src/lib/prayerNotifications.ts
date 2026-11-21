// Prayer times on Android — the JS half. Builds one entry per prayer
// (Fajr, Dhuhr, Asr, Maghrib, Isha) for the next days from the app's own
// prayer times (prayerSchedule.ts — the same source as the Prayer Times
// card and the Audio Adhkar adhan pause): a notification showing the
// prayer's name and its local time when that prayer's notification is on,
// and the adhan when auto-adhan is on for its section (Settings → صوت
// الأذان: voice, rotation and mode). Hands them to the native Android
// scheduler (PrayerNotificationsPlugin), which owns the alarms from there —
// while the app is closed, and across reboots — and plays the adhan in the
// Audio Adhkar media service, so it never overlaps adhkar.
//
// Re-synced on every launch and return to the app (so the stored days
// never run out while the app is in use), and whenever the location, the
// language or the user's choices change. Each sync REPLACES the stored
// notifications, so it can never duplicate one.
//
// Web/iOS: no native scheduler — nothing is scheduled.
import { App } from "@capacitor/app";
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import type { Language } from "../theme/LanguageContext";
import { labels, prayerNames } from "../data/content";
import { formatPrayerTime } from "./prayerTimes";
import { knownPrayerLocation, upcomingAdhanTimes } from "./prayerSchedule";
import { holidayDayStarts, holidayStartOn, subscribeWeeklySchedule } from "./weeklySchedule";
import { loadPrayerReminderSettings, savePrayerReminderSettings } from "./prayerReminderSettings";
import type { PrayerReminderSettings } from "./prayerReminderSettings";
import { subscribeLocationChanges } from "./locationSettings";
import { loadLanguagePreference } from "./appearancePreferences";
import { trackNativeSync } from "./appExit";
import { loadAdhanAudioSettings, loadAdhanAutoPlay } from "./adhanAudioSettings";
import type { AdhanAutoPlay } from "./adhanAudioSettings";
import { adhanNextToken, downloadChosenAdhanVoices, loadAdhanRotationSettings, peekNextAdhanVoice, recordNativeAdhanPlay, scheduledChosenVoice, scheduledRotationVoices } from "./adhanVoiceRotation";
import type { AdhanSection } from "./adhanVoiceRotation";
import { adhanMuezzinName, getAdhanRecordingById } from "../data/adhanRecordings";
import type { AdhanRecording } from "../data/adhanRecordings";
import { adhanDownloadsReady, adhanFallbackId, adhanNativeSource, adhanOnDemand, onAdhanFilesChanged } from "./adhanDownloads";
import { buildNextPrayerEntries, loadNextPrayerNotification } from "./nextPrayerNotification";
import type { NextPrayerEntry } from "./nextPrayerNotification";

/** How far ahead notifications are handed to native. */
export const PRAYER_NOTIFICATION_DAYS = 30;

export interface PrayerNotificationEntry {
  prayer: string;
  /** When it is delivered (and its adhan plays), epoch millis: the prayer time, or that weekday's later Adhan time. */
  at: number;
  /** The prayer time itself, epoch millis — its identity: native posts each prayer once, so moving a delayed Adhan never repeats it. */
  prayerAt: number;
  title: string;
  body: string;
  /** Show the notification (false: the entry is only there for its adhan). */
  notify: boolean;
}

/** One adhan voice for native: its recording inside the APK and the segment to play. */
export interface NativeAdhanVoice {
  id: string;
  name: string;
  assetPath: string;
  startMillis: number;
  endMillis: number;
  /** Who calls this adhan (data/adhanRecordings.ts ADHAN_MUEZZINS); "" when not reliably known. */
  muezzin: string;
}

/** A section's adhan for native; null when auto-adhan is off for it. */
export interface NativeAdhanConfig {
  rotate: boolean;
  voices: NativeAdhanVoice[];
  /** The voice Settings shows as next, played by the next adhan (once — see nextToken). */
  nextVoiceId: string;
  nextToken: string;
  /** A built-in voice, should the chosen files no longer be on the device (on-demand build only). */
  fallback?: NativeAdhanVoice;
}

export interface PrayerNotificationStatus {
  /** The latest adhan the Android alarm played, per section. */
  adhanLast?: Record<AdhanSection, { voiceId: string; at: number } | null>;
  /** When the next notification is due (epoch millis), null when none is scheduled. */
  nextAt: number | null;
  /** "Alarms & reminders" allowed — notifications arrive on time. */
  exact: boolean;
  /** Notifications allowed for DITHAR. */
  notifications: boolean;
  /** Diagnostics for a real-device test: battery "Unrestricted", the standby bucket (10 active … 45 restricted, -1 unknown), recent native events ("<epochMs>|<message>"). */
  ignoringBatteryOptimizations?: boolean;
  standbyBucket?: number;
  events?: string[];
}

interface PrayerNotificationsPlugin {
  setSchedule(options: { entries: PrayerNotificationEntry[]; adhan: Record<AdhanSection, NativeAdhanConfig | null> }): Promise<PrayerNotificationStatus>;
  getStatus(): Promise<PrayerNotificationStatus>;
  requestPermissions(options: { permissions: "notifications"[] }): Promise<{ notifications: string }>;
  openNotificationSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  /** Stops the adhan if it is playing now (the master switch turned off); adhkar are never touched. */
  stopAdhan(): Promise<void>;
  /** The persistent "next prayer" notification (lib/nextPrayerNotification.ts): on with these prayers, or off. Replaces what was stored. */
  setNextPrayer(options: { enabled: boolean; entries: NextPrayerEntry[] }): Promise<void>;
}

export const PrayerNotificationsNative = registerPlugin<PrayerNotificationsPlugin>("PrayerNotifications");

export function isPrayerNotificationsAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

const sectionOf = (prayer: string): AdhanSection => (prayer === "fajr" ? "fajr" : "regular");

/**
 * The prayer times to schedule, in time order: with the master switch on,
 * each one whose own notification is on, or whose section has auto-adhan
 * on (then silent if its notification is off). Nothing with the master
 * switch off — no notification and no adhan — and nothing while the
 * user's location isn't known yet (the app would only be showing the
 * Kuwait fallback — never for a place that isn't theirs). On a weekly
 * holiday nothing before its start time (weeklySchedule.ts): the first
 * prayer at or after it is the day's first notification and adhan.
 */
export function buildPrayerNotifications(
  now: Date,
  settings: PrayerReminderSettings = loadPrayerReminderSettings(),
  language: Language = loadLanguagePreference(),
  location = knownPrayerLocation(),
  days = PRAYER_NOTIFICATION_DAYS,
  autoPlay: AdhanAutoPlay = loadAdhanAutoPlay(),
  holidayStarts: readonly number[] = holidayDayStarts(),
): PrayerNotificationEntry[] {
  if (!location || !settings.enabled) return [];
  const beforeHolidayStart = (at: number) => at < (holidayStartOn(at, location.timezone, holidayStarts) ?? at);
  const t = labels[language];
  const notifies = (prayer: keyof PrayerReminderSettings["prayers"]) => settings.prayers[prayer];
  return upcomingAdhanTimes(now, location, days)
    .filter(({ prayer, at }) => (notifies(prayer) || autoPlay[sectionOf(prayer)]) && at > now.getTime() && !beforeHolidayStart(at))
    .map(({ prayer, at, prayerAt }) => {
      const name = prayerNames[language][prayer];
      // The title keeps the prayer's own time, also when that weekday's Adhan is set later.
      const time = formatPrayerTime(new Date(prayerAt), location.timezone);
      return {
        prayer,
        at,
        prayerAt,
        title: t.prayerNotificationTitle.replace("{prayer}", name).replace("{time}", time),
        body: t.prayerReminderNotificationBody.replace("{prayer}", name),
        notify: notifies(prayer),
      };
    });
}

function nativeVoice(recording: AdhanRecording, mode: "full" | "takbeer" | "fajrPhrase", language: Language): NativeAdhanVoice | null {
  const segment = recording.segments[mode];
  const assetPath = adhanNativeSource(recording);
  if (!segment || !assetPath) return null;
  return {
    id: recording.id,
    name: recording.name[language],
    assetPath,
    startMillis: Math.round(segment.start * 1000),
    endMillis: Math.round(segment.end * 1000),
    muezzin: adhanMuezzinName(recording, language) ?? "",
  };
}

/**
 * A section's adhan as Settings → صوت الأذان has it: the chosen voice, or —
 * rotating — every enabled voice that can play the chosen mode, with the
 * voice announced as next. Null when auto-adhan is off for the section.
 */
export function buildAdhanConfig(which: AdhanSection, language: Language = loadLanguagePreference(), autoPlay: AdhanAutoPlay = loadAdhanAutoPlay()): NativeAdhanConfig | null {
  if (!autoPlay[which]) return null;
  const { mode } = loadAdhanAudioSettings()[which];
  const rotate = loadAdhanRotationSettings()[which].enabled;
  const pool = rotate ? scheduledRotationVoices(which) : [scheduledChosenVoice(which)];
  const voices = pool.flatMap((r) => nativeVoice(r, mode, language) ?? []);
  if (voices.length === 0) return null;
  const next = peekNextAdhanVoice(which).recording.id;
  const config = { rotate: rotate && voices.length > 1, voices, nextVoiceId: next, nextToken: rotate ? adhanNextToken(which) : "" };
  if (!adhanOnDemand()) return config;
  // Should a downloaded file have gone by the time the alarm fires, native plays this instead.
  const fallback = nativeVoice(getAdhanRecordingById(adhanFallbackId(which))!, mode, language);
  return fallback ? { ...config, fallback } : config;
}

/**
 * Replaces every scheduled prayer time and adhan setting with the current
 * ones. First takes in which adhan voices the alarm played meanwhile, so
 * the rotation never repeats one and "next" stays what Settings shows.
 * Idempotent.
 */
export function syncPrayerNotifications(now: Date = new Date(), language?: Language): Promise<PrayerNotificationStatus | null> {
  // The persistent next-prayer notification follows the same triggers, on its own (it never waits on, nor delays, the alerts).
  void syncNextPrayerNotification(now, language).catch(() => {});
  // Tracked so exiting the app waits for it to reach native (lib/appExit.ts).
  return trackNativeSync(syncNow(now, language));
}

/**
 * Hands native the persistent next-prayer notification's prayers (lib/nextPrayerNotification.ts), or
 * turns it off. Idempotent; replaces what was stored. No-op off Android.
 */
export async function syncNextPrayerNotification(now: Date = new Date(), language?: Language): Promise<void> {
  if (!isPrayerNotificationsAvailable()) return;
  const enabled = loadNextPrayerNotification();
  await trackNativeSync(PrayerNotificationsNative.setNextPrayer({ enabled, entries: enabled ? buildNextPrayerEntries(now, language) : [] }));
}

let unlistenAdhanFiles: (() => void) | null = null;

/** A voice downloaded or removed changes what the alarm can play. */
function listenForAdhanFiles(language?: Language): void {
  unlistenAdhanFiles?.();
  unlistenAdhanFiles = onAdhanFilesChanged(() => void syncPrayerNotifications(new Date(), language).catch(() => {}));
}

async function syncNow(now: Date, language?: Language): Promise<PrayerNotificationStatus | null> {
  if (!isPrayerNotificationsAvailable()) return null;
  await adhanDownloadsReady();
  listenForAdhanFiles(language);
  downloadChosenAdhanVoices();
  const status = await PrayerNotificationsNative.getStatus().catch(() => null);
  for (const which of ["regular", "fajr"] as const) {
    const last = status?.adhanLast?.[which];
    if (last) recordNativeAdhanPlay(which, last.voiceId, last.at);
  }
  // The master switch off: nothing — no prayer time, no adhan — so native cancels its alarm.
  const master = loadPrayerReminderSettings().enabled;
  return PrayerNotificationsNative.setSchedule({
    entries: buildPrayerNotifications(now, undefined, language),
    adhan: master ? { regular: buildAdhanConfig("regular", language), fajr: buildAdhanConfig("fajr", language) } : { regular: null, fajr: null },
  });
}

/**
 * The prayer notifications master switch (the Prayer Times card's toggle,
 * Settings → تنبيهات الصلاة): saves it — each prayer's own switch and the
 * adhan settings stay as they are — and re-syncs. Turning on asks for the
 * notification permission first and restores every prayer from the saved
 * choices; turning off cancels every prayer notification and adhan, and
 * stops an adhan that is playing. Audio Adhkar are never touched (their
 * adhan pause comes from the prayer times, not from this switch).
 */
export async function setPrayerNotificationsEnabled(enabled: boolean, language?: Language, now: Date = new Date()): Promise<PrayerNotificationStatus | null> {
  if (enabled) await requestPrayerNotificationPermission();
  savePrayerReminderSettings({ ...loadPrayerReminderSettings(), enabled });
  const status = await syncPrayerNotifications(now, language);
  if (!enabled && isPrayerNotificationsAvailable()) await trackNativeSync(PrayerNotificationsNative.stopAdhan()).catch(() => {});
  return status;
}

/** Asked only from an explicit enable tap (Android 13+ shows the system prompt once). */
export async function requestPrayerNotificationPermission(): Promise<void> {
  if (!isPrayerNotificationsAvailable()) return;
  await PrayerNotificationsNative.requestPermissions({ permissions: ["notifications"] }).catch(() => {});
}

/**
 * Once per app launch: schedules from the saved choices, then keeps them
 * current — on every return to the app and on every location change. No-op
 * off Android. (Language changes re-sync from the app shell.)
 */
export function startPrayerNotificationSync(): () => void {
  if (!isPrayerNotificationsAvailable()) return () => {};
  const resync = () => void syncPrayerNotifications().catch(() => {});
  const handles: Promise<PluginListenerHandle>[] = [App.addListener("resume", resync)];
  const unsubscribeLocation = subscribeLocationChanges(resync);
  // A weekday's Adhan time changed (Settings → Adhan): the prayer alerts move with it.
  const unsubscribeWeekly = subscribeWeeklySchedule(resync);
  resync();
  return () => {
    unsubscribeLocation();
    unsubscribeWeekly();
    for (const handle of handles) void handle.then((h) => h.remove());
  };
}
