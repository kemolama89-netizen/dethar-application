import { useState } from "react";
import { AudioAdhkarNative } from "../lib/audioAdhkarNative";

const muted = { color: "var(--color-text-muted)" };
const primaryText = { color: "var(--color-text-primary)" };

export interface BackgroundLaunchHintLabels {
  backgroundLaunchHint: string;
  backgroundLaunchOpen: string;
  backgroundLaunchDismiss: string;
}

function readHintDismissed(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * HONOR/Huawei only: their "App launch" manager can hold DITHAR's alarms
 * after a swipe from Recents (see AlarmPolicy in AudioAdhkarLogic.kt). The
 * button opens that page (AudioAdhkarPlugin.openBackgroundLaunchSettings).
 * Shown until dismissed once; each place ([storageKey]) remembers its own.
 * Used by Audio Adhkar and by the Encouragement & Dhikr reminders.
 */
export function BackgroundLaunchHint({ t, storageKey }: { t: BackgroundLaunchHintLabels; storageKey: string }) {
  const [dismissed, setDismissed] = useState(() => readHintDismissed(storageKey));
  if (dismissed) return null;
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Not remembered: it shows again next time.
    }
  };
  const button = "shrink-0 rounded-full border px-3 py-1 text-[12px] font-medium";
  return (
    <div className="flex flex-col gap-2" data-background-launch-hint="">
      <p className="text-[11.5px] leading-[1.6]" style={muted}>
        {t.backgroundLaunchHint}
      </p>
      <div className="flex gap-2">
        <button type="button" className={button} style={{ borderColor: "var(--color-gold)", ...primaryText }} onClick={() => void AudioAdhkarNative.openBackgroundLaunchSettings().catch(() => {})}>
          {t.backgroundLaunchOpen}
        </button>
        <button type="button" data-dismiss-hint="" className={button} style={{ borderColor: "var(--color-gold-soft)", ...primaryText }} onClick={dismiss}>
          {t.backgroundLaunchDismiss}
        </button>
      </div>
    </div>
  );
}
