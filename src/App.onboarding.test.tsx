// @vitest-environment jsdom
//
// The guided tour through the real App: on a new install's first launch it walks 40 steps in one tour —
// Home, the Adhkar, the Tasbeeh, the Mushaf and Settings (1–15), then Prayer and Adhan inside Settings
// (16–32), then Reminders and the widget (33–40) — lighting real controls; Next, Back, Skip,
// Finish and Android Back; it changes nothing saved; it doesn't come back; Settings replays it; Arabic and English.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import App from "./App";
import { LANGUAGE_STORAGE_KEY } from "./lib/appearancePreferences";
import { appTourLabels, onboardingLabels } from "./data/onboardingLabels";
import { dismissTopBackOverlay } from "./lib/backOverlays";
import { readerTourState } from "./lib/tourBridge";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// The tour waits 1.2 s after Home appears (the launch intro first); these tests launch the app more than once.
vi.setConfig({ testTimeout: 60_000 });

let container: HTMLDivElement;
let root: Root | null = null;
const settle = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)));
async function waitFor(ok: () => boolean, what: string, limit = 6000) {
  for (let waited = 0; !ok(); waited += 30) {
    if (waited > limit) throw new Error(`timed out waiting for ${what}`);
    await settle();
  }
}
const tour = () => container.querySelector("[data-onboarding-tour]");
const stepId = () => tour()?.getAttribute("data-onboarding-tour") ?? null;
const click = (sel: string) => act(async () => void (container.querySelector(sel) as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })));
async function launch(language: "ar" | "en" = "ar") {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  root = createRoot(container);
  await act(async () => root!.render(<App />));
}
async function relaunch() {
  await act(async () => root!.unmount());
  root = createRoot(container);
  await act(async () => root!.render(<App />));
}

// jsdom lays nothing out (every box is 0×0, so the tour would rightly find nothing on screen to point at):
// give elements a size, as a real screen does.
const realRect = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function () {
    return { x: 40, y: 200, top: 200, left: 40, right: 340, bottom: 260, width: 300, height: 60, toJSON: () => ({}) } as DOMRect;
  };
});
afterEach(() => {
  Element.prototype.getBoundingClientRect = realRect;
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem("dithar:startup-intro-shown", "1");
  Element.prototype.scrollIntoView ??= () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
});
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  container.remove();
});
afterAll(() => new Promise((r) => setTimeout(r, 400)));

// The fifteen steps, the screen each is on and the real control each lights (null: a centred note).
const JOURNEY: [string, string, string | null][] = [
  ["welcome", "[data-prayer-panel]", null],
  ["prayer", "[data-prayer-panel]", "[data-prayer-times]"],
  ["switches", "[data-prayer-panel]", "[data-toggles-row]"],
  ["lamps", "[data-prayer-panel]", "[data-home-wirds]"],
  ["picks", "[data-prayer-panel]", "[data-home-daily-picks]"],
  ["language", "[data-prayer-panel]", "[data-tour='language']"],
  ["adhkar", "[data-adhkar-cards]", "[data-adhkar-cards]"],
  ["counter", "[data-tour='tasbeeh-counter']", "[data-tour='tasbeeh-counter']"],
  ["dhikr", "[data-tour='tasbeeh-counter']", "[data-tour='tasbeeh-dhikr']"],
  ["mushaf", "[data-quran-sheet]", "[data-quran-sheet]"],
  ["tools", "[data-quran-sheet]", "[data-quran-tools]"],
  ["pages", "[data-quran-sheet]", "[data-quran-pager]"],
  ["verse", "[data-quran-sheet]", "[data-quran-selection]"],
  ["pageTafsir", "[data-quran-sheet]", "[data-quran-page-tafsir-toggle]"],
  ["more", "[data-settings-row='app-tour']", "[data-settings-row='app-tour']"],
  // 16–32: Prayer and Adhan, straight on inside Settings.
  ["pLocation", "[data-tour='location-current']", "[data-tour='location-current']"],
  ["pLocationModes", "[data-tour='location-current']", "[data-tour='location-modes']"],
  ["pLocationSearch", "[data-tour='location-current']", "[data-tour='location-search']"],
  ["pNotifyMaster", "[data-prayer-notifications]", "[data-tour='prayer-master']"],
  ["pNotifyPrayers", "[data-prayer-notifications]", "[data-tour='prayer-list']"],
  ["pNextPrayer", "[data-prayer-notifications]", "[data-next-prayer-setting]"],
  ["pAdhanModes", "[data-adhan-section='regular']", "[data-tour='adhan-modes-regular']"],
  ["pAdhanVoices", "[data-adhan-section='regular']", "[data-adhan-section='regular'] [data-adhan-voice-controls]"],
  ["pAdhanAuto", "[data-adhan-section='regular']", "[data-adhan-autoplay='regular']"],
  ["pAdhanFajr", "[data-adhan-section='fajr']", "[data-tour='adhan-head-fajr']"],
  ["pAdhanDelay", "[data-adhan-section='regular']", "[data-adhan-day-times]"],
  ["pWeekly", "[data-weekly-schedule]", "[data-holiday-start]"],
  ["pAdhkarMaster", "[data-audio-adhkar-master]", "[data-audio-adhkar-master]"],
  ["pAdhkarReciter", "[data-audio-schedule-section='morning']", "[data-section-reciter='morning']"],
  ["pAdhkarPause", "[data-audio-schedule-section='morning']", "[data-adhan-pause-note]"],
  ["pOccasions", "[data-audio-schedule-section='misc']", "[data-occasions-switch]"],
  ["pHijri", "[data-audio-schedule-section='misc']", "#hijri-adjustment"],
  // 33–40: Reminders and the home-screen widget, straight on.
  ["rMaster", "[data-reminders-settings]", "[data-reminders-master]"],
  ["rTimed", "[data-reminders-settings]", "[data-timed-content]"],
  ["rCategories", "[data-reminders-settings]", "[data-reminder-categories]"],
  ["rSchedule", "[data-reminders-settings]", "[data-tour='reminder-schedule']"],
  ["rFullScreen", "[data-reminders-settings]", "[data-reminder-fullscreen]"],
  ["rPreview", "[data-reminders-settings]", "[data-reminder-preview]"],
  ["rBackground", "[data-reminders-settings]", "[data-reminder-background]"],
  ["rWidget", "[data-reminders-settings]", "[data-widget-info]"],
];
const LAST = JOURNEY[JOURNEY.length - 1][0];
const TOTAL = JOURNEY.length;
const ready = () => container.querySelector("[data-onboarding-ready]") !== null;
// Everything the app keeps, except the tour's own record — the tour must leave it all as it found it.
function saved() {
  const all: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k !== "dithar:onboarding:v1") all[k] = localStorage.getItem(k)!;
  }
  return all;
}
// Opening the Tasbeeh screen (as any visit does) stores its current dhikr and celebrations when none are
// stored yet: the only keys a tour may add. Everything already saved keeps its value.
const TASBEEH_VISIT_KEYS = ["dithar:tasbeeh:selectedDhikr:v1", "dithar:tasbeeh:celebrated:v1"];
function expectUnchanged(before: Record<string, string>) {
  const after = saved();
  for (const [k, v] of Object.entries(before)) expect(after[k], k).toBe(v);
  for (const k of Object.keys(after)) if (!(k in before)) expect(TASBEEH_VISIT_KEYS, `added ${k}`).toContain(k);
}
const hiddenAncestor = (el: Element) => el.closest("[aria-hidden='true'], [inert]") !== null;

describe.each(["ar", "en"] as const)("first launch (%s)", (language) => {
  const t = onboardingLabels[language];
  it("walks all 40 steps in one tour through the real screens — Back returns (also across 15 → 16 and 32 → 33), Finish at 40 ends it on Home for good, nothing saved changes, nothing plays", async () => {
    await launch(language);
    await waitFor(() => tour() !== null && ready(), "the tour");
    const before = saved();
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const visited: string[] = [];
    for (const [id, screen, target] of JOURNEY) {
      await waitFor(() => stepId() === id && ready(), `step ${id}`);
      visited.push(id);
      expect(container.querySelector(screen), `${id}: its screen`).not.toBeNull();
      expect(container.querySelector("[data-onboarding-title]")!.textContent).toBe(t.steps[id as keyof typeof t.steps].title);
      expect(container.querySelector("[data-onboarding-count]")!.textContent).toBe(`${visited.length} / ${TOTAL}`);
      if (target) {
        // A real, visible control is lit — never one inside the reader's hidden bars.
        const el = container.querySelector(target)!;
        expect(el, `${id}: its control`).not.toBeNull();
        expect(hiddenAncestor(el), `${id}: visible`).toBe(false);
        expect(container.querySelector("[data-onboarding-ring]")).not.toBeNull();
      } else {
        expect(container.querySelector("[data-onboarding-ring]")).toBeNull();
        expect(container.querySelector("[data-onboarding-veil]")).not.toBeNull();
      }
      // Back across a screen change, and back out of a selected verse.
      if (id === "adhkar" || id === "pageTafsir" || id === "pLocation" || id === "pNotifyMaster" || id === "pOccasions" || id === "rMaster") {
        await click("[data-onboarding-back]");
        await waitFor(() => stepId() === visited[visited.length - 2] && ready(), `back from ${id}`);
        await click("[data-onboarding-next]");
        await waitFor(() => stepId() === id && ready(), `${id} again`);
      }
      if (id === "rPreview" || id === "rBackground") {
        // Lit only: no preview opened, no photo picker or cropper.
        expect(container.querySelector("[data-spiritual-reminder], [data-crop-frame]")).toBeNull();
      }
      if (id === "verse") {
        // The verse is only marked: no Tafsir, booklet or share sheet opened.
        expect(container.querySelector("[data-basair], [data-tafsir-booklet], [data-share-menu]")).toBeNull();
      }
      // One tour: no second session, no separate counter, no link to another tour.
      expect(container.querySelectorAll("[data-onboarding-tour]").length).toBe(1);
      if (id !== LAST) {
        expect(container.querySelector("[data-onboarding-skip]")!.textContent).toBe(t.skip);
        await click("[data-onboarding-next]");
      }
    }
    expect(visited).toEqual(JOURNEY.map(([id]) => id));
    expect(t.steps.more.body).toContain(appTourLabels[language].row);
    // The last step (40): Back and Finish, no Skip.
    expect(container.querySelector("[data-onboarding-skip]")).toBeNull();
    expect(container.querySelector("[data-onboarding-next]")!.textContent).toBe(t.finish);
    await click("[data-onboarding-next]");
    expect(tour()).toBeNull();
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    await settle(500);
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("finished");
    expectUnchanged(before);
    expect(play).not.toHaveBeenCalled();
    play.mockRestore();
    expect(container.querySelector("[data-intro-film]")).toBeNull();
    await relaunch();
    await settle(1500);
    expect(tour()).toBeNull();
  });
});

describe("leaving the tour", () => {
  it("Skip in the Mushaf (a verse marked) puts everything away and returns Home", async () => {
    await launch("ar");
    await waitFor(() => tour() !== null && ready(), "the tour");
    const before = saved();
    while (stepId() !== "verse") {
      await click("[data-onboarding-next]");
      await waitFor(() => ready(), "the next step");
    }
    expect(container.querySelector("[data-quran-selection]")).not.toBeNull();
    await click("[data-onboarding-skip]");
    expect(tour()).toBeNull();
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    await settle(500);
    expect(container.querySelector("[data-quran-sheet]")).toBeNull();
    expect(readerTourState()).toBeNull();
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("skipped");
    expectUnchanged(before);
  });

  it("Skip in the Prayer and Adhan part (step 19, Prayer notifications) ends the whole tour on Home", async () => {
    await launch("en");
    await waitFor(() => tour() !== null && ready(), "the tour");
    const before = saved();
    while (stepId() !== "pNotifyMaster") {
      await click("[data-onboarding-next]");
      await waitFor(() => ready(), "the next step");
    }
    expect(container.querySelector("[data-onboarding-count]")!.textContent).toBe(`19 / ${TOTAL}`);
    await click("[data-onboarding-skip]");
    expect(tour()).toBeNull();
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    await settle(500);
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("skipped");
    expectUnchanged(before);
  });

  it("Android Back on the Adhan page ends the whole tour on Home", async () => {
    await launch("ar");
    await waitFor(() => tour() !== null && ready(), "the tour");
    while (stepId() !== "pAdhanVoices") {
      await click("[data-onboarding-next]");
      await waitFor(() => ready(), "the next step");
    }
    await act(async () => void dismissTopBackOverlay());
    expect(tour()).toBeNull();
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("skipped");
  });

  it("Android Back ends it on Tasbeeh and returns Home", async () => {
    await launch("en");
    await waitFor(() => tour() !== null && ready(), "the tour");
    while (stepId() !== "counter") {
      await click("[data-onboarding-next]");
      await waitFor(() => ready(), "the next step");
    }
    await act(async () => void dismissTopBackOverlay());
    expect(tour()).toBeNull();
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("skipped");
  });
});

describe("skip and replay", () => {
  it("Skip ends it and it doesn't return; Settings → «جولة داخل التطبيق» → the guided tour brings it back on Home", async () => {
    await launch("ar");
    await waitFor(() => tour() !== null, "the tour");
    await click("[data-onboarding-skip]");
    expect(tour()).toBeNull();
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("skipped");
    await relaunch();
    await settle(1500);
    expect(tour()).toBeNull();
    // Settings → «جولة داخل التطبيق» → the guided tour.
    const settingsTab = container.querySelector("[data-tour-tab='settings']") as HTMLElement;
    await act(async () => void settingsTab.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const tap = async (sel: string, what: string) => {
      await waitFor(() => container.querySelector(sel) !== null, what);
      const el = container.querySelector(sel) as HTMLElement;
      await act(async () => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    };
    await tap("[data-settings-row='app-tour']", "the «جولة داخل التطبيق» row");
    await tap("[data-settings-row='onboarding-tour']", "the guided tour row");
    await waitFor(() => tour() !== null && container.querySelector("[data-prayer-panel]") !== null, "the tour again, on Home");
    expect(stepId()).toBe("welcome");
  });

  it("replayed by someone with saved data, it leaves their reading position, dhikr and settings exactly as they were", async () => {
    localStorage.setItem("dithar:onboarding:v1", "finished");
    localStorage.setItem("dithar:quran:position:v1", JSON.stringify({ surah: 18, ayah: 10, at: 1 }));
    localStorage.setItem("dithar:quran:bookmarks:v1", JSON.stringify([{ surah: 2, ayah: 255, at: 1 }]));
    localStorage.setItem("dithar:quran:page-tafsir:v1", "0");
    localStorage.setItem("dithar:tasbeeh:selectedDhikr:v1", "5");
    await launch("ar");
    await settle(300);
    const before = saved();
    const { requestTourReplay } = await import("./lib/onboarding");
    await act(async () => requestTourReplay());
    await waitFor(() => tour() !== null && ready(), "the tour");
    for (let i = 0; i < TOTAL - 1; i++) {
      await click("[data-onboarding-next]");
      await waitFor(() => ready(), "the next step");
    }
    expect(stepId()).toBe(LAST);
    await click("[data-onboarding-next]");
    await waitFor(() => container.querySelector("[data-prayer-panel]") !== null, "Home");
    await settle(500);
    const after = saved();
    for (const [k, v] of Object.entries(before)) expect(after[k], k).toBe(v);
    expect(localStorage.getItem("dithar:onboarding:v1")).toBe("finished");
  });

  it("someone who already used DITHAR isn't interrupted by it", async () => {
    localStorage.setItem("dithar:stats:events:v1", "[]");
    // The module decided at load; a fresh module graph isn't needed here because state is read from storage on each check.
    localStorage.setItem("dithar:onboarding:v1", "existing-user");
    await launch("ar");
    await settle(1500);
    expect(tour()).toBeNull();
  });
});
