// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 3 on screen: starting from zero, the one-tap suggestion from Phase 1,
// adding a partial surah with validation, overlaps, the map (juz' → surah → passage), editing and
// removing, the resumable draft, and restoring after a restart. RTL by default.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { HifzMemorizedScreen } from "./HifzMemorizedScreen";
import type { HifzMapMemory } from "./HifzMemorizedScreen";
import { HIFZ_ONBOARDING_KEY } from "../lib/hifzOnboarding";
import { addMemorized, loadHifzMemorized } from "../lib/hifzMemorized";
import { juzPages } from "../lib/hifzMapModel";
import { HIFZ_ADD_DRAFT_KEY } from "../lib/hifzAddDraft";
import { dismissTopBackOverlay } from "../lib/backOverlays";

let container: HTMLDivElement;
let root: Root;
let backs = 0;
const mount = () => act(() => root.render(<LanguageProvider><HifzMemorizedScreen onBack={() => (backs += 1)} /></LanguageProvider>));
const remount = () => {
  act(() => root.unmount());
  root = createRoot(container);
  mount();
};
const answers = (a: object) => localStorage.setItem(HIFZ_ONBOARDING_KEY, JSON.stringify({ answers: a, completedAt: 1, updatedAt: 1 }));
beforeEach(() => {
  localStorage.clear();
  backs = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const $ = (sel: string) => container.querySelector<HTMLElement>(sel);
const click = (sel: string) => {
  const el = $(sel);
  if (!el) throw new Error(`no ${sel}`);
  act(() => el.click());
};
const type = (sel: string, value: string) => {
  const el = $(sel) as HTMLInputElement | null;
  if (!el) throw new Error(`no ${sel}`);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const addAyahs = (surah: number, from: string, to: string, status: string) => {
  click("[data-hifz-add-open]");
  click('[data-hifz-unit="ayahs"]');
  click(`[data-hifz-pick-surah="${surah}"]`);
  type('[data-hifz-ayah="from"]', from);
  type('[data-hifz-ayah="to"]', to);
  click('[data-hifz-add-next="details"]');
  click(`[data-hifz-status-option="${status}"]`);
  click('[data-hifz-add-next="review"]');
  click("[data-hifz-add-save]");
};

describe("pages in a juz' (2026-12-05)", () => {
  type Opened = { at: { surah: number; ayah: number }; memory: HifzMapMemory };
  let opened: Opened[] = [];
  const mountWith = (resume: HifzMapMemory | null = null, withMushaf = true) =>
    act(() =>
      root.render(
        <LanguageProvider>
          <HifzMemorizedScreen onBack={() => (backs += 1)} onOpenQuran={withMushaf ? (at, memory) => opened.push({ at, memory }) : undefined} resume={resume} />
        </LanguageProvider>,
      ),
    );
  /** Page 2 holds al-Baqarah 1–5: register 1–2 (good) and 4–5 (needs review), leaving 3 out. */
  const seedPage2 = () => {
    let s = addMemorized(loadHifzMemorized(), [{ surah: 2, from: 1, to: 2 }], { status: "good", addedAs: { kind: "ayahs" } }).state;
    s = addMemorized(s, [{ surah: 2, from: 4, to: 5 }], { status: "needs-review", addedAs: { kind: "ayahs" } }).state;
    return s;
  };
  const leafRuns = (p: number) => Array.from(container.querySelectorAll(`[data-hifz-page="${p}"] [data-hifz-leaf-run]`)).map((r) => r.getAttribute("data-hifz-leaf-run"));
  beforeEach(() => {
    opened = [];
  });

  it("a leaf per page; a page with two separate passages shows the gap, and says its state in words", () => {
    seedPage2();
    mountWith();
    click('[data-hifz-map-juz="1"]');
    expect(container.querySelectorAll("[data-hifz-page]").length).toBe(juzPages(1).length);
    expect($('[data-hifz-page="1"]')?.getAttribute("data-state")).toBe("none");
    expect($('[data-hifz-page="1"]')?.getAttribute("aria-label")).toBe("الصفحة ١: غير محفوظ");
    expect($('[data-hifz-page="2"]')?.getAttribute("data-state")).toBe("partial");
    expect(leafRuns(2)).toEqual(["good", "none", "needs-review"]);
    expect($('[data-hifz-page="2"]')?.getAttribute("aria-label")).toBe("الصفحة ٢: حالات مختلفة · جزئية");
    expect($('[data-hifz-page="2"] [data-hifz-page-state]')?.textContent).toBe("حالات مختلفةجزئية");
    // Pages beyond the registered verses stay blank.
    expect(leafRuns(3)).toEqual(["none"]);
  });

  it("the page panel lists each passage and each gap; the gap is never counted", () => {
    seedPage2();
    mountWith();
    click('[data-hifz-map-juz="1"]');
    click('[data-hifz-page="2"]');
    expect($("[data-hifz-page-view]")?.getAttribute("data-hifz-page-view")).toBe("2");
    expect($("[data-hifz-page-coverage]")?.getAttribute("data-hifz-page-coverage")).toBe("partial");
    expect($("[data-hifz-page-coverage]")?.textContent).toContain("٤ من ٥ آية");
    expect(Array.from(container.querySelectorAll("[data-hifz-range]")).map((r) => r.getAttribute("data-status"))).toEqual(["good", "needs-review"]);
    expect($('[data-hifz-gap="2:3-3"]')).not.toBeNull();
    // Registering the gap starts an addition of exactly that verse.
    click('[data-hifz-gap="2:3-3"] [data-hifz-gap-add]');
    expect(JSON.parse(localStorage.getItem(HIFZ_ADD_DRAFT_KEY)!)).toMatchObject({ unit: "ayahs", surah: 2, from: "3", to: "3" });
  });

  it("editing a passage updates its leaf at once", () => {
    const s = seedPage2();
    mountWith();
    click('[data-hifz-map-juz="1"]');
    click('[data-hifz-page="2"]');
    click(`[data-hifz-range="${s.ranges[0].id}"]`);
    type('[data-hifz-edit-ayah="to"]', "3");
    click("[data-hifz-edit-save]");
    expect($('[data-hifz-gap="2:3-3"]')).toBeNull();
    act(() => void dismissTopBackOverlay());
    expect(leafRuns(2)).toEqual(["good", "needs-review"]);
    expect($('[data-hifz-page="2"]')?.getAttribute("data-state")).toBe("whole");
  });

  it("opens the Mushaf at the page or at a passage, handing back where the user was; returning lands there again", () => {
    seedPage2();
    mountWith();
    click('[data-hifz-map-juz="1"]');
    click('[data-hifz-page="2"]');
    click("[data-hifz-open-page]");
    expect(opened.at(-1)!.at).toEqual({ surah: 2, ayah: 1 });
    click('[data-hifz-open-passage="2:4"]');
    expect(opened.at(-1)!.at).toEqual({ surah: 2, ayah: 4 });
    const memory = opened.at(-1)!.memory;
    expect(memory.stack).toEqual([{ kind: "juz", n: 1 }, { kind: "page", n: 2 }]);
    expect(memory.tab).toBe("juz");
    // Opening it changed nothing in the record.
    expect(loadHifzMemorized().ranges.map((r) => r.status)).toEqual(["good", "needs-review"]);
    // Back from the Mushaf: the same page panel, and Back walks on to the juz' as before.
    act(() => root.unmount());
    root = createRoot(container);
    mountWith(memory);
    expect($("[data-hifz-page-view]")?.getAttribute("data-hifz-page-view")).toBe("2");
    act(() => void dismissTopBackOverlay());
    expect($("[data-hifz-juz]")?.getAttribute("data-hifz-juz")).toBe("1");
  });

  it("without a way to open the Mushaf, no Mushaf buttons are shown", () => {
    seedPage2();
    mountWith(null, false);
    click('[data-hifz-map-juz="1"]');
    click('[data-hifz-page="2"]');
    expect($("[data-hifz-open-page]")).toBeNull();
    expect($("[data-hifz-open-passage]")).toBeNull();
  });
});

describe("HifzMemorizedScreen", () => {
  it("starting from zero: confirms with one tap, registers nothing, and remembers it", () => {
    answers({ situation: "new", reading: "fluent", startFrom: "amma", listener: "alone" });
    mount();
    expect($("[data-hifz-suggest]")).toBeNull();
    click("[data-hifz-zero-yes]");
    expect($("[data-hifz-zero-done]")).not.toBeNull();
    expect(loadHifzMemorized().ranges).toEqual([]);
    remount();
    expect($("[data-hifz-zero]")).toBeNull();
    expect($("[data-hifz-zero-done]")).not.toBeNull();
  });

  it("offers what Phase 1 said (juz' 30, al-Kahf) as one addition, with a status chosen by the user", () => {
    answers({ situation: "scattered", holdings: { juz: [30], surahs: [18] }, strength: "mixed", wish: "both" });
    mount();
    expect($("[data-hifz-suggest]")?.textContent).toContain("الجزء ٣٠");
    expect($("[data-hifz-suggest]")?.textContent).toContain("الكهف");
    click("[data-hifz-suggest-add]");
    // no status is preselected: the user describes it
    expect(($('[data-hifz-add-next="review"]') as HTMLButtonElement).disabled).toBe(true);
    click('[data-hifz-status-option="good"]');
    click('[data-hifz-add-next="review"]');
    expect($("[data-hifz-review-lines]")?.textContent).toContain("النبأ");
    click("[data-hifz-add-save]");
    const s = loadHifzMemorized();
    expect(s.ranges).toHaveLength(38);
    expect(s.ranges.every((r) => r.status === "good")).toBe(true);
    expect($('[data-hifz-map-juz="30"]')?.getAttribute("data-state")).toBe("whole");
    expect($('[data-hifz-map-juz="15"]')?.getAttribute("data-state")).toBe("partial");
    expect($("[data-hifz-self-note]")?.textContent).toContain("دِثار لا يختبر حفظك");
  });

  it("a partial surah: validates the range, stays partial on the map, and overlaps are not repeated", () => {
    mount();
    click("[data-hifz-add-open]");
    click('[data-hifz-unit="ayahs"]');
    click('[data-hifz-pick-surah="2"]');
    type('[data-hifz-ayah="from"]', "1");
    type('[data-hifz-ayah="to"]', "300");
    expect($('[data-hifz-ayah-hint][role="alert"]')?.textContent).toContain("٢٨٦");
    expect(($('[data-hifz-add-next="details"]') as HTMLButtonElement).disabled).toBe(true);
    type('[data-hifz-ayah="to"]', "20");
    click('[data-hifz-add-next="details"]');
    click('[data-hifz-status-option="needs-review"]');
    click('[data-hifz-add-next="review"]');
    click("[data-hifz-add-save]");
    expect($("[data-hifz-flash]")?.textContent).toContain("٢٠ آية");

    click('[data-hifz-map-tab="surah"]');
    expect($('[data-hifz-map-surah="2"]')?.getAttribute("data-state")).toBe("partial");
    expect($('[data-hifz-map-surah="2"]')?.textContent).toContain("٢٠ من ٢٨٦ آية");
    expect($('[data-hifz-map-surah="2"]')?.textContent).toContain("يحتاج مراجعة");

    addAyahs(2, "10", "30", "new");
    expect($("[data-hifz-flash]")?.textContent).toContain("١٠ آيات");
    expect($("[data-hifz-flash]")?.textContent).toContain("كانت مسجّلة من قبل");
    expect(loadHifzMemorized().ranges.map((r) => [r.from, r.to, r.status])).toEqual([
      [1, 20, "needs-review"],
      [21, 30, "new"],
    ]);
    // two statuses in one surah are said to be mixed, not reduced to one
    expect($('[data-hifz-map-surah="2"]')?.textContent).toContain("حالات مختلفة");
  });

  it("navigates overview → juz' → surah → passage and back, then edits and removes", () => {
    mount();
    addAyahs(2, "1", "20", "good");
    click('[data-hifz-map-juz="1"]');
    expect($("[data-hifz-juz]")?.getAttribute("data-hifz-juz")).toBe("1");
    expect($('[data-hifz-juz-surah="1"]')?.getAttribute("data-state")).toBe("none");
    expect($('[data-hifz-juz-surah="2"]')?.getAttribute("data-state")).toBe("partial");
    click('[data-hifz-juz-surah="2"]');
    expect($("[data-hifz-surah]")?.getAttribute("data-hifz-surah")).toBe("2");
    expect(Array.from(container.querySelectorAll("[data-hifz-run]")).map((r) => r.getAttribute("data-hifz-run"))).toEqual(["good", "none"]);
    expect($('[data-hifz-gap="21-286"]')).not.toBeNull();
    click("[data-hifz-range]");
    // viewing a passage changes nothing
    expect(loadHifzMemorized().ranges[0].status).toBe("good");
    type('[data-hifz-edit-ayah="to"]', "25");
    click('[data-hifz-status-option="consolidating"]');
    click("[data-hifz-edit-save]");
    expect(loadHifzMemorized().ranges[0]).toMatchObject({ to: 25, status: "consolidating" });
    expect($("[data-hifz-surah]")).not.toBeNull();
    // system Back walks the same way
    act(() => void dismissTopBackOverlay());
    expect($("[data-hifz-juz]")).not.toBeNull();
    act(() => void dismissTopBackOverlay());
    expect($("[data-hifz-memorized-overview]")).not.toBeNull();
    // remove
    click('[data-hifz-map-juz="1"]');
    click('[data-hifz-juz-surah="2"]');
    click("[data-hifz-range]");
    click("[data-hifz-edit-remove]");
    click("[data-hifz-remove-yes]");
    expect(loadHifzMemorized().ranges).toEqual([]);
    click("[data-hifz-memorized-back]");
    click("[data-hifz-memorized-back]");
    click("[data-hifz-memorized-back]");
    expect(backs).toBe(1);
  });

  it("an edit cannot run onto another passage", () => {
    mount();
    addAyahs(2, "1", "20", "good");
    addAyahs(2, "30", "40", "good");
    click('[data-hifz-map-tab="surah"]');
    click('[data-hifz-map-surah="2"]');
    click("[data-hifz-range]");
    type('[data-hifz-edit-ayah="to"]', "35");
    click("[data-hifz-edit-save]");
    expect($("[data-hifz-edit-error]")?.textContent).toContain("تتداخل");
    expect(loadHifzMemorized().ranges[0].to).toBe(20);
  });

  it("an unfinished addition is kept and offered again after leaving", () => {
    mount();
    click("[data-hifz-add-open]");
    click('[data-hifz-unit="juz"]');
    click('[data-hifz-pick-juz="29"]');
    expect(localStorage.getItem(HIFZ_ADD_DRAFT_KEY)).toContain("29");
    remount();
    click("[data-hifz-draft-resume]");
    expect($('[data-hifz-pick-juz="29"]')?.getAttribute("aria-pressed")).toBe("true");
    click('[data-hifz-add-next="details"]');
    click('[data-hifz-status-option="new"]');
    click('[data-hifz-add-next="review"]');
    click("[data-hifz-add-save]");
    expect(localStorage.getItem(HIFZ_ADD_DRAFT_KEY)).toBeNull();
    remount();
    expect($("[data-hifz-draft]")).toBeNull();
    expect($('[data-hifz-map-juz="29"]')?.getAttribute("data-state")).toBe("whole");
  });

  it("is right-to-left in Arabic and readable in English", () => {
    mount();
    expect(document.documentElement.dir).toBe("rtl");
    act(() => root.unmount());
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    root = createRoot(container);
    mount();
    expect($("h1")?.textContent).toBe("My memorization");
    expect($("[data-hifz-self-note]")?.textContent).toContain("doesn't test");
  });
});
