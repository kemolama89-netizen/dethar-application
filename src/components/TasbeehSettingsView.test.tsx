// @vitest-environment jsdom
//
// Settings → السبحة (2026-12-04). Takes over the old in-app screen's Reset, Reset All
// and target coverage (TasbeehScreen.test.tsx before the counter was replaced), and
// covers what is new: the background, «فوق التطبيقات», the Voice Tasbeeh preference and
// the ledger (one row open at a time, virtue and source exactly as in tasbeeh.ts).
import { describe, expect, it, beforeEach, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { TasbeehSettingsView } from "./TasbeehSettingsView";
import { LanguageProvider } from "../theme/LanguageContext";
import { ThemeProvider } from "../theme/ThemeContext";
import { PaletteProvider } from "../theme/PaletteContext";
import { LookProvider } from "../theme/LookContext";
import { dhikrItems, sourceAr, tasbeehLabels } from "../data/tasbeeh";
import { tasbeehSurfaceLabels } from "../data/tasbeehSurfaceLabels";
import { loadTasbeehCounters, saveTasbeehCounters } from "../lib/tasbeehCounters";
import { loadTasbeehTargets } from "../lib/tasbeehSelection";
import { getTasbeehStats, clearAllStats, recordTasbeehRepetitions } from "../lib/stats";
import { dismissTopBackOverlay, backOverlayCount } from "../lib/backOverlays";
import { loadFloatingPreferred, loadVoicePreferred } from "../lib/tasbeehLaunch";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";

const available = vi.hoisted(() => ({ value: true }));
vi.mock("../lib/floatingTasbeehBridge", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/floatingTasbeehBridge")>();
  return {
    ...actual,
    isFloatingTasbeehAvailable: vi.fn(() => available.value),
    FloatingTasbeeh: {
      ...actual.FloatingTasbeeh,
      syncLiveCount: vi.fn().mockResolvedValue(undefined),
      resetAllLiveCounts: vi.fn().mockResolvedValue(undefined),
      setEnabled: vi.fn().mockResolvedValue(undefined),
      getSelectedDhikr: vi.fn().mockResolvedValue({ dhikrId: 1 }),
      setDhikrList: vi.fn().mockResolvedValue(undefined),
      isOverlayPermissionGranted: vi.fn().mockResolvedValue({ granted: true }),
      requestOverlayPermission: vi.fn().mockResolvedValue({ granted: true }),
      getBackground: vi.fn().mockResolvedValue({ id: "default" }),
      setBackground: vi.fn(async ({ id }: { id: string }) => ({ id })),
      pickBackgroundPhoto: vi.fn().mockResolvedValue({ id: "photo", photoPath: "/data/files/floating_tasbeeh_background.jpg", photoVersion: 1 }),
    },
  };
});
import { FloatingTasbeeh } from "../lib/floatingTasbeehBridge";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const t = tasbeehLabels.ar;
const s = tasbeehSurfaceLabels.ar;
const ALL_TIME = { kind: "all" } as const;

async function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageProvider>
        <ThemeProvider>
          <PaletteProvider>
            <LookProvider>
              <TasbeehSettingsView onBack={() => {}} />
            </LookProvider>
          </PaletteProvider>
        </ThemeProvider>
      </LanguageProvider>,
    );
  });
  return {
    container,
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

async function click(el: Element | null | undefined) {
  if (!el) throw new Error("element not found");
  await act(async () => (el as HTMLElement).click());
}
const row = (c: HTMLElement, id: number) => c.querySelector(`[data-ledger-row="${id}"]`) as HTMLElement;
const openRow = (c: HTMLElement, id: number) => click(row(c, id).querySelector("button[aria-expanded]"));
const buttonIn = (el: Element, text: string) => Array.from(el.querySelectorAll("button")).find((b) => b.textContent?.trim() === text);
async function typeTarget(c: HTMLElement, id: number, value: string) {
  const input = row(c, id).querySelector("input") as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  localStorage.clear();
  clearAllStats();
  available.value = true;
  for (const fn of Object.values(FloatingTasbeeh)) if (vi.isMockFunction(fn)) fn.mockClear();
  vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.getBackground).mockResolvedValue({ id: "default" });
});

describe("Settings → السبحة — the ledger", () => {
  it("lists every dhikr with its count, and «33 من 100» where a target is set", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 33, [dhikrItems[1].id]: 12 });
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [dhikrItems[0].id]: "100" }));
    const { container, unmount } = await mount();
    expect(container.querySelectorAll("[data-ledger-row]").length).toBe(dhikrItems.length);
    expect(row(container, dhikrItems[0].id).textContent).toContain(`33 ${s.of} 100`);
    expect(row(container, dhikrItems[1].id).textContent).toContain("12");
    await unmount();
  });

  it("opens one row at a time, with its virtue and source exactly as in tasbeeh.ts", async () => {
    const withVirtue = dhikrItems.filter((d) => d.virtue_ar !== "" && d.virtue_en !== "");
    expect(withVirtue.length).toBeGreaterThan(1);
    const [a, b] = withVirtue;
    const { container, unmount } = await mount();
    await openRow(container, a.id);
    const detail = row(container, a.id).querySelector("[data-ledger-detail]")!;
    expect(detail.textContent).toContain(a.virtue_ar);
    expect(detail.textContent).toContain(`${t.sourceLabel}: ${sourceAr[a.id]}`);
    await openRow(container, b.id);
    expect(container.querySelectorAll("[data-ledger-detail]").length).toBe(1);
    expect(row(container, b.id).querySelector("[data-ledger-detail]")).not.toBeNull();
    await unmount();
  });

  it("shows no virtue block for a dhikr that has none (no empty label)", async () => {
    const without = dhikrItems.find((d) => d.virtue_ar === "" || d.virtue_en === "");
    if (!without) return; // every dhikr has one today: nothing to check
    const { container, unmount } = await mount();
    await openRow(container, without.id);
    expect(row(container, without.id).textContent).not.toContain(t.virtueLabel);
    await unmount();
  });

  it("English shows the English virtue and source, and the transliteration and meaning", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    const item = dhikrItems.find((d) => d.virtue_en !== "" && d.virtue_ar !== "")!;
    const { container, unmount } = await mount();
    await openRow(container, item.id);
    const text = row(container, item.id).textContent!;
    expect(text).toContain(item.virtue_en);
    expect(text).toContain(item.source);
    expect(text).toContain(item.transliteration_en);
    await unmount();
  });
});

describe("Settings → السبحة — targets", () => {
  it("keeps each dhikr's own target, digits only, and tells the floating counter", async () => {
    const { container, unmount } = await mount();
    await openRow(container, dhikrItems[0].id);
    await typeTarget(container, dhikrItems[0].id, "33");
    await typeTarget(container, dhikrItems[0].id, "33x");
    await openRow(container, dhikrItems[2].id);
    await typeTarget(container, dhikrItems[2].id, "100");
    expect(loadTasbeehTargets(() => true)).toEqual({ [dhikrItems[0].id]: "33", [dhikrItems[2].id]: "100" });
    expect(FloatingTasbeeh.setDhikrList).toHaveBeenCalled();
    await unmount();
  });

  it("clearing a target persists as cleared, and a changed target can celebrate again", async () => {
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [dhikrItems[0].id]: "2" }));
    localStorage.setItem("dithar:tasbeeh:celebrated:v1", JSON.stringify({ [dhikrItems[0].id]: 2 }));
    const { container, unmount } = await mount();
    await openRow(container, dhikrItems[0].id);
    await typeTarget(container, dhikrItems[0].id, "");
    expect(loadTasbeehTargets(() => true)[dhikrItems[0].id] ?? "").toBe("");
    expect(JSON.parse(localStorage.getItem("dithar:tasbeeh:celebrated:v1")!)).toEqual({});
    await unmount();
  });
});

describe("Settings → السبحة — Reset (one dhikr)", () => {
  it("asks first; cancelling resets nothing", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 7 });
    const { container, unmount } = await mount();
    await openRow(container, dhikrItems[0].id);
    await click(row(container, dhikrItems[0].id).querySelector(`button[aria-label="${t.resetAria}"]`));
    const dialog = container.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain(dhikrItems[0].dhikr_ar);
    await click(buttonIn(dialog, s.cancel));
    expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(7);
    expect(FloatingTasbeeh.syncLiveCount).not.toHaveBeenCalled();
    await unmount();
  });

  it("confirming zeroes only that dhikr and its floating count — never Statistics, never the floating on/off", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 7, [dhikrItems[1].id]: 3 });
    recordTasbeehRepetitions(dhikrItems[0].id, 2);
    const before = getTasbeehStats(ALL_TIME).total;
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [dhikrItems[0].id]: "50" }));
    const { container, unmount } = await mount();
    await openRow(container, dhikrItems[0].id);
    await click(row(container, dhikrItems[0].id).querySelector(`button[aria-label="${t.resetAria}"]`));
    await click(container.querySelector('[data-confirm-reset="one"]'));
    expect(loadTasbeehCounters()).toEqual({ [dhikrItems[0].id]: 0, [dhikrItems[1].id]: 3 });
    expect(FloatingTasbeeh.syncLiveCount).toHaveBeenCalledWith({ dhikrId: dhikrItems[0].id, count: 0 });
    expect(getTasbeehStats(ALL_TIME).total).toBe(before);
    expect(FloatingTasbeeh.setEnabled).not.toHaveBeenCalled();
    expect(loadTasbeehTargets(() => true)[dhikrItems[0].id]).toBe("50"); // the target is a preference, kept
    await unmount();
  });
});

describe("Settings → السبحة — Reset All", () => {
  it("asks first; cancelling resets nothing", async () => {
    const seeded = { [dhikrItems[0].id]: 7, [dhikrItems[1].id]: 3 };
    saveTasbeehCounters(seeded);
    const { container, unmount } = await mount();
    await click(container.querySelector(`button[aria-label="${t.resetAllAria}"]`));
    await click(buttonIn(container.querySelector('[role="alertdialog"]')!, t.resetAllConfirmCancel));
    expect(loadTasbeehCounters()).toEqual(seeded);
    expect(FloatingTasbeeh.resetAllLiveCounts).not.toHaveBeenCalled();
    await unmount();
  });

  it("confirming zeroes EVERY dhikr and the floating counter at once — Statistics, targets and Voice untouched", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 20, [dhikrItems[1].id]: 5, [dhikrItems[2].id]: 45 });
    recordTasbeehRepetitions(dhikrItems[0].id, 3);
    const before = getTasbeehStats(ALL_TIME).total;
    localStorage.setItem("dithar:tasbeeh:targets:v1", JSON.stringify({ [dhikrItems[1].id]: "33" }));
    localStorage.setItem("dithar:tasbeeh:voicePreferred:v1", "1");
    const { container, unmount } = await mount();
    await click(container.querySelector(`button[aria-label="${t.resetAllAria}"]`));
    await click(container.querySelector('[data-confirm-reset="all"]'));
    const persisted = loadTasbeehCounters();
    for (const item of dhikrItems) expect(persisted[item.id] ?? 0).toBe(0);
    expect(FloatingTasbeeh.resetAllLiveCounts).toHaveBeenCalledTimes(1);
    expect(getTasbeehStats(ALL_TIME).total).toBe(before);
    expect(loadTasbeehTargets(() => true)).toEqual({ [dhikrItems[1].id]: "33" });
    expect(loadVoicePreferred()).toBe(true);
    expect(FloatingTasbeeh.setEnabled).not.toHaveBeenCalled();
    await unmount();
  });

  it("system Back cancels the confirmation without resetting, and nothing is left registered after unmount", async () => {
    saveTasbeehCounters({ [dhikrItems[0].id]: 12 });
    const { container, unmount } = await mount();
    expect(backOverlayCount()).toBe(0);
    await click(container.querySelector(`button[aria-label="${t.resetAllAria}"]`));
    expect(backOverlayCount()).toBe(1);
    await act(async () => {
      expect(dismissTopBackOverlay()).toBe(true);
    });
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(loadTasbeehCounters()[dhikrItems[0].id]).toBe(12);
    await click(container.querySelector(`button[aria-label="${t.resetAllAria}"]`));
    await unmount();
    expect(backOverlayCount()).toBe(0);
  });
});

describe("Settings → السبحة — background", () => {
  it("default first; a built-in applies at once (native keeps it) and restore-default brings back the default", async () => {
    const { container, unmount } = await mount();
    expect(container.querySelector('[data-background-swatch="default"]')!.getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector("[data-background-restore]")).toBeNull();
    await click(container.querySelector('[data-background-swatch="fajr"]'));
    expect(FloatingTasbeeh.setBackground).toHaveBeenCalledWith({ id: "fajr" });
    expect(container.querySelector('[data-background-swatch="fajr"]')!.getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector("[data-mini-veil]")!.getAttribute("data-mini-veil")).toBe("fajr");
    await click(container.querySelector("[data-background-restore]"));
    expect(FloatingTasbeeh.setBackground).toHaveBeenLastCalledWith({ id: "default" });
    expect(container.querySelector('[data-background-swatch="default"]')!.getAttribute("aria-checked")).toBe("true");
    await unmount();
  });

  it("a gallery photo comes through the photo picker and shows in the preview; a cancelled pick changes nothing", async () => {
    const { container, unmount } = await mount();
    vi.mocked(FloatingTasbeeh.pickBackgroundPhoto).mockResolvedValueOnce({ id: "default", cancelled: true });
    await click(container.querySelector('[data-background-swatch="photo"]'));
    expect(container.querySelector("[data-mini-veil]")!.getAttribute("data-mini-veil")).toBe("default");
    await click(container.querySelector('[data-background-swatch="photo"]'));
    expect(container.querySelector("[data-mini-veil]")!.getAttribute("data-mini-veil")).toBe("photo");
    expect(container.querySelector('[data-background-swatch="photo"]')!.getAttribute("aria-checked")).toBe("true");
    await click(container.querySelector("[data-background-restore]"));
    await unmount();
  });

  it("a picture that can't be read says so, and keeps the current background", async () => {
    vi.mocked(FloatingTasbeeh.pickBackgroundPhoto).mockRejectedValueOnce(new Error("could not read"));
    const { container, unmount } = await mount();
    await click(container.querySelector('[data-background-swatch="photo"]'));
    expect(container.textContent).toContain(s.backgroundPhotoError);
    expect(container.querySelector("[data-mini-veil]")!.getAttribute("data-mini-veil")).toBe("default");
    await unmount();
  });

  it("off Android: built-ins only, kept in the app (no photo option)", async () => {
    available.value = false;
    const { container, unmount } = await mount();
    expect(container.querySelector('[data-background-swatch="photo"]')).toBeNull();
    await click(container.querySelector('[data-background-swatch="layl"]'));
    expect(FloatingTasbeeh.setBackground).not.toHaveBeenCalled();
    expect(localStorage.getItem("dithar:tasbeeh:background:v1")).toBe("layl");
    await click(container.querySelector('[data-background-swatch="default"]'));
    expect(localStorage.getItem("dithar:tasbeeh:background:v1")).toBeNull();
    await unmount();
  });
});

describe("Settings → السبحة — over other apps, and Voice Tasbeeh", () => {
  const sw = (c: HTMLElement, id: string) => c.querySelector(`[data-switch="${id}"]`) as HTMLButtonElement;

  it("«فوق التطبيقات» is on by default; turning it off closes a showing floating counter", async () => {
    const { container, unmount } = await mount();
    expect(sw(container, "floating").getAttribute("aria-checked")).toBe("true");
    await click(sw(container, "floating"));
    expect(sw(container, "floating").getAttribute("aria-checked")).toBe("false");
    expect(loadFloatingPreferred()).toBe(false);
    expect(FloatingTasbeeh.setEnabled).toHaveBeenCalledWith({ enabled: false });
    await unmount();
  });

  it("turning it on asks for the overlay permission when missing, and stays off if refused", async () => {
    localStorage.setItem("dithar:tasbeeh:floatingPreferred:v1", "0");
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockResolvedValueOnce({ granted: false });
    const { container, unmount } = await mount();
    await click(sw(container, "floating"));
    expect(FloatingTasbeeh.requestOverlayPermission).toHaveBeenCalledTimes(1);
    expect(sw(container, "floating").getAttribute("aria-checked")).toBe("false");
    expect(loadFloatingPreferred()).toBe(false);
    await click(sw(container, "floating")); // granted this time
    expect(sw(container, "floating").getAttribute("aria-checked")).toBe("true");
    expect(loadFloatingPreferred()).toBe(true);
    await unmount();
  });

  it("off Android there is no floating switch, only a line saying the counter works in the app", async () => {
    available.value = false;
    const { container, unmount } = await mount();
    expect(sw(container, "floating")).toBeNull();
    expect(container.textContent).toContain(s.floatingUnavailable);
    await unmount();
  });

  it("«التسبيح الصوتي» is off by default and its choice is kept", async () => {
    const first = await mount();
    expect(sw(first.container, "voice").getAttribute("aria-checked")).toBe("false");
    await click(sw(first.container, "voice"));
    expect(loadVoicePreferred()).toBe(true);
    await first.unmount();
    const again = await mount();
    expect(sw(again.container, "voice").getAttribute("aria-checked")).toBe("true");
    await again.unmount();
  });
});
