// The Written Adhkar reading session, for the Encouragement & Dhikr reminders (lib/encouragementReminders.ts):
// kept in its own small module so App.tsx (Home's first load) needs nothing else of that feature.
import { RemindersNative, isRemindersNativeAvailable } from "./remindersNative";

/** How long one report keeps a reading session open natively: renewed every minute while it lasts. */
export const READING_HOLD_MS = 3 * 60_000;
const READING_RENEW_MS = 60_000;
let readingTimer: ReturnType<typeof setInterval> | undefined;

function pushReading(until: number): void {
  if (!isRemindersNativeAvailable()) return;
  // Never allowed to disturb the app: a native build without this method (or a failed call) is ignored.
  try {
    void Promise.resolve(RemindersNative.setEncouragementActivity({ readingUntil: until })).catch(() => {});
  } catch {
    // Ignored.
  }
}

/**
 * The Written Adhkar reader is open (and the app visible) or not. While open, native is told every
 * minute that a reading session lasts a few minutes more; closed, it is told at once. A killed app
 * stops renewing, so the hold runs out by itself within READING_HOLD_MS.
 */
export function reportReadingSession(open: boolean, now: () => number = Date.now): void {
  if (readingTimer !== undefined) clearInterval(readingTimer);
  readingTimer = undefined;
  if (!open) {
    pushReading(0);
    return;
  }
  pushReading(now() + READING_HOLD_MS);
  readingTimer = setInterval(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    pushReading(now() + READING_HOLD_MS);
  }, READING_RENEW_MS);
}
