// Small style helpers shared by the Tasbeeh counter's parts (TasbeehCounterParts.tsx).
import { COUNTER_COLORS } from "./floatingBackgrounds";
import type { LookId } from "../theme/looks";

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Native dhikr sizes (FullScreenCounterView.render): long adhkar get smaller, and always wrap. */
export function dhikrFontPx(length: number): number {
  if (length > 70) return 22;
  if (length > 34) return 27;
  return 34;
}

export function counterPalette(look: LookId) {
  return COUNTER_COLORS[look];
}

