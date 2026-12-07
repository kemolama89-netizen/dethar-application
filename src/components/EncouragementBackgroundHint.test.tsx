// @vitest-environment jsdom
// HONOR/Huawei: their "App launch" manager holds DITHAR's alarms once it is swiped from Recents, so
// the Encouragement & Dhikr card never reaches the lock screen. The Encouragement settings point
// there — only on those phones, only while the reminders are on, until dismissed (separately from
// the Audio Adhkar hint).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";

const native = vi.hoisted(() => ({
  managed: true,
  plugin: {
    getDiagnostics: vi.fn(),
    openBackgroundLaunchSettings: vi.fn(async () => {}),
    requestPermissions: vi.fn(async () => ({})),
    canScheduleExactAlarms: vi.fn(async () => ({ granted: false })),
    openExactAlarmSettings: vi.fn(async () => {}),
  },
}));
vi.mock("../lib/audioAdhkarNative", () => ({ AudioAdhkarNative: native.plugin, isAudioAdhkarNativeAvailable: () => true }));
vi.mock("../lib/remindersNative", () => ({
  isRemindersNativeAvailable: () => true,
  RemindersNative: new Proxy({}, { get: () => vi.fn(async () => ({})) }),
}));

import { RemindersSettingsView } from "./RemindersSettingsView";
import { LanguageProvider } from "../theme/LanguageContext";
import { DEFAULT_ENCOURAGEMENT_SETTINGS, saveEncouragementSettings } from "../lib/encouragementReminders";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

async function mount() {
  root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageProvider>
        <RemindersSettingsView onBack={() => {}} onOpenWidget={() => {}} />
      </LanguageProvider>,
    );
  });
}

const encouragement = () => container.querySelector("[data-encouragement]")!;
const hint = () => encouragement().querySelector("[data-background-launch-hint]");

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  native.managed = true;
  native.plugin.getDiagnostics.mockImplementation(async () => ({ backgroundLaunchManaged: native.managed }));
  native.plugin.canScheduleExactAlarms.mockImplementation(async () => ({ granted: false }));
  container = document.createElement("div");
  document.body.appendChild(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("the HONOR App launch hint in the Encouragement & Dhikr settings", () => {
  it("shows on HONOR/Huawei while the reminders are on, and opens the App launch page", async () => {
    saveEncouragementSettings({ ...DEFAULT_ENCOURAGEMENT_SETTINGS, enabled: true });
    await mount();
    expect(hint()).not.toBeNull();
    expect(hint()!.textContent).toContain("إدارة يدوية");
    await act(async () => {
      hint()!.querySelector("button")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(native.plugin.openBackgroundLaunchSettings).toHaveBeenCalledTimes(1);
  });

  it("is absent when the reminders are off, and on other phones", async () => {
    await mount();
    expect(hint()).toBeNull();
    act(() => root.unmount());
    native.managed = false;
    saveEncouragementSettings({ ...DEFAULT_ENCOURAGEMENT_SETTINGS, enabled: true });
    await mount();
    expect(hint()).toBeNull();
  });

  it("stays dismissed, independently of the Audio Adhkar hint", async () => {
    saveEncouragementSettings({ ...DEFAULT_ENCOURAGEMENT_SETTINGS, enabled: true });
    localStorage.setItem("dithar.audioAdhkar.backgroundLaunchHintDismissed", "1");
    await mount();
    expect(hint()).not.toBeNull();
    await act(async () => {
      hint()!.querySelector("[data-dismiss-hint]")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(hint()).toBeNull();
    act(() => root.unmount());
    await mount();
    expect(hint()).toBeNull();
  });
});

describe("asking for «Alarms & reminders» when the Encouragement & Dhikr reminders are switched on", () => {
  const master = () => encouragement().querySelector<HTMLButtonElement>('[role="switch"]')!;
  const tap = async () => {
    await act(async () => {
      master().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  };

  it("opens Android's page on an enable tap when exact alarms aren't allowed, after the notification permission", async () => {
    await mount();
    await tap();
    expect(master().getAttribute("aria-checked")).toBe("true");
    expect(native.plugin.requestPermissions).toHaveBeenCalledTimes(1);
    expect(native.plugin.canScheduleExactAlarms).toHaveBeenCalledTimes(1);
    expect(native.plugin.openExactAlarmSettings).toHaveBeenCalledTimes(1);
  });

  it("doesn't open it when already allowed, nor when switching off", async () => {
    native.plugin.canScheduleExactAlarms.mockImplementation(async () => ({ granted: true }));
    await mount();
    await tap();
    expect(native.plugin.openExactAlarmSettings).not.toHaveBeenCalled();
    native.plugin.canScheduleExactAlarms.mockClear();
    await tap();
    expect(master().getAttribute("aria-checked")).toBe("false");
    expect(native.plugin.canScheduleExactAlarms).not.toHaveBeenCalled();
    expect(native.plugin.openExactAlarmSettings).not.toHaveBeenCalled();
  });

  it("switches on even when the check fails (an older app build)", async () => {
    native.plugin.canScheduleExactAlarms.mockImplementation(async () => {
      throw new Error("not implemented");
    });
    await mount();
    await tap();
    expect(master().getAttribute("aria-checked")).toBe("true");
    expect(native.plugin.openExactAlarmSettings).not.toHaveBeenCalled();
  });
});
