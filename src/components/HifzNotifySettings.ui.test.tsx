// @vitest-environment jsdom
// Phase 4B: Settings → تذكير الحفظ والمراجعة — off by default, the switch and the time saved, the next
// reminder's actual text from the plan, the no-plan state, and on Android the device's permission,
// exact-alarm and battery status said plainly, with Android's limits.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const native = vi.hoisted(() => ({
  available: false,
  status: { notifications: true, exact: true, batteryUnrestricted: true, nextAt: null as number | null, preparedThrough: null as string | null },
  requested: 0,
  opened: [] as string[],
  resume: new Set<() => void>(),
}));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: async (event: string, fn: () => void) => {
      if (event === "resume") native.resume.add(fn);
      return { remove: async () => void native.resume.delete(fn) };
    },
  },
}));
vi.mock("../lib/hifzNotifyNative", () => ({
  isHifzNotifyNativeAvailable: () => native.available,
  HifzNotifyNative: {
    getStatus: async () => native.status,
    requestPermissions: async () => {
      native.requested++;
      return { notifications: "granted" };
    },
    openNotificationSettings: async () => void native.opened.push("notifications"),
    openExactAlarmSettings: async () => void native.opened.push("exact"),
  },
}));

import { HifzNotifySettingsView } from "./HifzNotifySettingsView";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { HIFZ_MEMORIZED_KEY, addMemorized, juzSegments } from "../lib/hifzMemorized";
import { HIFZ_METHOD_KEY } from "../lib/hifzMethod";
import { startPlan } from "../lib/hifzPlanEngine";
import { HIFZ_PLAN_KEY, emptyPlan } from "../lib/hifzPlanModel";
import { loadHifzNotifySettings, saveHifzNotifySettings } from "../lib/hifzNotifySettings";
import { hifzNotifyLabels } from "../data/hifzNotifyLabels";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));
const q = (sel: string) => container.querySelector(sel);
async function mount(language: "ar" | "en" = "ar") {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  root = createRoot(container);
  await act(async () => root.render(<LanguageProvider><HifzNotifySettingsView onBack={() => {}} /></LanguageProvider>));
  await settle();
}
function storePlan() {
  const now = Date.now();
  const mem = addMemorized({ ranges: [], startingFromZeroAt: null }, juzSegments(30), { status: "good", addedAs: { kind: "juz", juz: 30 } }, now).state;
  localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify(mem));
  localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(startPlan(emptyPlan(now), { dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, now, mem.ranges)));
  localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: "balanced-review", history: [{ method: "balanced-review", at: now }] }));
}

beforeEach(() => {
  localStorage.clear();
  native.available = false;
  native.status = { notifications: true, exact: true, batteryUnrestricted: true, nextAt: null, preparedThrough: null };
  native.requested = 0;
  native.opened = [];
  native.resume.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("the reminder's settings", () => {
  it("is off by default; turning it on and choosing a time are saved", async () => {
    await mount();
    const sw = q("[data-hifz-notify-switch]") as HTMLButtonElement;
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(q("[data-hifz-notify-status]")).toBeNull();
    await act(async () => sw.click());
    expect(loadHifzNotifySettings().enabled).toBe(true);
    const input = q("[data-hifz-notify-time]") as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "05:30");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(loadHifzNotifySettings()).toEqual({ enabled: true, time: "05:30" });
    expect(q("[data-hifz-notify-web]")).not.toBeNull();
    expect(q("[data-hifz-notify-limits]")!.querySelectorAll("li")).toHaveLength(4);
  });

  it("without a plan, says the reminder starts once «خطتي» is set up", async () => {
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    await mount();
    expect(q("[data-hifz-notify-no-plan]")!.textContent).toBe(hifzNotifyLabels.ar.noPlan);
  });

  it("with a plan, shows the next reminder's actual text (surah and verses) and how far it is prepared", async () => {
    storePlan();
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    await mount("en");
    expect(q("[data-hifz-notify-preview]")!.textContent).toMatch(/^Reviewing earlier memorization: [A-Z][\w'-]+, verses \d+–\d+/);
    expect(q("[data-hifz-notify-prepared]")).not.toBeNull();
  });

  it("on Android: asks for notifications only when turned on, and says plainly what the device blocks", async () => {
    storePlan();
    native.available = true;
    native.status = { notifications: false, exact: false, batteryUnrestricted: false, nextAt: null, preparedThrough: null };
    await mount();
    await act(async () => (q("[data-hifz-notify-switch]") as HTMLButtonElement).click());
    await settle();
    expect(native.requested).toBe(1);
    expect(q("[data-hifz-notify-permission]")!.getAttribute("data-hifz-notify-permission")).toBe("off");
    expect(q("[data-hifz-notify-exact]")!.getAttribute("data-hifz-notify-exact")).toBe("off");
    expect(q("[data-hifz-notify-battery]")).not.toBeNull();
    expect(q("[data-hifz-notify-none]")).not.toBeNull();
    const buttons = [...container.querySelectorAll("[data-hifz-notify-status] button")] as HTMLButtonElement[];
    await act(async () => buttons.forEach((b) => b.click()));
    expect(native.opened.sort()).toEqual(["exact", "notifications"]);
  });

  it("on Android: back from Android's settings, the permission and exact-alarm status update in place", async () => {
    storePlan();
    native.available = true;
    native.status = { notifications: false, exact: false, batteryUnrestricted: true, nextAt: null, preparedThrough: null };
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    await mount();
    expect(q("[data-hifz-notify-permission]")!.getAttribute("data-hifz-notify-permission")).toBe("off");
    expect(q("[data-hifz-notify-exact]")!.getAttribute("data-hifz-notify-exact")).toBe("off");
    // The user allows both in Android's settings, then comes back: no reopening of the page.
    native.status = { ...native.status, notifications: true, exact: true };
    expect(native.resume.size).toBe(1);
    await act(async () => native.resume.forEach((fn) => fn()));
    await settle();
    expect(q("[data-hifz-notify-permission]")!.getAttribute("data-hifz-notify-permission")).toBe("on");
    expect(q("[data-hifz-notify-exact]")!.getAttribute("data-hifz-notify-exact")).toBe("on");
    // Leaving the page stops listening.
    await act(async () => root.unmount());
    await settle();
    expect(native.resume.size).toBe(0);
    root = createRoot(container);
  });

  it("names the page in each language: Arabic unchanged, English «Memorization & Revision Reminder»", async () => {
    expect(hifzNotifyLabels.ar.settingsRow).toBe("تذكير الحفظ والمراجعة");
    await mount("en");
    expect(container.textContent).toContain("Memorization & Revision Reminder");
  });

  it("on Android with everything allowed: the next reminder's date and time come from native", async () => {
    storePlan();
    native.available = true;
    const at = new Date();
    at.setHours(23, 59, 0, 0);
    const d = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
    native.status = { notifications: true, exact: true, batteryUnrestricted: true, nextAt: at.getTime(), preparedThrough: d };
    saveHifzNotifySettings({ enabled: true, time: "23:59" });
    await mount();
    await settle();
    expect(q("[data-hifz-notify-next]")!.getAttribute("data-hifz-notify-next")).toBe(d);
    expect(q("[data-hifz-notify-permission]")!.getAttribute("data-hifz-notify-permission")).toBe("on");
    expect(q("[data-hifz-notify-battery]")).toBeNull();
    expect(container.querySelectorAll("[data-hifz-notify-status] button")).toHaveLength(0);
  });
});
