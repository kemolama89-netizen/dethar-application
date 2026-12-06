// @vitest-environment jsdom
//
// Voice Tasbeeh counter regression (2026-12-04): the REAL TasbeehScreen, under
// React StrictMode as in main.tsx, driven by a fake SpeechRecognition through
// the REAL useVoiceTasbeeh hook and matcher.
//
// Root cause: applyVoiceRepetitions ran applyVoiceTasbeehCountIncrement (which
// saves and notifies this screen's own counters subscription) inside a
// setCounts updater. React re-runs updaters (StrictMode on purpose; concurrent
// rendering may too), and the re-run added the repetition again on top of the
// already-notified value: 5 spoken repetitions showed 9 in a dev build while
// Statistics recorded 5.
//
// Honest scope: jsdom does NOT reproduce that double count (these tests pass
// on the old code too); it reproduced only in real Chromium on the dev server
// (Playwright: 5 spoken → counter 9 before the fix, 5 after; the production
// build counted 5 either way). These tests guard the new path instead: the
// count stays exact under StrictMode, builds on a tap or a reset, and two
// batches before a re-render neither drop nor double a repetition.
import { StrictMode, act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TasbeehScreen } from "./TasbeehScreen";
import { LanguageProvider } from "../theme/LanguageContext";
import { ThemeProvider } from "../theme/ThemeContext";
import { PaletteProvider } from "../theme/PaletteContext";
import { LookProvider } from "../theme/LookContext";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { dhikrItems, tasbeehLabels } from "../data/tasbeeh";
import { loadTasbeehCounters, saveTasbeehCounters } from "../lib/tasbeehCounters";
import { clearAllStats } from "../lib/stats";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FakeRecognition {
  lang = "";
  continuous = false;
  interimResults = false;
  onstart: ((ev: Event) => void) | null = null;
  onend: ((ev: Event) => void) | null = null;
  onresult: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  static latest: FakeRecognition | null = null;
  start() {
    FakeRecognition.latest = this;
  }
  stop() {
    this.onend?.(new Event("end"));
  }
  abort() {
    this.onend?.(new Event("end"));
  }
}

const item = dhikrItems[0];
const t = tasbeehLabels.ar;

/** One recognized phrase, delivered as its own recognition pass (start → final result → end). */
function say(text: string) {
  const r = FakeRecognition.latest!;
  r.onstart?.(new Event("start"));
  r.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
  r.onend?.(new Event("end")); // the hook starts the next pass at once
}

function displayedCount(container: HTMLElement): string | null {
  return container.querySelector("[data-count]")?.textContent ?? null;
}

// Statistics' own event log: one entry per recorded repetition.
const statsTotal = () => (JSON.parse(localStorage.getItem("dithar:stats:events:v1") ?? "[]") as { dhikrId: string }[]).filter((e) => e.dhikrId === String(item.id)).length;

async function mountStrict() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () =>
    root.render(
      <StrictMode>
        <LanguageProvider>
          <ThemeProvider>
            <PaletteProvider>
              <LookProvider>
                <TasbeehScreen onClose={() => {}} onOpenSettings={() => {}} />
              </LookProvider>
            </PaletteProvider>
          </ThemeProvider>
        </LanguageProvider>
      </StrictMode>,
    ),
  );
  const button = (text: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text)) as HTMLButtonElement;
  await act(async () => (container.querySelector(`button[aria-label="${tasbeehSurfaceLabels.ar.voiceOffAria}"]`) as HTMLButtonElement).click());
  return {
    container,
    button,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  clearAllStats();
  FakeRecognition.latest = null;
  (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRecognition;
});
afterEach(() => {
  delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
});

describe("Voice Tasbeeh counter under StrictMode: each recognized repetition adds exactly one", () => {
  it("5 repetitions → counter 5, shown 5, and it matches Statistics", async () => {
    const s = await mountStrict();
    for (let i = 0; i < 5; i++) await act(async () => say(item.dhikr_ar));
    expect(loadTasbeehCounters()[item.id]).toBe(5);
    expect(displayedCount(s.container)).toBe("5");
    expect(statsTotal()).toBe(5);
    await s.unmount();
  });

  it("as in the browser — results arrive outside React and the scheduler renders them — 5 stay 5", async () => {
    const s = await mountStrict();
    const env = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = false; // let React's own scheduler render, as in Chromium
    try {
      for (let i = 0; i < 5; i++) {
        say(item.dhikr_ar);
        await new Promise((r) => setTimeout(r, 30));
      }
    } finally {
      env.IS_REACT_ACT_ENVIRONMENT = true;
    }
    await act(async () => {});
    expect(statsTotal()).toBe(5);
    expect(loadTasbeehCounters()[item.id]).toBe(5);
    expect(displayedCount(s.container)).toBe("5");
    await s.unmount();
  });

  it("two recognized batches before React re-renders still add up (no lost or doubled count)", async () => {
    const s = await mountStrict();
    await act(async () => {
      say(item.dhikr_ar);
      say(item.dhikr_ar);
    });
    expect(loadTasbeehCounters()[item.id]).toBe(2);
    expect(displayedCount(s.container)).toBe("2");
    await s.unmount();
  });

  it("a voice repetition right after a manual tap builds on the tap", async () => {
    const s = await mountStrict();
    const tap = s.container.querySelector(`button[aria-label="${t.incrementAria}"]`) as HTMLButtonElement;
    expect(tap).toBeTruthy();
    await act(async () => tap.click());
    expect(loadTasbeehCounters()[item.id]).toBe(1);
    await act(async () => say(item.dhikr_ar));
    expect(loadTasbeehCounters()[item.id]).toBe(2);
    expect(displayedCount(s.container)).toBe("2");
    await s.unmount();
  });

  it("after a Reset (Settings → السبحة writes the shared store), voice counting starts again from zero", async () => {
    const s = await mountStrict();
    await act(async () => say(item.dhikr_ar));
    await act(async () => say(item.dhikr_ar));
    await act(async () => saveTasbeehCounters({ ...loadTasbeehCounters(), [item.id]: 0 }));
    expect(loadTasbeehCounters()[item.id]).toBe(0);
    await act(async () => say(item.dhikr_ar));
    expect(loadTasbeehCounters()[item.id]).toBe(1);
    expect(displayedCount(s.container)).toBe("1");
    await s.unmount();
  });
});
