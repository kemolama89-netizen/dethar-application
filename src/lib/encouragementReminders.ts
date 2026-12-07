// Encouragement & Dhikr reminders (Android): DITHAR's 60 approved messages
// (data/encouragementMessages.ts, from docs/DITHAR-Encouragement-Messages-v1.md) delivered as
// notifications through the day, chosen by the time of day and by what the user has actually done.
//
//  - When: every 2 or 3 hours inside a permitted daily period (outside it = quiet hours), off by
//    default. Each time falls in a period taken from that day's prayer times — the very windows the
//    Home lamps and Audio Adhkar use (dailyAzkarWindows.ts): morning (Fajr → Dhuhr), daytime
//    (→ Asr), evening (Asr → Isha), night (Isha → midnight), late (midnight → Fajr). Without a known
//    location nothing is planned (periods can't be known).
//  - What: decided natively at the moment of posting (reminders/EncouragementScheduler.kt), from
//    today's Morning/Evening Adhkar progress (lib/stats.ts getWirdProgress, pushed here) plus what
//    the background player finished and hasn't handed to the app yet. Morning Adhkar messages only
//    in the morning, until the Morning Adhkar are completed (read to the end, or a whole session
//    heard to its end); begun but not completed, at most one more. The same for the evening. Every
//    other time: the daytime / night messages and the general ones (the Hereafter; hope, repentance
//    and consistency). Never morning messages in the evening or the night, or the reverse.
//  - Never during a reading or listening session: the Written Adhkar reader reports itself open
//    (lib/encouragementActivity.ts, from App.tsx), and native knows when Audio Adhkar plays.
//  - Once: each time has a key, posted once whatever syncs, restarts or reboots follow (as the
//    time-based content notifications).
//
// Native holds the next ENCOURAGEMENT_DAYS days of times; re-synced on launch, on return to the
// app, and whenever the settings, the location, the language or today's Adhkar progress change.
import { ENCOURAGEMENT_MESSAGES } from "../data/encouragementMessages";
import { encouragementLabels } from "../data/reminderLabels";
import { dailyWindowFor } from "./dailyAzkarWindows";
import { isValidStartTime } from "./eveningAudioSettings";
import { addDays, localDateIn, zonedInstant } from "./locationTime";
import type { LocalDate } from "./locationTime";
import { knownPrayerLocation } from "./prayerSchedule";
import { calculatePrayerDay } from "./prayerTimes";
import type { PrayerLocation } from "./prayerTimes";
import { RemindersNative, isRemindersNativeAvailable } from "./remindersNative";
import type { NativeEncouragementPayload, NativeEncouragementSlot } from "./remindersNative";
import { getWirdProgress, todayLocalDate } from "./stats";
import type { Language } from "../theme/LanguageContext";

export const ENCOURAGEMENT_INTERVALS = [120, 180] as const;
export type EncouragementInterval = (typeof ENCOURAGEMENT_INTERVALS)[number];
export const ENCOURAGEMENT_DAYS = 10;
/**
 * How they appear: "card" (the default) is ONE quiet notification that may show on the lock screen, its
 * text renewed at each time, with no sound, vibration, pop-up or screen wake (EncouragementScheduler.kt);
 * "alert" is a notification at each time. Same messages, times and completion rules either way.
 */
export const ENCOURAGEMENT_DISPLAYS = ["card", "alert"] as const;
export type EncouragementDisplay = (typeof ENCOURAGEMENT_DISPLAYS)[number];

export interface EncouragementSettings {
  enabled: boolean;
  intervalMinutes: EncouragementInterval;
  display: EncouragementDisplay;
  /** The permitted daily period, local "HH:mm" (in the prayer location's time zone). */
  startTime: string;
  endTime: string;
}

export const DEFAULT_ENCOURAGEMENT_SETTINGS: EncouragementSettings = { enabled: false, intervalMinutes: 180, display: "card", startTime: "07:00", endTime: "22:00" };

const KEY = "dithar:encouragement:v1";
const listeners = new Set<() => void>();

export function loadEncouragementSettings(): EncouragementSettings {
  const d = DEFAULT_ENCOURAGEMENT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    const obj = (raw ? JSON.parse(raw) : {}) as Partial<EncouragementSettings>;
    const time = (v: unknown, fallback: string) => (typeof v === "string" && isValidStartTime(v) ? v : fallback);
    return {
      enabled: obj.enabled === true,
      intervalMinutes: (ENCOURAGEMENT_INTERVALS as readonly number[]).includes(obj.intervalMinutes as number) ? (obj.intervalMinutes as EncouragementInterval) : d.intervalMinutes,
      // Saved before the display existed, or unknown: the quiet card.
      display: obj.display === "alert" ? "alert" : d.display,
      startTime: time(obj.startTime, d.startTime),
      endTime: time(obj.endTime, d.endTime),
    };
  } catch {
    return { ...d };
  }
}

export function saveEncouragementSettings(settings: EncouragementSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Best effort.
  }
  for (const listener of [...listeners]) listener();
}

export function subscribeEncouragementSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---- planning ---------------------------------------------------------------------------------

export type EncouragementPeriod = NativeEncouragementSlot["period"];

interface PeriodRange {
  period: EncouragementPeriod;
  start: number;
  end: number;
}

/** One local day's periods, from its prayer times (null when its windows can't be computed). */
export function dayPeriods(date: LocalDate, location: PrayerLocation): PeriodRange[] | null {
  const morning = dailyWindowFor("morning", date, location);
  const evening = dailyWindowFor("evening", date, location);
  if (!morning || !evening) return null;
  const isha = calculatePrayerDay(location, date).times.isha.getTime();
  if (!Number.isFinite(isha) || isha <= evening.start || isha >= evening.end) return null;
  const dayStart = zonedInstant(date, 0, location.timezone);
  return [
    { period: "late", start: dayStart, end: morning.start },
    { period: "morning", start: morning.start, end: morning.end },
    { period: "daytime", start: morning.end, end: evening.start },
    { period: "evening", start: evening.start, end: isha },
    { period: "night", start: isha, end: evening.end },
  ];
}

function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function deviceLocalDate(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The times for the next [days] days after [now]: every interval from the period's start to its
 * end (inclusive), each tagged with its period and valid until the next time or its period's end,
 * whichever is first. None without a known location, or when off.
 */
export function buildEncouragementSlots(
  now: Date,
  settings: EncouragementSettings = loadEncouragementSettings(),
  location: PrayerLocation | null = knownPrayerLocation(),
  days = ENCOURAGEMENT_DAYS,
): NativeEncouragementSlot[] {
  if (!settings.enabled || !location) return [];
  const start = minutesOf(settings.startTime);
  const end = minutesOf(settings.endTime);
  if (end <= start) return [];
  const out: NativeEncouragementSlot[] = [];
  const today = localDateIn(now, location.timezone);
  for (let offset = 0; offset <= days; offset++) {
    const date = addDays(today, offset);
    const periods = dayPeriods(date, location);
    if (!periods) continue;
    const times: number[] = [];
    for (let m = start; m <= end; m += settings.intervalMinutes) times.push(zonedInstant(date, m, location.timezone));
    const quietAt = zonedInstant(date, end, location.timezone);
    times.forEach((at, i) => {
      if (at <= now.getTime()) return;
      const range = periods.find((p) => at >= p.start && at < p.end);
      if (!range) return;
      const next = times[i + 1] ?? Number.POSITIVE_INFINITY;
      // The day's last time in the morning stays until the end of the permitted hours, even past
      // the morning period's end (e.g. 11:00 with hours ending 12:00): shown for the hour, not minutes.
      const lastMorning = i === times.length - 1 && range.period === "morning";
      const hhmm = (() => {
        const m = start + i * settings.intervalMinutes;
        return `${pad(Math.floor(m / 60))}${pad(m % 60)}`;
      })();
      out.push({
        key: `enc:${date.year}-${pad(date.month)}-${pad(date.day)}:${hhmm}`,
        at,
        date: deviceLocalDate(at),
        period: range.period,
        until: lastMorning ? Math.max(range.end, quietAt) : Math.min(next, range.end),
        quietAt,
        periodEnd: lastMorning ? Math.max(range.end, quietAt) : range.end,
      });
    });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Everything native needs: settings, the messages in the interface language, the titles in it too, the times and today's progress. */
export function buildEncouragementPayload(now: Date, language: Language, settings = loadEncouragementSettings(), location = knownPrayerLocation()): NativeEncouragementPayload {
  const t = encouragementLabels[language];
  const date = todayLocalDate();
  let progress: NativeEncouragementPayload["progress"];
  try {
    progress = { date, ...getWirdProgress(date) };
  } catch {
    // Unreadable statistics: an unknown day (native then relies on its own queue only).
    progress = { date: "", morning: "none", evening: "none" };
  }
  return {
    enabled: settings.enabled,
    display: settings.display,
    language,
    // The interface language's text only: Arabic reminders in Arabic, English ones in English — never mixed.
    messages: ENCOURAGEMENT_MESSAGES.map((m) => ({ id: m.id, category: m.category, text: language === "en" ? m.en : m.ar, onlyWithoutWirdToday: m.onlyWithoutWirdToday === true })),
    slots: buildEncouragementSlots(now, settings, location),
    titles: { morning: t.morningTitle, evening: t.eveningTitle, general: t.generalTitle },
    progress,
  };
}

/** Pushes the payload to native (Android only). */
export async function syncEncouragement(language: Language, now: Date = new Date()): Promise<void> {
  if (!isRemindersNativeAvailable()) return;
  await RemindersNative.setEncouragement(buildEncouragementPayload(now, language));
}
