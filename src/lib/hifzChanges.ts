// «الحفظ والمراجعة»: a signal that the saved plan, the «محفوظي» map or the chosen method changed
// (Phase 4B, 2026-12-06). The three save functions call notifyHifzChanged after writing; the daily
// notification (lib/hifzNotify.ts) listens, so its prepared days follow every change. It carries no
// data and changes nothing: the plan engine stays the only source of the day's tasks.
const listeners = new Set<() => void>();

export function notifyHifzChanged(): void {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // A listener's failure never affects the save that announced the change.
    }
  }
}

export function subscribeHifzChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
