import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import type { LookId } from "../theme/looks";
import { FloatingTasbeeh, isFloatingTasbeehAvailable, type FloatingBackgroundState } from "./floatingTasbeehBridge";

/**
 * The Tasbeeh counter's optional background (2026-12-04) — the web half of
 * android/.../floatingtasbeeh/FloatingBackgrounds.kt, whose JVM test fails if the
 * gradient stops or the scrim here ever drift from the native ones.
 *
 * "default" draws the look's own deep veil, exactly as before. The built-ins are deep
 * gradients that keep the ivory ink and gold readable with no overlay. A gallery photo
 * (Android photo picker, native only) is drawn under a fixed scrim of the look's deep
 * colour. Static backgrounds only: nothing animates, nothing redraws on its own.
 */
export type FloatingBackgroundId = "default" | "fajr" | "maghrib" | "layl" | "photo";

export const BUILT_IN_BACKGROUNDS: readonly { id: Exclude<FloatingBackgroundId, "default" | "photo">; stops: readonly string[] }[] = [
  { id: "fajr", stops: ["#0f1d38", "#2b3557", "#5b4a5c"] },
  { id: "maghrib", stops: ["#1a1730", "#3f2a3a", "#6a4636"] },
  { id: "layl", stops: ["#05091a", "#0b1330", "#16234a"] },
];

/** Must equal FloatingBackgrounds.PHOTO_SCRIM_ALPHA. */
export const PHOTO_SCRIM_ALPHA = 0.82;
/** Must equal FullScreenCounterView.VEIL_ALPHA: the default veil's strength. */
export const DEFAULT_VEIL_ALPHA = 0.86;

/** The native counter's colours per look (android/.../look/AppLook.kt) — the in-app counter draws the same. */
export const COUNTER_COLORS: Readonly<Record<LookId, { deep: string; ink: string; gold: string }>> = {
  classic: { deep: "#0a1928", ink: "#f2e6cd", gold: "#c6a15b" },
  night: { deep: "#0a1330", ink: "#f3e9d2", gold: "#d6b26c" },
  nature: { deep: "#183022", ink: "#f1ead4", gold: "#c6a15b" },
  sunset: { deep: "#2b1b3f", ink: "#f7eaf2", gold: "#c6a15b" },
};

const STORAGE_KEY = "dithar:tasbeeh:background:v1";
const KNOWN: readonly string[] = ["default", "photo", ...BUILT_IN_BACKGROUNDS.map((b) => b.id)];

export function normalizeBackgroundId(id: unknown): FloatingBackgroundId {
  return typeof id === "string" && KNOWN.includes(id) ? (id as FloatingBackgroundId) : "default";
}

export interface CounterBackground {
  id: FloatingBackgroundId;
  /** A URL the web view can show, only for "photo". */
  photoUrl?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** The CSS `background` for a counter surface in [look] — the in-app counter and the Settings preview use the same. */
export function counterBackgroundCss(background: CounterBackground, look: LookId): string {
  const deep = COUNTER_COLORS[look].deep;
  const built = BUILT_IN_BACKGROUNDS.find((b) => b.id === background.id);
  if (built) return `linear-gradient(180deg, ${built.stops.join(", ")})`;
  if (background.id === "photo" && background.photoUrl) {
    const scrim = hexToRgba(deep, PHOTO_SCRIM_ALPHA);
    return `linear-gradient(${scrim}, ${scrim}), center / cover no-repeat url("${background.photoUrl}"), ${deep}`;
  }
  // Inside the app there is nothing under the veil but the app itself, so the default is the deep colour at full strength.
  return deep;
}

function fromNative(state: FloatingBackgroundState): CounterBackground {
  const id = normalizeBackgroundId(state.id);
  if (id === "photo" && state.photoPath) {
    return { id, photoUrl: `${Capacitor.convertFileSrc(state.photoPath)}?v=${state.photoVersion ?? 0}` };
  }
  return { id: id === "photo" ? "default" : id };
}

function loadLocal(): CounterBackground {
  try {
    const id = normalizeBackgroundId(localStorage.getItem(STORAGE_KEY));
    return { id: id === "photo" ? "default" : id };
  } catch {
    return { id: "default" };
  }
}

const listeners = new Set<(bg: CounterBackground) => void>();
let current: CounterBackground = loadLocal();
function publish(next: CounterBackground) {
  current = next;
  for (const l of listeners) l(next);
}

/** Whether a gallery photo can be chosen (Android's photo picker). */
export const canPickBackgroundPhoto = () => isFloatingTasbeehAvailable();

export async function readCounterBackground(): Promise<CounterBackground> {
  if (!isFloatingTasbeehAvailable()) return loadLocal();
  try {
    const next = fromNative(await FloatingTasbeeh.getBackground());
    publish(next);
    return next;
  } catch {
    return current;
  }
}

/** A built-in or "default" (restore). On Android the native store keeps it, so the floating counter follows at once. */
export async function setCounterBackground(id: Exclude<FloatingBackgroundId, "photo">): Promise<CounterBackground> {
  if (!isFloatingTasbeehAvailable()) {
    try {
      if (id === "default") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* storage full or blocked: the choice simply isn't kept */
    }
    const next = { id };
    publish(next);
    return next;
  }
  const next = fromNative(await FloatingTasbeeh.setBackground({ id }));
  publish(next);
  return next;
}

/** Opens the photo picker. Resolves with the new background, or null if cancelled. Throws if the picture couldn't be read. */
export async function pickCounterBackgroundPhoto(): Promise<CounterBackground | null> {
  const result = await FloatingTasbeeh.pickBackgroundPhoto();
  if (result.cancelled) return null;
  const next = fromNative(result);
  publish(next);
  return next;
}

/** The current background, kept in step across the Settings page and the counter. */
export function useCounterBackground(): CounterBackground {
  const [bg, setBg] = useState<CounterBackground>(current);
  useEffect(() => {
    listeners.add(setBg);
    void readCounterBackground();
    return () => {
      listeners.delete(setBg);
    };
  }, []);
  return bg;
}
