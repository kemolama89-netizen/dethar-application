import { Capacitor, registerPlugin } from "@capacitor/core";

// Mirrors android/.../hifz/HifzNotifyPlugin.kt — the Hifz daily reminder (Phase 4B).

/** One prepared day: its local date and its text, already in the interface language. */
export interface HifzNotice {
  /** "YYYY-MM-DD", local. Posted on this day only, never later. */
  date: string;
  title: string;
  body: string;
}

export interface HifzNotifyStatus {
  /** Android lets DITHAR post notifications. */
  notifications: boolean;
  /** "Alarms & reminders" (exact alarms) is allowed; otherwise the alarm is inexact. */
  exact: boolean;
  /** DITHAR is exempt from battery optimization. */
  batteryUnrestricted: boolean;
  /** When the next reminder is armed (epoch ms), or null. */
  nextAt: number | null;
  /** The last prepared date ("YYYY-MM-DD"), or null when nothing is prepared. */
  preparedThrough: string | null;
}

export interface HifzNotifyPlugin {
  /** Replaces every prepared day (at most 14), saves the setting and re-arms. Safe to repeat. */
  setHifzNotices(options: { enabled: boolean; minutes: number; language: "ar" | "en"; notices: HifzNotice[] }): Promise<{ nextAt: number | null }>;
  getStatus(): Promise<HifzNotifyStatus>;
  openNotificationSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  requestPermissions(options: { permissions: "notifications"[] }): Promise<{ notifications: string }>;
  checkPermissions(): Promise<{ notifications: string }>;
}

export const HifzNotifyNative = registerPlugin<HifzNotifyPlugin>("DitharHifzNotify");

/** The reminder exists only in the Android app. */
export function isHifzNotifyNativeAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}
