// The guided tour (components/OnboardingTour.tsx) and the screens it visits: what the tour needs a screen
// to show while one of its steps explains it. Only the Mushaf reader needs this — its tools are hidden
// until the page is tapped, and a verse's actions until a verse is selected. The tour never presses a
// real control and never changes a saved setting: the reader shows its own controls (and marks the page's
// first verse) on request, and the tour sets null when it leaves the Mushaf or ends.
//
// The latest request is kept, so a reader that mounts after the tour asked (the tour navigates first)
// still applies it.

export interface ReaderTourState {
  /** The reader's tools and page controls shown. */
  controls: boolean;
  /** The page's first verse selected, so its actions show (nothing is saved, nothing opens). */
  selectFirstVerse: boolean;
}

let current: ReaderTourState | null = null;
const listeners = new Set<(state: ReaderTourState | null) => void>();

export function setReaderTourState(state: ReaderTourState | null): void {
  if (state === current || (state && current && state.controls === current.controls && state.selectFirstVerse === current.selectFirstVerse)) return;
  current = state;
  for (const listener of [...listeners]) listener(state);
}

/** The reader follows the tour's request; it gets the current one at once (if any). */
export function subscribeReaderTour(listener: (state: ReaderTourState | null) => void): () => void {
  listeners.add(listener);
  if (current) listener(current);
  return () => listeners.delete(listener);
}

/** The request in force (tests). */
export function readerTourState(): ReaderTourState | null {
  return current;
}
