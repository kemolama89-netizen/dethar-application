// @vitest-environment jsdom
//
// The in-app Tasbeeh counter (2026-12-04: the replica of the floating counter that
// replaced the old in-app screen). Mounts the REAL TasbeehScreen under the same
// providers App.tsx uses. Carries over every behaviour of the old screen that the
// counter still owns — tapping, pacing, live sync with the floating counter, voice
// crediting and batching, selection sync and persistence, the one-time celebration.
// Reset, Reset All and targets moved to Settings → السبحة: TasbeehSettingsView.test.tsx.
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { TasbeehScreen } from "./TasbeehScreen";
import { LanguageProvider } from "../theme/LanguageContext";
import { ThemeProvider } from "../theme/ThemeContext";
import { PaletteProvider } from "../theme/PaletteContext";
import { LookProvider } from "../theme/LookContext";
import { dhikrItems, tasbeehLabels } from "../data/tasbeeh";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { loadTasbeehCounters, saveTasbeehCounters } from "../lib/tasbeehCounters";
import { getTasbeehStats, clearAllStats } from "../lib/stats";
import { dismissTopBackOverlay, backOverlayCount } from "../lib/backOverlays";

vi.mock("../lib/floatingTasbeehBridge", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/floatingTasbeehBridge")>();
  return {
    ...actual,
    isFloatingTasbeehAvailable: vi.fn(() => true),
    FloatingTasbeeh: {
      ...actual.FloatingTasbeeh,
      syncLiveCount: vi.fn().mockResolvedValue(undefined),
      resetAllLiveCounts: vi.fn().mockResolvedValue(undefined),
      setEnabled: vi.fn().mockResolvedValue(undefined),
      getSelectedDhikr: vi.fn().mockResolvedValue({ dhikrId: 1 }),
      setSelectedDhikr: vi.fn().mockResolvedValue(undefined),
      addListener: vi.fn().mockResolvedValue({ remove: vi.fn() }),
      isOverlayPermissionGranted: vi.fn().mockResolvedValue({ granted: true }),
      requestOverlayPermission: vi.fn().mockResolvedValue({ granted: true }),
      activate: vi.fn().mockResolvedValue({ shown: true }),
      getBackground: vi.fn().mockResolvedValue({ id: "default" }),
    },
  };
});
import { FloatingTasbeeh } from "../lib/floatingTasbeehBridge";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const t = tasbeehLabels.ar; // LanguageProvider's own initial language
const s = tasbeehSurfaceLabels.ar;
const ALL_TIME = { kind: "all" } as const;

async function mountTasbeehScreen(props: { onClose?: () => void; onOpenSettings?: () => void; autoListen?: boolean } = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageProvider>
        <ThemeProvider>
          <PaletteProvider>
            <LookProvider>
              <TasbeehScreen onClose={props.onClose ?? (() => {})} onOpenSettings={props.onOpenSettings ?? (() => {})} autoListen={props.autoListen} />
            </LookProvider>
          </PaletteProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );
  });
  return {
    container,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      document.body.removeChild(container);
    },
  };
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text));
  if (!button) throw new Error(`No button found with text "${text}"`);
  return button as HTMLButtonElement;
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.click();
  });
}

const tapButton = (container: HTMLElement) => container.querySelector(`button[aria-label="${t.incrementAria}"]`) as HTMLButtonElement;
const voiceButton = (container: HTMLElement) => container.querySelector(`button[aria-label="${s.voiceOffAria}"], button[aria-label="${s.voiceOnAria}"]`) as HTMLButtonElement;
const sheetRow = (container: HTMLElement, dhikrAr: string) =>
  Array.from(container.querySelectorAll("[data-adhkar-sheet] button[aria-pressed]")).find((b) => b.textContent?.includes(dhikrAr)) as HTMLButtonElement | undefined;

/** Picks a dhikr the way a user does: «الأذكار», then its row in the sheet. */
async function selectDhikr(container: HTMLElement, dhikrAr: string) {
  await click(findButtonByText(container, s.adhkar));
  const row = sheetRow(container, dhikrAr);
  if (!row) throw new Error(`No sheet row for "${dhikrAr}"`);
  await click(row);
}

/** The dhikr being counted: the counter shows it, and the sheet marks it. */
async function isSelected(container: HTMLElement, dhikrAr: string): Promise<boolean> {
  await click(findButtonByText(container, s.adhkar));
  const pressed = sheetRow(container, dhikrAr)?.getAttribute("aria-pressed") === "true";
  await click(container.querySelector(`[data-adhkar-sheet] button[aria-label="${s.sheetClose}"]`) as HTMLButtonElement);
  return pressed;
}

function displayedCount(container: HTMLElement): string | null {
  return container.querySelector("[data-count]")?.textContent ?? null;
}

beforeEach(() => {
  localStorage.clear();
  clearAllStats();
  vi.mocked(FloatingTasbeeh.syncLiveCount).mockClear();
  vi.mocked(FloatingTasbeeh.resetAllLiveCounts).mockClear();
  vi.mocked(FloatingTasbeeh.setEnabled).mockClear();
  vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockClear().mockResolvedValue({ dhikrId: dhikrItems[0].id });
  vi.mocked(FloatingTasbeeh.setSelectedDhikr).mockClear();
  vi.mocked(FloatingTasbeeh.addListener).mockClear();
  vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockClear().mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockClear().mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.activate).mockClear().mockResolvedValue({ shown: true });
});

describe("TasbeehScreen — the floating counter's design, inside the app", () => {
  it("shows the hint, the dhikr, its count, and the three controls الأذكار · الصوت · إغلاق", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(container.textContent).toContain(s.hint);
    expect(tapButton(container).textContent).toContain(dhikrItems[0].dhikr_ar);
    expect(displayedCount(container)).toBe("0");
    expect(findButtonByText(container, s.adhkar)).toBeTruthy();
    expect(voiceButton(container).textContent).toContain(s.voice);
    expect(container.querySelector(`button[aria-label="${s.closeAria}"]`)).not.toBeNull();
    // No target, no hairline line.
    expect(container.querySelector("[data-target-line]")).toBeNull();
    await unmount();
  });

  it("shows «33 من 100» and the hairline when the dhikr has a target", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 33 });
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [dhikrItems[0].id]: "100" }));
    const { container, unmount } = await mountTasbeehScreen();
    expect(container.querySelector("[data-target-line]")?.textContent).toBe(`33 ${s.of} 100`);
    await unmount();
  });

  it("إغلاق closes the counter", async () => {
    const onClose = vi.fn();
    const { container, unmount } = await mountTasbeehScreen({ onClose });
    await click(container.querySelector(`button[aria-label="${s.closeAria}"]`) as HTMLButtonElement);
    expect(onClose).toHaveBeenCalledTimes(1);
    await unmount();
  });

  it("a touch with the Adhkar sheet open only closes it — it never counts", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    await click(findButtonByText(container, s.adhkar));
    expect(container.querySelector("[data-adhkar-sheet]")).not.toBeNull();
    await click(tapButton(container));
    expect(container.querySelector("[data-adhkar-sheet]")).toBeNull();
    expect(loadTasbeehCounters()[dhikrItems[0].id] ?? 0).toBe(0);
    await unmount();
  });

  it("the sheet opens where scrollIntoView returns a Promise (current Chromium) — it must not be taken for an effect cleanup", async () => {
    const proto = Element.prototype as unknown as { scrollIntoView?: unknown };
    const original = proto.scrollIntoView;
    proto.scrollIntoView = () => Promise.resolve();
    try {
      const { container, unmount } = await mountTasbeehScreen();
      await click(findButtonByText(container, s.adhkar));
      expect(container.querySelector("[data-adhkar-sheet]")).not.toBeNull();
      await click(container.querySelector(`[data-adhkar-sheet] button[aria-label="${s.sheetClose}"]`) as HTMLButtonElement);
      expect(container.querySelector("[data-adhkar-sheet]")).toBeNull();
      await unmount();
    } finally {
      proto.scrollIntoView = original;
    }
  });

  it("system Back closes the Adhkar sheet first", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    await click(findButtonByText(container, s.adhkar));
    expect(backOverlayCount()).toBe(1);
    await act(async () => {
      expect(dismissTopBackOverlay()).toBe(true);
    });
    expect(container.querySelector("[data-adhkar-sheet]")).toBeNull();
    await unmount();
    expect(backOverlayCount()).toBe(0);
  });

  it("the sheet's «الإعدادات» opens Settings → السبحة", async () => {
    const onOpenSettings = vi.fn();
    const { container, unmount } = await mountTasbeehScreen({ onOpenSettings });
    await click(findButtonByText(container, s.adhkar));
    await click(findButtonByText(container.querySelector("[data-adhkar-sheet]") as HTMLElement, s.settings));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    await unmount();
  });
});

describe("TasbeehScreen — manual tap and pacing", () => {
  it("a single tap increments the displayed count, persists the counter, and records exactly one Statistics event", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(displayedCount(container)).toBe("0");
    await click(tapButton(container));
    expect(displayedCount(container)).toBe("1");
    expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(1);
    const stats = getTasbeehStats(ALL_TIME);
    expect(stats.total).toBe(1);
    expect(stats.perDhikr).toEqual([{ dhikrId: String(dhikrItems[0].id), total: 1 }]);
    await unmount();
  });

  it("a second tap during the dhikr's pacing time is silently ignored; after it, the next tap counts", async () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    try {
      const { container, unmount } = await mountTasbeehScreen();
      await click(tapButton(container));
      await click(tapButton(container));
      expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(1);
      vi.advanceTimersByTime(10_000);
      await click(tapButton(container));
      expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(2);
      expect(getTasbeehStats(ALL_TIME).total).toBe(2);
      await unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("TasbeehScreen — Floating Tasbeeh live sync", () => {
  it("a manual tap pushes the SAME updated count to native via syncLiveCount", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    await click(tapButton(container));
    expect(FloatingTasbeeh.syncLiveCount).toHaveBeenCalledWith({ dhikrId: dhikrItems[0].id, count: 1 });
    await unmount();
  });

  it("a Floating Tasbeeh tap reconciled while the counter is open updates the displayed count immediately", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(displayedCount(container)).toBe("0");
    await act(async () => {
      saveTasbeehCounters({ [dhikrItems[0].id]: 10 });
    });
    expect(displayedCount(container)).toBe("10");
    await unmount();
  });

  it("unsubscribes on unmount — a later external counters write never touches an unmounted counter", async () => {
    const { unmount } = await mountTasbeehScreen();
    await unmount();
    expect(() => saveTasbeehCounters({ [dhikrItems[0].id]: 3 })).not.toThrow();
  });

  it("clearing Statistics never touches the live counters", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 12 });
    const { container, unmount } = await mountTasbeehScreen();
    expect(displayedCount(container)).toBe("12");
    clearAllStats();
    expect(displayedCount(container)).toBe("12");
    expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(12);
    await unmount();
  });

  it("never turns the floating counter on or off by itself", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    await click(tapButton(container));
    expect(FloatingTasbeeh.setEnabled).not.toHaveBeenCalled();
    expect(FloatingTasbeeh.activate).not.toHaveBeenCalled();
    await unmount();
  });
});

describe("TasbeehScreen — the overlay permission offer (Android, floating preferred)", () => {
  it("offers «السماح» only when the permission is missing; granting it hands over to the floating counter", async () => {
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    const onClose = vi.fn();
    const { container, unmount } = await mountTasbeehScreen({ onClose });
    expect(container.querySelector("[data-overlay-offer]")).not.toBeNull();
    await click(findButtonByText(container, s.allowOverlayAction));
    expect(FloatingTasbeeh.requestOverlayPermission).toHaveBeenCalledTimes(1);
    expect(FloatingTasbeeh.activate).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    await unmount();
  });

  it("says nothing when the permission is granted", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(container.querySelector("[data-overlay-offer]")).toBeNull();
    await unmount();
  });

  it("says nothing when the user turned «فوق التطبيقات» off", async () => {
    localStorage.setItem("dithar:tasbeeh:floatingPreferred:v1", "0");
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    const { container, unmount } = await mountTasbeehScreen();
    expect(container.querySelector("[data-overlay-offer]")).toBeNull();
    await unmount();
  });
});

// Minimal fake SpeechRecognition — just enough to drive one target-switch
// completion-crediting scenario end-to-end through the REAL useVoiceTasbeeh
// hook and the REAL TasbeehScreen consumer. Deliberately not shared with
// useVoiceTasbeeh.live.test.ts's own (more elaborate) fixture — a much
// smaller, purpose-built one for this file's own narrower need.
interface FakeVoiceResult extends Array<{ transcript: string }> {
  isFinal: boolean;
}
class FakeVoiceRecognition extends EventTarget {
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onstart: ((ev: Event) => void) | null = null;
  onend: ((ev: Event) => void) | null = null;
  onresult: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  started = false;
  private queuedFinalResult: string | null = null;

  start() {
    this.started = true;
    FakeVoiceRecognition.instances.push(this);
  }

  // Arms a final result this instance delivers as part of its OWN stop() —
  // before onend — mirroring the real stop()-based target-switch fix this
  // scenario exercises (a trailing, fully valid completion for the OLD
  // target, delivered right as the switch to a new one begins).
  queueFinalResultOnStop(text: string) {
    this.queuedFinalResult = text;
  }

  stop() {
    if (this.queuedFinalResult !== null) {
      const text = this.queuedFinalResult;
      this.queuedFinalResult = null;
      const results: FakeVoiceResult[] = [Object.assign([{ transcript: text }], { isFinal: true })];
      this.onresult?.({ resultIndex: 0, results });
    }
    this.finish();
  }

  abort() {
    this.finish();
  }

  private finish() {
    if (!this.started) return;
    this.started = false;
    this.onend?.(new Event("end"));
  }

  fireStart() {
    this.onstart?.(new Event("start"));
  }

  static instances: FakeVoiceRecognition[] = [];
  static reset() {
    FakeVoiceRecognition.instances = [];
  }
}

describe("TasbeehScreen — Voice Tasbeeh completion crediting (target-switch trailing completion)", () => {
  beforeEach(() => {
    FakeVoiceRecognition.reset();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeVoiceRecognition;
  });

  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it("E. a trailing completion delivered while switching dhikr is credited to the OLD dhikr's persisted count, leaves the NEW dhikr's count untouched, and preserves every other dhikr's existing saved count", async () => {
    const oldItem = dhikrItems[0];
    const newItem = dhikrItems[1];
    const untouchedItem = dhikrItems[2];
    saveTasbeehCounters({ [oldItem.id]: 3, [untouchedItem.id]: 7 });

    const { container, unmount } = await mountTasbeehScreen();
    // oldItem is selected by default (dhikrItems[0]).
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });
    // A fully valid trailing completion of the OLD (currently selected)
    // dhikr, armed to be delivered by ITS OWN stop() — i.e. exactly when
    // the upcoming switch tears it down.
    FakeVoiceRecognition.instances[0].queueFinalResultOnStop(oldItem.dhikr_ar);

    // Switch to a different dhikr BEFORE the trailing completion above has
    // been delivered — this is what triggers instance[0].stop().
    await selectDhikr(container, newItem.dhikr_ar);

    const counters = loadTasbeehCounters();
    expect(counters[oldItem.id]).toBe(4); // 3 + the trailing completion
    expect(counters[newItem.id] ?? 0).toBe(0); // must NOT have inherited the +1
    expect(counters[untouchedItem.id]).toBe(7); // unrelated saved count, untouched

    // The screen is now showing the NEW dhikr — its displayed count must
    // be 0, not a premature 1 from the old dhikr's trailing completion.
    expect(displayedCount(container)).toBe("0");

    await unmount();
  });
});

// Regression coverage for the stats-persistence latency optimization
// (recordTasbeehRepetitions batching a burst's writes into one — see
// applyVoiceRepetitions in TasbeehScreen.tsx and recordTasbeehRepetitions's
// own doc comment in stats.ts). None of these change the matching engine —
// they exercise the REAL useVoiceTasbeeh hook + REAL matcher through
// TasbeehScreen, same as the crediting suite above, and assert both the
// displayed/persisted COUNT and the persisted STATS LOG stay correct.

function fireFinalResult(instance: FakeVoiceRecognition, resultIndex: number, text: string) {
  const results = [Object.assign([{ transcript: text }], { isFinal: true })];
  instance.onresult?.({ resultIndex, results });
}

describe("TasbeehScreen — Voice Tasbeeh latency optimization (stats write batching)", () => {
  beforeEach(() => {
    FakeVoiceRecognition.reset();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeVoiceRecognition;
  });

  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it("rapid genuine repetitions delivered in a single recognition result all count, and are all recorded to stats", async () => {
    const item = dhikrItems[0]; // "سُبْحَانَ اللَّهِ" — a plain 2-token dhikr
    const { container, unmount } = await mountTasbeehScreen();
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });

    // One final result whose transcript is the dhikr recited three times in
    // a row, unbroken — the shape a fast reciter's single continuous
    // native segment takes. The matcher must find all three completions
    // (see voiceTasbeehMatch.ts's replay()), and applyVoiceRepetitions must
    // credit and record all three, not just one.
    const burstText = `${item.dhikr_ar} ${item.dhikr_ar} ${item.dhikr_ar}`;
    await act(async () => {
      fireFinalResult(FakeVoiceRecognition.instances[0], 0, burstText);
    });

    expect(displayedCount(container)).toBe("3");
    expect(loadTasbeehCounters()[item.id]).toBe(3);
    const stats = getTasbeehStats(ALL_TIME);
    expect(stats.total).toBe(3);
    expect(stats.perDhikr).toEqual([{ dhikrId: String(item.id), total: 3 }]);

    await unmount();
  });

  it("a replayed/resent final result for the same recognition segment never double-counts (exactly-once) or double-records to stats", async () => {
    const item = dhikrItems[0];
    const { container, unmount } = await mountTasbeehScreen();
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });

    await act(async () => {
      fireFinalResult(FakeVoiceRecognition.instances[0], 0, item.dhikr_ar);
    });
    expect(displayedCount(container)).toBe("1");

    // The exact same segmentId (0) resending the exact same already-final
    // content — a real, observed SpeechRecognition replay pattern (see
    // voiceTasbeehMatch.ts's class-level comment). Must be a pure no-op.
    await act(async () => {
      fireFinalResult(FakeVoiceRecognition.instances[0], 0, item.dhikr_ar);
    });

    expect(displayedCount(container)).toBe("1");
    expect(loadTasbeehCounters()[item.id]).toBe(1);
    const stats = getTasbeehStats(ALL_TIME);
    expect(stats.total).toBe(1);

    await unmount();
  });

  it("target switching still records stats to the dhikr the matcher actually credited, never the newly-selected one", async () => {
    const oldItem = dhikrItems[0];
    const newItem = dhikrItems[1];
    const { container, unmount } = await mountTasbeehScreen();
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });
    FakeVoiceRecognition.instances[0].queueFinalResultOnStop(oldItem.dhikr_ar);

    await selectDhikr(container, newItem.dhikr_ar);

    const stats = getTasbeehStats(ALL_TIME);
    expect(stats.total).toBe(1);
    expect(stats.perDhikr).toEqual([{ dhikrId: String(oldItem.id), total: 1 }]);

    await unmount();
  });
});

// Selected-dhikr sync between the Floating Tasbeeh bubble and this screen
// (see floatingTasbeehSync.ts). Native holds the source of truth; this
// screen adopts it on mount, follows a floating-menu pick live, and pushes
// its own selection back. Counts are deliberately NOT part of this — they
// already share one store (tasbeehCounters.ts).
describe("TasbeehScreen — selected dhikr sync with Floating Tasbeeh", () => {
  it("adopts the dhikr the floating bubble is currently counting when it mounts", async () => {
    const chosen = dhikrItems[2];
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockResolvedValue({ dhikrId: chosen.id });
    const { container, unmount } = await mountTasbeehScreen();
    expect(await isSelected(container, chosen.dhikr_ar)).toBe(true);
    expect(await isSelected(container, dhikrItems[0].dhikr_ar)).toBe(false);
    await unmount();
  });

  it("shows the persisted count of the adopted dhikr — the same counter store the bubble writes", async () => {
    const chosen = dhikrItems[1];
    localStorage.setItem("dithar:tasbeeh:counters:v1", JSON.stringify({ [chosen.id]: 10 }));
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockResolvedValue({ dhikrId: chosen.id });
    const { container, unmount } = await mountTasbeehScreen();
    expect(displayedCount(container)).toBe("10");
    await unmount();
  });

  it("follows a floating-menu pick made while the screen is open", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    const calls = vi.mocked(FloatingTasbeeh.addListener).mock.calls as unknown as [string, (e: { dhikrId: number }) => void][];
    const handler = calls.find(([n]) => n === "selectedDhikrChanged")![1];
    const picked = dhikrItems[3];
    await act(async () => {
      handler({ dhikrId: picked.id });
    });
    expect(await isSelected(container, picked.dhikr_ar)).toBe(true);
    // A pick from native must never echo back to native (no feedback loop).
    expect(FloatingTasbeeh.setSelectedDhikr).not.toHaveBeenCalled();
    await unmount();
  });

  it("pushes an in-app selection to the floating bubble", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    await selectDhikr(container, dhikrItems[1].dhikr_ar);
    expect(FloatingTasbeeh.setSelectedDhikr).toHaveBeenCalledExactlyOnceWith({ dhikrId: dhikrItems[1].id });
    await unmount();
  });

  it("does not let a late native read overwrite a dhikr the user already picked here", async () => {
    let resolveRead!: (v: { dhikrId: number }) => void;
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockReturnValue(new Promise((r) => (resolveRead = r)));
    const { container, unmount } = await mountTasbeehScreen();
    await selectDhikr(container, dhikrItems[1].dhikr_ar);
    await act(async () => {
      resolveRead({ dhikrId: dhikrItems[4].id });
    });
    expect(await isSelected(container, dhikrItems[1].dhikr_ar)).toBe(true);
    expect(await isSelected(container, dhikrItems[4].dhikr_ar)).toBe(false);
    await unmount();
  });
});

// Selection persistence (src/lib/tasbeehSelection.ts) — "restart" is unmount + a fresh mount.
describe("TasbeehScreen — selected dhikr persistence", () => {
  beforeEach(() => {
    let nativeSelected: number = dhikrItems[0].id;
    vi.mocked(FloatingTasbeeh.setSelectedDhikr).mockImplementation(async ({ dhikrId }) => {
      nativeSelected = dhikrId;
    });
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockImplementation(async () => ({ dhikrId: nativeSelected }));
  });

  it("a first launch (nothing saved) starts on the first dhikr", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(await isSelected(container, dhikrItems[0].dhikr_ar)).toBe(true);
    await unmount();
  });

  it("reopens on the dhikr that was selected, not item 1", async () => {
    const first = await mountTasbeehScreen();
    await selectDhikr(first.container, dhikrItems[3].dhikr_ar);
    await first.unmount();
    const second = await mountTasbeehScreen();
    expect(await isSelected(second.container, dhikrItems[3].dhikr_ar)).toBe(true);
    expect(await isSelected(second.container, dhikrItems[0].dhikr_ar)).toBe(false);
    await second.unmount();
  });

  it("ignores a saved selection that no longer matches the library", async () => {
    localStorage.setItem("dithar:tasbeeh:selectedDhikr:v1", "9999");
    const { container, unmount } = await mountTasbeehScreen();
    expect(await isSelected(container, dhikrItems[0].dhikr_ar)).toBe(true);
    await unmount();
  });

  it("persists a dhikr adopted from the floating bubble so a restart keeps it", async () => {
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockResolvedValue({ dhikrId: dhikrItems[4].id });
    const first = await mountTasbeehScreen();
    expect(await isSelected(first.container, dhikrItems[4].dhikr_ar)).toBe(true);
    await first.unmount();
    vi.mocked(FloatingTasbeeh.getSelectedDhikr).mockResolvedValue({ dhikrId: dhikrItems[4].id });
    const second = await mountTasbeehScreen();
    expect(await isSelected(second.container, dhikrItems[4].dhikr_ar)).toBe(true);
    await second.unmount();
  });
});

// The one-time celebration per target reach is persisted, so it never replays after a remount.
describe("TasbeehScreen — celebration state survives navigation", () => {
  const CELEBRATED_KEY = "dithar:tasbeeh:celebrated:v1";
  let vibrate: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    FakeVoiceRecognition.reset();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeVoiceRecognition;
    vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
  });
  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    delete (navigator as unknown as { vibrate?: unknown }).vibrate;
  });

  it("reaching a target by tapping records the celebration once and shows «تم الوصول للهدف»", async () => {
    const id = dhikrItems[0].id;
    saveTasbeehCounters({ [id]: 1 });
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [id]: "2" }));
    const { container, unmount } = await mountTasbeehScreen();
    await click(tapButton(container));
    expect(JSON.parse(localStorage.getItem(CELEBRATED_KEY)!)).toEqual({ [id]: 2 });
    expect(container.textContent).toContain(t.targetReached);
    await unmount();
  });

  it("does not re-celebrate a target on a voice completion after leaving and returning", async () => {
    const item = dhikrItems[0];
    const other = dhikrItems[1];
    saveTasbeehCounters({ [item.id]: 5 });
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [item.id]: "3" }));
    localStorage.setItem(CELEBRATED_KEY, JSON.stringify({ [item.id]: 3 }));
    const { container, unmount } = await mountTasbeehScreen();
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });
    FakeVoiceRecognition.instances[0].queueFinalResultOnStop(item.dhikr_ar);
    await selectDhikr(container, other.dhikr_ar);
    expect(loadTasbeehCounters()[item.id]).toBeGreaterThan(5);
    expect(vibrate).not.toHaveBeenCalled(); // the voice path vibrates only to celebrate
    expect(JSON.parse(localStorage.getItem(CELEBRATED_KEY)!)).toEqual({ [item.id]: 3 });
    await unmount();
  });

  it("control: the same voice completion DOES celebrate when that target has not been celebrated yet", async () => {
    const item = dhikrItems[0];
    const other = dhikrItems[1];
    saveTasbeehCounters({ [item.id]: 5 });
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [item.id]: "3" }));
    const { container, unmount } = await mountTasbeehScreen();
    await click(voiceButton(container));
    await act(async () => {
      FakeVoiceRecognition.instances[0].fireStart();
    });
    FakeVoiceRecognition.instances[0].queueFinalResultOnStop(item.dhikr_ar);
    await selectDhikr(container, other.dhikr_ar);
    expect(JSON.parse(localStorage.getItem(CELEBRATED_KEY)!)).toEqual({ [item.id]: 3 });
    await unmount();
  });
});

describe("TasbeehScreen — Voice Tasbeeh started from Settings", () => {
  beforeEach(() => {
    FakeVoiceRecognition.reset();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeVoiceRecognition;
  });
  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it("autoListen starts listening at once; «الصوت» turns it off", async () => {
    const { container, unmount } = await mountTasbeehScreen({ autoListen: true });
    expect(FakeVoiceRecognition.instances.length).toBe(1);
    expect(voiceButton(container).getAttribute("aria-pressed")).toBe("true");
    await click(voiceButton(container));
    expect(voiceButton(container).getAttribute("aria-pressed")).toBe("false");
    await unmount();
  });

  it("without it, the microphone is never touched until «الصوت» is pressed", async () => {
    const { container, unmount } = await mountTasbeehScreen();
    expect(FakeVoiceRecognition.instances.length).toBe(0);
    await click(voiceButton(container));
    expect(FakeVoiceRecognition.instances.length).toBe(1);
    await unmount();
  });
});
