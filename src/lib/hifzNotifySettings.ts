// The Hifz daily reminder's own setting (Phase 4B, 2026-12-06): on/off and the time. OFF by default.
// Kept under its own key, apart from the plan, the map and the method, so changing it never touches them.
import { isValidStartTime } from "./eveningAudioSettings";

export const HIFZ_NOTIFY_KEY = "dithar:hifz:notify:v1";

export interface HifzNotifySettings {
  enabled: boolean;
  /** "HH:MM", local. */
  time: string;
}

export const DEFAULT_HIFZ_NOTIFY: HifzNotifySettings = { enabled: false, time: "07:00" };

const listeners = new Set<() => void>();

export function loadHifzNotifySettings(): HifzNotifySettings {
  try {
    const obj = JSON.parse(localStorage.getItem(HIFZ_NOTIFY_KEY) ?? "{}") as Partial<HifzNotifySettings>;
    return {
      enabled: obj.enabled === true,
      time: typeof obj.time === "string" && isValidStartTime(obj.time) ? obj.time : DEFAULT_HIFZ_NOTIFY.time,
    };
  } catch {
    return { ...DEFAULT_HIFZ_NOTIFY };
  }
}

export function saveHifzNotifySettings(settings: HifzNotifySettings): void {
  try {
    localStorage.setItem(HIFZ_NOTIFY_KEY, JSON.stringify(settings));
  } catch {
    // Best effort.
  }
  for (const listener of [...listeners]) listener();
}

export function subscribeHifzNotifySettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
