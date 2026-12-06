// The Hifz daily reminder (Android, Phase 4B, 2026-12-06): one notification a day naming the day's actual
// tasks in «خطتي» — surah and verses, never Qur'an text — and a tap opens the day plan (route "hifz-plan").
//
//  - The source of truth is the Phase 4A engine. Each prepared day is exactly what «خطتي» would show on
//    that day if nothing were recorded before it: today is the stored day (with its done, skipped and
//    postponed tasks), later days come from ensureDay on the same inputs the screen uses. Nothing is
//    saved here: building the reminder reads the plan, the map, the method and the test results, and
//    writes none of them. It never completes a task nor records a revision.
//  - Up to 14 days are prepared (PREPARE_DAYS). A day with no pending memorization or revision task
//    gets no notice, so no reminder comes for it. After the last prepared day, nothing comes until the
//    app is opened and the days are prepared again.
//  - Native (hifz/HifzNotifyPlugin.kt) keeps the notices, posts at most one a day at the chosen time,
//    only on its own day (never late for a past day), and re-arms after a reboot, an update or a time or
//    time-zone change. A new set replaces the old one: today's posted notification is updated in place,
//    or removed once today has nothing left.
//  - Re-sent whenever the plan, the map or the method is saved (lib/hifzChanges.ts), the setting or the
//    language changes, and on every return to the app.
import { App } from "@capacitor/app";
import type { PluginListenerHandle } from "@capacitor/core";
import { hifzNotifyLabels } from "../data/hifzNotifyLabels";
import type { NotifyTrack } from "../data/hifzNotifyLabels";
import type { HifzMethodId } from "../data/hifzMethods";
import { loadLanguagePreference } from "./appearancePreferences";
import { startTimeToMinutes } from "./eveningAudioSettings";
import { subscribeHifzChanges } from "./hifzChanges";
import { loadHifzMemorized } from "./hifzMemorized";
import type { MemorizedRange, Segment } from "./hifzMemorized";
import { loadHifzMethod } from "./hifzMethod";
import { loadHifzNotifySettings, subscribeHifzNotifySettings } from "./hifzNotifySettings";
import { ensureDay, syncUnits } from "./hifzPlanEngine";
import { dayKey, dayNumber, loadHifzPlan } from "./hifzPlanModel";
import type { DayPlan, HifzPlanState, Task } from "./hifzPlanModel";
import { applyTestResults, loadHifzTests } from "./hifzTests";
import { applyPrayerResults, loadHifzPrayer } from "./hifzPrayer";
import type { HifzPrayerState } from "./hifzPrayer";
import type { HifzTestsState } from "./hifzTests";
import { SURAH_META } from "./quranMeta";
import { HifzNotifyNative, isHifzNotifyNativeAvailable, type HifzNotice } from "./hifzNotifyNative";

export const PREPARE_DAYS = 14;
export const MAX_LINES = 3;
/** Memorization and revision from memory: what a reminder names and what decides whether a day is finished. */
export const NOTIFY_TRACKS: readonly NotifyTrack[] = ["new", "recent", "old", "near", "far", "weak"];

type Lang = "ar" | "en";

/** The day's tasks still waiting: pending memorization and revision tasks, in the plan's own order. */
export function pendingTasks(day: DayPlan | undefined): Task[] {
  return (day?.tasks ?? []).filter((t) => t.status === "pending" && (NOTIFY_TRACKS as readonly string[]).includes(t.track));
}

/** «سورة البقرة، الآيات ١٤٢–١٧٦» — the first passage, and how many more the task holds. */
export function passageText(task: Pick<Task, "segments" | "pages">, language: Lang): string {
  const t = hifzNotifyLabels[language];
  // One surah's verses split across pages read as one passage.
  const merged = task.segments.reduce<Segment[]>((acc, x) => {
    const last = acc[acc.length - 1];
    if (last && last.surah === x.surah && x.from === last.to + 1) acc[acc.length - 1] = { ...last, to: x.to };
    else acc.push({ ...x });
    return acc;
  }, []);
  if (!merged.length) return task.pages.length ? t.page(task.pages[0]) : "";
  const first = merged[0];
  const meta = SURAH_META[first.surah - 1];
  const name = (language === "ar" ? meta?.nameAr : meta?.nameTranslit) ?? String(first.surah);
  const text = `${t.surah(name)}${t.sep}${t.verses(first.from, first.to)}`;
  return merged.length > 1 ? `${text} ${t.morePassages(merged.length - 1)}` : text;
}

/** The notification's text for a day's pending tasks: up to three named, then how many more. Null when none. */
export function noticeText(tasks: readonly Task[], language: Lang): { title: string; body: string } | null {
  const t = hifzNotifyLabels[language];
  const named = tasks.filter((x) => (NOTIFY_TRACKS as readonly string[]).includes(x.track));
  if (!named.length) return null;
  const lines = named.slice(0, MAX_LINES).map((x) => t.line(t.track[x.track as NotifyTrack], passageText(x, language)));
  const more = named.length - MAX_LINES;
  if (more > 0) lines.push(t.moreTasks(more));
  return { title: t.noticeTitle, body: lines.join("\n") };
}

export type HifzSources = { plan: HifzPlanState; ranges: readonly MemorizedRange[]; method: HifzMethodId | null; tests: HifzTestsState; prayer?: HifzPrayerState };

export function loadHifzSources(): HifzSources {
  return { plan: loadHifzPlan(), ranges: loadHifzMemorized().ranges, method: loadHifzMethod().current, tests: loadHifzTests(), prayer: loadHifzPrayer() };
}

/**
 * The plan of each of [count] days from [today], as «خطتي» would show it on that day if nothing were
 * recorded before it — the screen's own opening steps (its units, the test results it applies, then
 * ensureDay), computed on a copy. Nothing is saved. Empty without a plan or a method.
 */
export function projectDays(src: HifzSources, today: number, now: number, count = PREPARE_DAYS): DayPlan[] {
  const method = src.method;
  if (!src.plan.settings || !method) return [];
  const tested = applyTestResults(syncUnits(src.plan, src.ranges, today, method), src.tests, today, now);
  const base = src.prayer ? applyPrayerResults(tested, src.prayer) : tested;
  const out: DayPlan[] = [];
  for (let i = 0; i < count; i++) {
    const day = today + i;
    const plan = ensureDay(base, src.ranges, method, day, now).days[String(day)];
    if (plan) out.push(plan);
  }
  return out;
}

/** The notices to prepare: one per day that still has a pending task, in date order, at most [count]. */
export function buildHifzNotices(language: Lang, src: HifzSources = loadHifzSources(), today: number = dayNumber(), now: number = Date.now(), count = PREPARE_DAYS): HifzNotice[] {
  const notices: HifzNotice[] = [];
  for (const day of projectDays(src, today, now, count)) {
    const text = noticeText(pendingTasks(day), language);
    if (text) notices.push({ date: dayKey(day.day), ...text });
  }
  return notices;
}

/** Pushes the setting and the prepared days to native (Android only). Off: the alarm and any posted reminder go. */
export async function syncHifzNotices(): Promise<void> {
  if (!isHifzNotifyNativeAvailable()) return;
  const settings = loadHifzNotifySettings();
  const minutes = startTimeToMinutes(settings.time);
  const language = loadLanguagePreference();
  const notices = settings.enabled ? buildHifzNotices(language) : [];
  await HifzNotifyNative.setHifzNotices({ enabled: settings.enabled, minutes, language, notices });
}

/** Once per launch (Android): prepares the days, then keeps them current. */
export function startHifzNotifySync(): () => void {
  if (!isHifzNotifyNativeAvailable()) return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  const sync = () => void syncHifzNotices().catch(() => {});
  // Saves come in bursts (opening «خطتي» saves once, a rating saves the plan and the map): one sync after them.
  const soon = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      sync();
    }, 300);
  };
  const handles: Promise<PluginListenerHandle>[] = [App.addListener("resume", sync)];
  const unsubscribers = [subscribeHifzChanges(soon), subscribeHifzNotifySettings(sync)];
  sync();
  return () => {
    if (timer) clearTimeout(timer);
    for (const unsubscribe of unsubscribers) unsubscribe();
    for (const handle of handles) void handle.then((h) => h.remove());
  };
}
