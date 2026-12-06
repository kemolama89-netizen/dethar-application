// «الحفظ والمراجعة», Phase 2: the memorization method the user chose (data/hifzMethods.ts).
//
// Kept under its OWN key, apart from the Phase 1 answers (lib/hifzOnboarding.ts), so choosing or
// changing a method never touches them — nor, later, any memorization record. Every choice is
// appended to `history` with its time; changing the method adds an entry and removes nothing.
// Later phases read `current` to build the day on the chosen method's own parts.
import { HIFZ_METHOD_IDS } from "../data/hifzMethods";
import type { HifzMethodId } from "../data/hifzMethods";
import { notifyHifzChanged } from "./hifzChanges";

export const HIFZ_METHOD_KEY = "dithar:hifz:method:v1";

export type HifzMethodChoice = { method: HifzMethodId; at: number };
export type HifzMethodState = {
  /** The method in use, or null before the first choice. */
  current: HifzMethodId | null;
  /** Every choice, oldest first. */
  history: HifzMethodChoice[];
};

const EMPTY: HifzMethodState = { current: null, history: [] };

export const isHifzMethodId = (v: unknown): v is HifzMethodId => typeof v === "string" && (HIFZ_METHOD_IDS as readonly string[]).includes(v);

export function loadHifzMethod(): HifzMethodState {
  try {
    const raw = localStorage.getItem(HIFZ_METHOD_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<HifzMethodState> | null;
    const history = Array.isArray(parsed?.history)
      ? parsed.history.filter((c): c is HifzMethodChoice => !!c && isHifzMethodId(c.method) && typeof c.at === "number" && Number.isFinite(c.at))
      : [];
    const current = isHifzMethodId(parsed?.current) ? parsed.current : (history.at(-1)?.method ?? null);
    return { current, history };
  } catch {
    return EMPTY;
  }
}

/** Saves `method` as the one in use. Choosing the method already in use changes nothing. */
export function chooseHifzMethod(state: HifzMethodState, method: HifzMethodId, now = Date.now()): HifzMethodState {
  if (!isHifzMethodId(method) || state.current === method) return state;
  const next: HifzMethodState = { current: method, history: [...state.history, { method, at: now }] };
  try {
    localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable: the choice still holds for this session.
  }
  notifyHifzChanged();
  return next;
}
