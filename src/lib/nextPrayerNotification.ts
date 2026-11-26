// The persistent "next prayer" notification on Android — the JS half. Optional, off by default
// (Settings → تنبيهات الصلاة). One quiet notification that names the next prayer and its time, with
// Android's own countdown to it; never a sound, a vibration or a pop-up.
//
// The times come from the app's ONE prayer schedule (prayerSchedule.ts: the same location and
// calculation as the Prayer Times card and the prayer alerts) — the prayer time itself, not a weekday's
// later Adhan time. JS hands native the next days of prayers; native shows the next one, removes it at
// its time and shows the following one (an alarm per prayer), while the app is closed and after a reboot
// (android/.../NextPrayerOngoing.kt). Re-sent with every prayer-notification sync (launch, return to the
// app, location, language and schedule changes), so the days never run out while the app is in use.
//
// Independent of the prayer alerts' master switch: it alerts nothing. Web/iOS: nothing.
import type { Language } from "../theme/LanguageContext";
import { prayerNames } from "../data/content";
import { formatPrayerTime } from "./prayerTimes";
import type { PrayerLocation } from "./prayerTimes";
import { knownPrayerLocation, upcomingPrayerTimes } from "./prayerSchedule";
import { loadLanguagePreference } from "./appearancePreferences";

const KEY = "dithar:prayer:next-ongoing:v1";
const EVENT = "dithar:next-prayer-ongoing";
/** How far ahead native is given prayers (it needs only the next, but the app may stay closed for days). */
export const NEXT_PRAYER_DAYS = 14;

export interface NextPrayerEntry {
  prayer: string;
  /** The prayer time, epoch millis: the countdown's end, and when native moves to the next entry. */
  at: number;
  title: string;
  text: string;
}

/** The notification's own words — also what the intro film's lock-screen scene shows (IntroFilmScenes.tsx). */
export const NEXT_PRAYER_NOTICE_LABELS = {
  ar: { title: (name: string, time: string) => `${name} · ${time}`, text: (name: string) => `يبقى على صلاة ${name}` },
  en: { title: (name: string, time: string) => `${name} · ${time}`, text: (name: string) => `Time left until ${name}` },
} as const;
const LABELS = NEXT_PRAYER_NOTICE_LABELS;

export function loadNextPrayerNotification(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function saveNextPrayerNotification(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? "1" : "0");
  } catch {
    // Applies for this session only.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<boolean>(EVENT, { detail: enabled }));
}

export function subscribeNextPrayerNotification(listener: (enabled: boolean) => void): () => void {
  const on = (e: Event) => listener((e as CustomEvent<boolean>).detail);
  window.addEventListener(EVENT, on);
  return () => window.removeEventListener(EVENT, on);
}

/**
 * The prayers still ahead of [now], in order, each with its notification's words. Nothing while the
 * user's location isn't known (never the Kuwait fallback for a place that isn't theirs).
 */
export function buildNextPrayerEntries(now: Date, language: Language = loadLanguagePreference(), location: PrayerLocation | null = knownPrayerLocation(), days = NEXT_PRAYER_DAYS): NextPrayerEntry[] {
  if (!location) return [];
  const t = LABELS[language];
  return upcomingPrayerTimes(now, location, days)
    .filter(({ at }) => at > now.getTime())
    .map(({ prayer, at }) => {
      const name = prayerNames[language][prayer];
      return { prayer, at, title: t.title(name, formatPrayerTime(new Date(at), location.timezone)), text: t.text(name) };
    });
}
