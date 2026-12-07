import { FloatingTasbeeh, isFloatingTasbeehAvailable } from "./floatingTasbeehBridge";

/**
 * What the «السبحة» tab opens (2026-12-04: the floating counter is the primary Tasbeeh).
 *
 *  - "floating": the native floating counter, full screen over the app (and over any app
 *    the user switches to). The tab activates the one running instance; it never starts
 *    a second one (FloatingTasbeehPlugin.activate).
 *  - "in-app": the in-app counter (TasbeehScreen), a replica of the floating one, where the
 *    floating counter can't run (web, iOS, the overlay permission refused), where the user
 *    turned «فوق التطبيقات» off, or where Voice Tasbeeh is on — listening needs DITHAR in
 *    the foreground, which the floating counter over another app is not.
 *  - "hint": the first tap on a phone that can float — the app explains once what the tab
 *    now does before anything appears over it.
 */
export type TasbeehLaunch = "floating" | "in-app" | "hint";

const FLOATING_PREFERRED_KEY = "dithar:tasbeeh:floatingPreferred:v1";
const VOICE_PREFERRED_KEY = "dithar:tasbeeh:voicePreferred:v1";
const HINT_SEEN_KEY = "dithar:tasbeeh:floatingHintSeen:v1";

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}
function writeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* blocked storage: the choice lasts this session only */
  }
}

/** «فوق التطبيقات» in Settings → السبحة. On by default: floating is the primary experience. */
export const loadFloatingPreferred = () => readFlag(FLOATING_PREFERRED_KEY, true);
export const saveFloatingPreferred = (on: boolean) => writeFlag(FLOATING_PREFERRED_KEY, on);

/** «التسبيح الصوتي» in Settings → السبحة: the tab opens the in-app counter, already listening. Off by default. */
export const loadVoicePreferred = () => readFlag(VOICE_PREFERRED_KEY, false);
export const saveVoicePreferred = (on: boolean) => writeFlag(VOICE_PREFERRED_KEY, on);

export const floatingHintSeen = () => readFlag(HINT_SEEN_KEY, false);
export const markFloatingHintSeen = () => writeFlag(HINT_SEEN_KEY, true);

/**
 * The user turned down «الظهور فوق التطبيقات» (2026-12-07): the tab then opens the in-app counter
 * without sending them to Android's page again on every tap. Granted later — from the in-app
 * counter's line, Settings → السبحة, or the hint — clears it, and the tab floats again.
 */
const OVERLAY_DECLINED_KEY = "dithar:tasbeeh:overlayDeclined:v1";
export const overlayPermissionDeclined = () => readFlag(OVERLAY_DECLINED_KEY, false);
export const saveOverlayPermissionDeclined = (declined: boolean) => writeFlag(OVERLAY_DECLINED_KEY, declined);

/** Where the tab goes, without side effects. */
export function tasbeehLaunchTarget(): TasbeehLaunch {
  if (!isFloatingTasbeehAvailable() || !loadFloatingPreferred() || loadVoicePreferred()) return "in-app";
  return floatingHintSeen() ? "floating" : "hint";
}

/**
 * Shows the floating counter — the real one, drawn by Android over every app and still there
 * once DITHAR's own screen is closed (FloatingTasbeehService). Resolves "in-app" when it can't
 * appear — the permission refused, or the bridge failed — so the caller always shows a counter.
 * When the overlay permission is missing, Android's page for it is opened first (2026-12-07:
 * requested when needed), unless the user already turned it down there ([overlayPermissionDeclined]):
 * then straight to the in-app counter, whose own line still offers it. [askPermission] true (the
 * first-tap hint's «متابعة», an explicit choice) asks even after an earlier refusal.
 */
export async function showFloatingTasbeeh(askPermission = !overlayPermissionDeclined()): Promise<"floating" | "in-app"> {
  try {
    if (askPermission) {
      const { granted } = await FloatingTasbeeh.isOverlayPermissionGranted();
      if (!granted) {
        const asked = await FloatingTasbeeh.requestOverlayPermission();
        saveOverlayPermissionDeclined(!asked.granted);
        if (!asked.granted) return "in-app";
      }
    }
    const { shown } = await FloatingTasbeeh.activate();
    return shown ? "floating" : "in-app";
  } catch {
    return "in-app";
  }
}
