import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

// Mirrors android/.../reminders/RemindersPlugin.kt — reminders, the
// home-screen widget and the end-of-day summary.

/**
 * Exactly what a tapped notification or widget showed (native ReminderOpen):
 * the strings as drawn — already localized, the text as sent by
 * nativeReminderItem. Older builds send none.
 */
export interface ShownReminder {
  category: string;
  title: string;
  text: string;
  meaning: string;
  detail: string;
  source: string;
  commentText: string | null;
}

export interface NativeReminderItem {
  id: string;
  category: string;
  /** The category's title in the interface language. */
  title: string;
  /** The Arabic text — never altered. */
  text: string;
  /** Its English meaning in English mode, else "". */
  meaning: string;
  /** Source (and grade, for a Hadith; the poet for poetry) in the interface language. */
  source: string;
  theme: string;
  /** DITHAR's short comments in the interface language; native shows one at a time, in turn. */
  comments: { id: string; text: string; widget?: boolean }[];
  /** Whether the home-screen widget may show it (lib/widgetFeed.ts); absent = yes. */
  widget?: boolean;
  /** A dhikr's virtue in the interface language, shown labelled under it on the widget; "" when none (widgetFeed.widgetDetail). */
  detail?: string;
  /** The text as the widget draws it, when that differs: a Qur'anic verse in its brackets ﴿ … ﴾ (widgetFeed.widgetQuranText); "" = `text`. */
  widgetText?: string;
}

/** A heart tapped on the widget, queued natively until the app merges it (FavoritesStore.kt). */
export interface NativeFavoriteOp {
  seq: number;
  key: string;
  add: boolean;
  at: number;
  category: string;
  title: string;
  text: string;
  meaning: string;
  source: string;
  commentId: string | null;
  commentText: string | null;
}

/** One planned Encouragement & Dhikr reminder time (lib/encouragementReminders.ts buildEncouragementSlots). */
export interface NativeEncouragementSlot {
  /** "enc:<YYYY-MM-DD>:<HHmm>": posted once, whatever syncs follow. */
  key: string;
  at: number;
  /** Device-local date of [at], "YYYY-MM-DD" (the statistics' day). */
  date: string;
  period: "morning" | "daytime" | "evening" | "night" | "late";
  /** After this it is no longer posted (its period ended, or the next slot came). */
  until: number;
  /** When that day's permitted hours end: the quiet lock-screen card is gone by then (the alert ignores it). */
  quietAt?: number;
  /** When its period ends: the quiet card stays until then (or quietAt, if earlier), replaced in place by a newer time. */
  periodEnd?: number;
}

export interface NativeEncouragementPayload {
  enabled: boolean;
  /** "card": one quiet ongoing notification renewed at each time (the default); "alert": a notification at each time. */
  display?: "card" | "alert";
  language: "ar" | "en";
  /** The approved messages, each in the interface language only (Arabic or English). */
  messages: { id: number; category: string; text: string; onlyWithoutWirdToday: boolean }[];
  slots: NativeEncouragementSlot[];
  titles: { morning: string; evening: string; general: string };
  /** Today's Morning/Evening Adhkar progress as the app recorded it (lib/stats.ts getWirdProgress). */
  progress: { date: string; morning: "done" | "partial" | "none"; evening: "done" | "partial" | "none" };
}

/** One encouragement as native shows it: the message, and its credit line when grounded in a source. */
export interface NativeEncouragement {
  id: string;
  situations: string[];
  text: string;
  credit?: string;
}

export interface RemindersPlugin {
  setReminders(options: {
    enabled: boolean;
    notifications: boolean;
    categories: string[];
    intervalMinutes: number;
    startMinutes: number;
    endMinutes: number;
    fullScreen: boolean;
    language: "ar" | "en";
    dayStartMinutes: number[];
    backgroundMode: string;
    fixedBackground: string;
    /** Only when the location is reliable (not the Kuwait fallback) — for the season. */
    latitude?: number;
    /** The palette's accent on dark imagery and its primary ("#rrggbb") — the widget's title/heart and its tint. */
    widgetAccent?: string;
    widgetTint?: string;
    pool?: NativeReminderItem[];
  }): Promise<{ widgets: number }>;
  setSummary(options: {
    enabled: boolean;
    minutes: number;
    mode: string;
    snapshot?: unknown;
    /** The encouragement library in the interface language (lib/dailySummary.ts nativeEncouragements); native picks one per summary. */
    encouragements?: NativeEncouragement[];
  }): Promise<void>;
  setCustomBackground(options: { jpegBase64?: string; clear?: boolean }): Promise<void>;
  /** The time-based content notifications (lib/timedContent.ts): replaces every stored entry; keys already posted stay posted. */
  setTimedContent(options: { language: "ar" | "en"; entries: { key: string; kind: string; at: number; title: string; item: NativeReminderItem }[] }): Promise<{ nextAt: number | null }>;
  /**
   * The Encouragement & Dhikr reminders (lib/encouragementReminders.ts): the settings, the approved
   * messages, the planned slots and today's Adhkar progress. Replaces what is stored; slots already
   * posted stay posted. Safe to repeat.
   */
  setEncouragement(options: NativeEncouragementPayload): Promise<{ nextAt: number | null }>;
  /** A Written Adhkar reading session is open until [readingUntil] (0 = none): no encouragement posts meanwhile. */
  setEncouragementActivity(options: { readingUntil: number }): Promise<void>;
  getWidgetStatus(): Promise<{ count: number; pinSupported: boolean }>;
  requestPinWidget(): Promise<{ requested: boolean }>;
  /** The reminder the app was launched from (a notification or the widget), and the comment shown with it, once. */
  consumeLaunchReminder(): Promise<{ id: string | null; commentId?: string | null; shown?: ShownReminder }>;
  /** A tapped reminder's view has painted: native removes the cover it put over the WebView (ReminderOpenCover.kt). */
  reminderViewShown(): Promise<void>;
  /** The chosen appearance theme, for what native draws without the WebView: the floating Tasbeeh and that cover (AppLook.kt). */
  setAppLook(options: { look: string; autoDark: string }): Promise<void>;
  /** Widget hearts not merged yet, oldest first. */
  getFavoriteOps(): Promise<{ ops: NativeFavoriteOp[] }>;
  /** The app's full list of favorite ids, after merging every op up to `ackThrough`. */
  setFavoriteKeys(options: { keys: string[]; ackThrough: number }): Promise<void>;
  /**
   * Home's «مختارات اليوم» preview (native WidgetPreview): exactly what the widget drew for the slot it shows, or —
   * with no widget on the home screen — the item its rotation is due to show. `open` is what a tap on the widget
   * opens; `nextChangeAt`, when the clock moves the widget on (reminders off; while on, each delivered reminder
   * redraws it and sends "widgetChanged"). Missing in builds before it (the call rejects).
   */
  getWidgetPreview(): Promise<{ open: { id: string | null; commentId?: string | null; shown?: ShownReminder } | null; from: "widget" | "rotation" | null; nextChangeAt: number | null }>;
  addListener(eventName: "openReminder", listener: (event: { id: string; commentId?: string | null; shown?: ShownReminder }) => void): Promise<PluginListenerHandle>;
  /** The widget redrew, or was asked to (settings, content, a delivered reminder, the clock, a widget added or removed). */
  addListener(eventName: "widgetChanged", listener: () => void): Promise<PluginListenerHandle>;
}

export const RemindersNative = registerPlugin<RemindersPlugin>("DitharReminders");

/** Reminder notifications, the widget and the summary exist only in the Android app. */
export function isRemindersNativeAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}
