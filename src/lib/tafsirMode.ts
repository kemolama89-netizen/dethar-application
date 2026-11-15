// Which Tafsir the reader shows under a verse, in Basa'ir and in the Tafsir booklet: al-Sa'di
// alone (the default, as before), al-Muyassar alone, or both together. One choice for both
// surfaces, remembered on this device. A convenience: without storage it is al-Sa'di.
import { useCallback, useEffect, useState } from "react";

export type TafsirMode = "saadi" | "muyassar" | "both";
export const TAFSIR_MODES: readonly TafsirMode[] = ["saadi", "muyassar", "both"];
export const DEFAULT_TAFSIR_MODE: TafsirMode = "saadi";

const KEY = "dithar:tafsir:mode:v1";
const EVENT = "dithar:tafsir-mode";

export function loadTafsirMode(): TafsirMode {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown;
    if (TAFSIR_MODES.includes(value as TafsirMode)) return value as TafsirMode;
  } catch {
    // Unavailable storage or an unreadable value.
  }
  return DEFAULT_TAFSIR_MODE;
}

export function saveTafsirMode(mode: TafsirMode): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(mode));
  } catch {
    // Still applies for this session, through the event below.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<TafsirMode>(EVENT, { detail: mode }));
}

/** The mode, kept in step across every open surface (Basa'ir under the booklet's Mushaf, and so on). */
export function useTafsirMode(): [TafsirMode, (mode: TafsirMode) => void] {
  const [mode, setMode] = useState<TafsirMode>(loadTafsirMode);
  useEffect(() => {
    const on = (e: Event) => setMode((e as CustomEvent<TafsirMode>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const choose = useCallback((next: TafsirMode) => {
    setMode(next);
    saveTafsirMode(next);
  }, []);
  return [mode, choose];
}

export const showsSaadi = (mode: TafsirMode) => mode !== "muyassar";
export const showsMuyassar = (mode: TafsirMode) => mode !== "saadi";
