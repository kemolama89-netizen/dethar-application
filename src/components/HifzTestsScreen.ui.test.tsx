// @vitest-environment jsdom
// «اختبر محفوظك» (Phase 5) on screen: the empty state, the covered page (no text before «أظهر النص»),
// the verified text after it, the five responses, optional observations, skip / end without penalty,
// the history (edit and remove an observation), restoring after a restart, and the links from the
// journey and from «خطتي».
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { HifzTestsScreen } from "./HifzTestsScreen";
import { HifzPlanScreen } from "./HifzPlanScreen";
import { HifzScreen } from "./HifzScreen";
import { HifzMemorizedScreen } from "./HifzMemorizedScreen";
import { HIFZ_ONBOARDING_KEY } from "../lib/hifzOnboarding";
import { HIFZ_METHOD_KEY } from "../lib/hifzMethod";
import { HIFZ_MEMORIZED_KEY, addMemorized, loadHifzMemorized } from "../lib/hifzMemorized";
import { dayNumber, emptyPlan, saveHifzPlan, loadHifzPlan, verseOnPage } from "../lib/hifzPlanModel";
import { ensureDay, startPlan } from "../lib/hifzPlanEngine";
import { HIFZ_TESTS_KEY, loadHifzTests } from "../lib/hifzTests";
import type { TestKind } from "../lib/hifzTests";
import { verseForSharing } from "../lib/quranText";
import { pageOf } from "../lib/quranMeta";
import { backOverlayCount, dismissTopBackOverlay } from "../lib/backOverlays";

let container: HTMLDivElement;
let root: Root;
let calls: string[] = [];
const mount = (kind: TestKind | null = null) => act(() => root.render(<LanguageProvider><HifzTestsScreen onBack={() => calls.push("back")} onMemorized={() => calls.push("memorized")} initialKind={kind} /></LanguageProvider>));
const remount = (kind: TestKind | null = null) => {
  act(() => root.unmount());
  root = createRoot(container);
  mount(kind);
};
const $ = (sel: string) => container.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
const click = (sel: string) => {
  const el = $(sel);
  if (!el) throw new Error(`no ${sel}`);
  act(() => el.click());
};
const settle = async () => {
  for (let i = 0; i < 20 && !$('[data-hifz-test-text="shown"]') && $('[data-hifz-test-state="revealed"]'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
};
const register = (surah: number, from: number, to: number) => addMemorized(loadHifzMemorized(), [{ surah, from, to }], { status: "good", addedAs: { kind: "ayahs" } });
const journey = () => {
  localStorage.setItem(HIFZ_ONBOARDING_KEY, JSON.stringify({ answers: { situation: "scattered", holdings: { juz: [30], surahs: [] }, strength: "mixed", wish: "both" }, completedAt: 1, updatedAt: 1 }));
  localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: "balanced-review", history: [{ method: "balanced-review", at: 1 }] }));
};

beforeEach(() => {
  localStorage.clear();
  calls = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("HifzTestsScreen", () => {
  it("1. nothing memorized: explains, offers «محفوظي», starts nothing", () => {
    mount();
    expect($("[data-hifz-tests-empty]")).not.toBeNull();
    expect($("[data-hifz-tests-kinds]")).toBeNull();
    click("[data-hifz-tests-to-memorized]");
    expect(calls).toEqual(["memorized"]);
  });

  it("the covered page shows only the reference; the text appears only after «أظهر النص»", async () => {
    register(112, 1, 4);
    mount();
    expect($('[data-hifz-tests-kind="after-new"]')?.hasAttribute("disabled")).toBe(true); // nothing new
    click('[data-hifz-tests-kind="random"]');
    const verse1 = verseForSharing(112, 1)!;
    expect($('[data-hifz-test-state="covered"]')).not.toBeNull();
    expect(container.textContent).not.toContain(verse1);
    expect($("[data-hifz-test-text]")).toBeNull();
    expect($('[data-hifz-test-ref="112:1-4"]')?.textContent).toContain("الإخلاص");
    expect($("[data-hifz-test-response]")).toBeNull();
    click("[data-hifz-test-reveal]");
    await settle();
    // 13. The verified text, verse by verse, exactly as in the app's Tanzil text.
    expect($$("[data-hifz-test-ayah]").map((e) => e.dataset.hifzTestAyah)).toEqual(["1", "2", "3", "4"]);
    for (let a = 1; a <= 4; a++) expect($(`[data-hifz-test-ayah="${a}"]`)?.textContent).toContain(verseForSharing(112, a)!);
    // 10. The five responses in order; saving only after one is chosen.
    expect($$("[data-hifz-test-response]").map((e) => e.textContent)).toEqual(["استدعيت المقطع دون مساعدة", "ترددت ثم أكملت", "كانت هناك أخطاء بسيطة", "احتجت إلى النظر في المصحف", "لم أتمكن من استدعاء المقطع"]);
    expect($("[data-hifz-test-save]")).toBeNull();
    click('[data-hifz-test-response="looked"]');
    click("[data-hifz-test-save]");
    expect($("[data-hifz-tests-done]")?.dataset.hifzTestsDone).toBe("1");
    expect(loadHifzTests().sessions[0].items[0]).toMatchObject({ status: "completed", response: "looked", revealed: true });
  });

  it("boundary cues: start verse and its opening words, the ending verse's final words, never the ending verse number", async () => {
    // A partial range (67:3–5 of a registered 67:3–5): the cues are its own verses, not the surah's.
    register(67, 3, 5);
    mount();
    click('[data-hifz-tests-kind="random"]');
    for (let i = 0; i < 20 && !$('[data-hifz-test-cues="shown"]'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
    const W = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FC]/;
    const words = (a: number) => verseForSharing(67, a)!.split(/\s+/).filter((w) => W.test(w));
    expect($('[data-hifz-test-state="covered"]')).not.toBeNull();
    // The start: the verse number and its exact opening words from the stored text.
    expect(container.textContent).toContain("ابدأ من الآية ٣");
    expect($("[data-hifz-test-opening]")?.textContent).toBe(`${words(3).slice(0, 3).join(" ")} …`);
    // The stop: the final two words of verse 5, exactly as stored — and no ending verse number anywhere.
    expect($("[data-hifz-test-ending]")?.textContent).toBe(`… ${words(5).slice(-2).join(" ")}`);
    expect(container.textContent).not.toContain("الآية ٥");
    expect(container.textContent).not.toContain("إلى الآية");
    expect($("[data-hifz-test-repeats]")).toBeNull();
    expect($("[data-hifz-test-verse-break]")).toBeNull(); // one verse's words: no ring, no note
    expect($("[data-hifz-test-break-note]")).toBeNull();
    // Nothing of the full passage is shown yet beyond the cues.
    expect(container.textContent).not.toContain(verseForSharing(67, 4)!);
    // After the attempt: the whole selected passage, for comparison, and the cues give way to it.
    click("[data-hifz-test-reveal]");
    await settle();
    expect($$("[data-hifz-test-ayah]").map((e) => e.dataset.hifzTestAyah)).toEqual(["3", "4", "5"]);
    for (let a = 3; a <= 5; a++) expect($(`[data-hifz-test-ayah="${a}"]`)?.textContent).toContain(verseForSharing(67, a)!);
    expect($("[data-hifz-test-cues]")).toBeNull();
  });

  it("boundary cues: a refrain recurring even in three words — the stop extends back across the verse end until unique", async () => {
    register(55, 13, 16);
    mount();
    click('[data-hifz-tests-kind="random"]');
    for (let i = 0; i < 20 && !$('[data-hifz-test-cues="shown"]'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
    const W = /[ء-يٮ-ۓۺ-ۼ]/;
    const words = (a: number) => verseForSharing(55, a)!.split(/\s+/).filter((w) => W.test(w));
    const ending = $("[data-hifz-test-ending]")!;
    expect(ending.dataset.hifzTestEndingVerses).toBe("2");
    expect($$("[data-hifz-test-verse-break]")).toHaveLength(1);
    expect($("[data-hifz-test-verse-break]")?.getAttribute("aria-label")).toBe("نهاية آية");
    expect($("[data-hifz-test-verse-break]")?.textContent).toBe(""); // a ring, never a number
    expect(ending.textContent?.endsWith(words(16).join(" "))).toBe(true); // the whole refrain, last
    expect(ending.textContent).toContain(words(15).at(-1)!); // after verse 15's last word
    expect($("[data-hifz-test-break-note]")).not.toBeNull();
    expect($("[data-hifz-test-repeats]")).toBeNull(); // no count: the phrase itself is unique
    expect(container.textContent).not.toContain("الآية ١٦");
    expect(container.textContent).not.toContain("١٦");
    expect(container.textContent).not.toContain("١٥");
  });

  it("boundary cues: an ending verse of one word is shown with the word before it, never alone", async () => {
    // al-Rahman 64 is one word (checked from the text); 63–64 share a page (checked, not assumed).
    const W = /[ء-يٮ-ۓۺ-ۼ]/;
    const words = (a: number) => verseForSharing(55, a)!.split(/\s+/).filter((w) => W.test(w));
    expect(words(64)).toHaveLength(1);
    expect(pageOf(55, 63)).toBe(pageOf(55, 64));
    register(55, 63, 64);
    mount();
    click('[data-hifz-tests-kind="random"]');
    for (let i = 0; i < 20 && !$('[data-hifz-test-cues="shown"]'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
    const ending = $("[data-hifz-test-ending]")!;
    expect(ending.dataset.hifzTestEndingVerses).toBe("2");
    expect(ending.textContent?.replace(/\s+/g, " ")).toBe(`… ${words(63).at(-1)} ${words(64)[0]}`);
    expect($$("[data-hifz-test-verse-break]")).toHaveLength(1);
    expect($("[data-hifz-test-break-note]")).not.toBeNull();
    expect(container.textContent).not.toContain("الآية ٦٤");
  });

  it("Android Back: a test in progress ends (what was rated is kept), then home, then the screen itself", async () => {
    for (const s of [103, 108, 112, 113, 114]) register(s, 1, s === 108 || s === 103 ? 3 : s === 112 ? 4 : s === 113 ? 5 : 6);
    mount();
    expect(backOverlayCount()).toBe(0); // on the tests' home, Back belongs to the app's navigation
    click('[data-hifz-tests-kind="weekly"]');
    click("[data-hifz-test-reveal]");
    await settle();
    click('[data-hifz-test-response="hesitated"]');
    click("[data-hifz-test-save]");
    act(() => void dismissTopBackOverlay()); // system Back mid-test
    expect($("[data-hifz-tests-done]")?.dataset.hifzTestsDone).toBe("1");
    const s = loadHifzTests().sessions[0];
    expect(s.endedEarly).toBe(true);
    expect(s.items.filter((i) => i.status === "completed").map((i) => i.response)).toEqual(["hesitated"]);
    expect(s.items.filter((i) => i.status === "pending")).toHaveLength(4); // not reached: unanswered, never "missed"
    click("[data-hifz-tests-to-history]");
    act(() => void dismissTopBackOverlay()); // Back from the history
    expect($('[data-hifz-tests="home"]')).not.toBeNull();
    expect(backOverlayCount()).toBe(0);
    expect(calls).toEqual([]);
  });

  it("8–9. skipping and ending carry no penalty; what was rated is kept", async () => {
    for (const s of [103, 108, 112, 113, 114]) register(s, 1, s === 108 || s === 103 ? 3 : s === 112 ? 4 : s === 113 ? 5 : 6);
    mount();
    click('[data-hifz-tests-kind="weekly"]');
    click("[data-hifz-test-skip]");
    click("[data-hifz-test-reveal]");
    await settle();
    click('[data-hifz-test-response="recalled"]');
    click("[data-hifz-test-save]");
    click("[data-hifz-test-end]");
    expect($("[data-hifz-tests-done]")?.dataset.hifzTestsDone).toBe("1");
    const s = loadHifzTests().sessions[0];
    expect(s.items.map((i) => i.status).slice(0, 2)).toEqual(["skipped", "completed"]);
    expect(s.endedEarly).toBe(true);
  });

  it("11. records an observation, then edits and removes it from the history", async () => {
    register(67, 1, 30);
    mount();
    click('[data-hifz-tests-kind="random"]');
    click("[data-hifz-test-reveal]");
    await settle();
    click('[data-hifz-test-response="minor-mistakes"]');
    click("[data-hifz-test-weak-toggle]");
    click('[data-hifz-test-spot="transition"]');
    const verses = $$("[data-hifz-test-verse]").filter((e) => e.dataset.hifzTestVerse !== "all");
    act(() => verses[1].click());
    act(() => verses[2].click());
    click("[data-hifz-test-save]");
    const o = loadHifzTests().observations[0];
    expect(o).toMatchObject({ surah: 67, from: Number(verses[1].dataset.hifzTestVerse), to: Number(verses[2].dataset.hifzTestVerse), spots: ["transition"] });
    click("[data-hifz-tests-to-history]");
    expect($('[data-hifz-test-group="attention"]')?.textContent).toContain("الملك");
    click("[data-hifz-test-observation-edit]");
    click('[data-hifz-test-spot="similar"]');
    click("[data-hifz-test-observation-save]");
    expect(loadHifzTests().observations[0].spots).toEqual(["transition", "similar"]);
    click("[data-hifz-test-observation-remove]");
    click("[data-hifz-test-observation-remove-confirm]");
    expect(loadHifzTests().observations[0].removedAt).toBeDefined();
    expect($("[data-hifz-test-observation]")).toBeNull();
  });

  it("15. history and preferences survive a restart", async () => {
    register(112, 1, 4);
    mount();
    click("[data-hifz-tests-pref-monthly]");
    click('[data-hifz-tests-kind="random"]');
    click("[data-hifz-test-reveal]");
    await settle();
    click('[data-hifz-test-response="recalled"]');
    click("[data-hifz-test-save]");
    remount();
    expect($("[data-hifz-tests-pref-monthly]")?.getAttribute("aria-checked")).toBe("false");
    click("[data-hifz-tests-history]");
    expect($("[data-hifz-test-counts]")?.dataset.hifzTestCounts).toBe("1/1");
    expect($('[data-hifz-test-session="random"]')?.textContent).toContain("استدعيت المقطع دون مساعدة");
    expect(localStorage.getItem(HIFZ_TESTS_KEY)).not.toBeNull();
  });

  it("suggestions can be turned off, and are only shown on this screen", () => {
    register(112, 1, 4);
    mount();
    expect($("[data-hifz-tests-suggestion]")).not.toBeNull();
    click("[data-hifz-tests-pref-suggestions]");
    expect($("[data-hifz-tests-suggestion]")).toBeNull();
    expect($("[data-hifz-tests-pref-weekly]")).toBeNull();
  });
});

describe("Phase 5 links", () => {
  it("the journey shows «اختبر محفوظك» only once something is registered", () => {
    journey();
    act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => {}} onMemorized={() => {}} onPlan={() => {}} onTests={() => calls.push("tests")} /></LanguageProvider>));
    expect($("[data-hifz-tests-entry]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    register(112, 1, 4);
    act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => {}} onMemorized={() => {}} onPlan={() => {}} onTests={() => calls.push("tests")} /></LanguageProvider>));
    click("[data-hifz-tests-entry]");
    expect(calls).toEqual(["tests"]);
  });

  it("a page registered in «محفوظي» after the plan began: its test result is saved, shown, applied to the plan once, and kept after a reload", async () => {
    // The plan exists (and was opened) with al-'Asr and al-Ikhlas registered.
    journey();
    const today = dayNumber();
    register(103, 1, 3);
    const base = register(112, 1, 4).state.ranges;
    const plan = startPlan(emptyPlan(), { dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" } }, "balanced-review", { situation: "scattered", wish: "both" }, null, Date.now(), base);
    saveHifzPlan(ensureDay(plan, base, "balanced-review", today, Date.now()));
    const before = loadHifzPlan();
    const mulkPage = verseOnPage(67, 1);
    expect(before.units[`p${mulkPage}`]).toBeUndefined();

    // 1. Register al-Mulk 1–5 through the «محفوظي» screen itself.
    act(() => root.render(<LanguageProvider><HifzMemorizedScreen onBack={() => {}} /></LanguageProvider>));
    const type = (sel: string, value: string) => {
      const el = $(sel) as HTMLInputElement | null;
      if (!el) throw new Error(`no ${sel}`);
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      act(() => {
        setter.call(el, value);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    click("[data-hifz-add-open]");
    click('[data-hifz-unit="ayahs"]');
    click('[data-hifz-pick-surah="67"]');
    type('[data-hifz-ayah="from"]', "1");
    type('[data-hifz-ayah="to"]', "5");
    click('[data-hifz-add-next="details"]');
    click('[data-hifz-status-option="good"]');
    click('[data-hifz-add-next="review"]');
    click("[data-hifz-add-save]");
    expect(loadHifzMemorized().ranges.filter((r) => r.surah === 67).map((r) => [r.from, r.to])).toEqual([[1, 5]]);
    expect(loadHifzPlan().units[`p${mulkPage}`]).toBeUndefined(); // the plan has not seen it yet
    act(() => root.unmount());
    root = createRoot(container);

    // 2. A random test, drawing «مقطع آخر» until al-Mulk comes up; «احتجت إلى النظر في المصحف».
    mount();
    click('[data-hifz-tests-kind="random"]');
    for (let i = 0; i < 3 && !$('[data-hifz-test-ref^="67:"]'); i++) click("[data-hifz-test-skip]");
    expect($('[data-hifz-test-ref="67:1-5"]')).not.toBeNull();
    click("[data-hifz-test-reveal]");
    await settle();
    click('[data-hifz-test-response="looked"]');
    click("[data-hifz-test-save]");
    expect($("[data-hifz-tests-done]")?.dataset.hifzTestsDone).toBe("1");

    // 3. Saved, and shown in the history.
    const answered = loadHifzTests().sessions.flatMap((s) => s.items).filter((i) => i.status === "completed");
    expect(answered.map((i) => [i.surah, i.from, i.to, i.page, i.response])).toEqual([[67, 1, 5, mulkPage, "looked"]]);
    click("[data-hifz-tests-to-history]");
    expect($(`[data-hifz-test-place="p${mulkPage}s67"]`)?.textContent).toContain("احتجت إلى النظر في المصحف");

    // 4. Applied to the plan for that page (the bug: it was skipped and marked as applied) — once.
    const effectsFor = (p: ReturnType<typeof loadHifzPlan>) => (p.testEffects ?? []).filter((e) => e.page === mulkPage);
    const after = loadHifzPlan();
    expect(effectsFor(after).map((e) => e.reason)).toEqual(["needed-help"]);
    expect(after.units[`p${mulkPage}`].difficulty).toBeGreaterThanOrEqual(1);
    expect(after.units[`p${mulkPage}`].due).toBeLessThanOrEqual(today + 1);
    expect((after.testEffects ?? []).every((e) => e.page === mulkPage)).toBe(true);
    for (const [k, u] of Object.entries(before.units)) expect(after.units[k]).toEqual(u); // unrelated pages untouched
    // Opening «خطتي» passes results again: nothing is applied twice, nothing else changes.
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<LanguageProvider><HifzPlanScreen onBack={() => {}} onMemorized={() => {}} onMethods={() => {}} onTestNew={() => {}} /></LanguageProvider>));
    const opened = loadHifzPlan();
    expect(effectsFor(opened)).toEqual(effectsFor(after));
    expect(opened.units[`p${mulkPage}`]).toEqual(after.units[`p${mulkPage}`]);
    for (const [k, u] of Object.entries(before.units)) expect(opened.units[k]).toEqual(u);

    // 5. After a reload, the result is still there — saved, shown, and still applied once.
    act(() => root.unmount());
    root = createRoot(container);
    mount();
    click("[data-hifz-tests-history]");
    expect($(`[data-hifz-test-place="p${mulkPage}s67"]`)?.textContent).toContain("احتجت إلى النظر في المصحف");
    expect(loadHifzTests().sessions.flatMap((s) => s.items).filter((i) => i.status === "completed")).toHaveLength(1);
    expect(effectsFor(loadHifzPlan())).toEqual(effectsFor(after));
  });

  it("6 & 14. «خطتي»: after memorizing, an optional test of it; repeated difficulty offers a lighter amount", async () => {
    journey();
    const today = dayNumber();
    const ranges = register(78, 1, 40).state.ranges;
    let plan = startPlan(emptyPlan(), { dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" } }, "balanced-review", { situation: "scattered", wish: "both" }, null, Date.now(), ranges);
    plan = { ...plan, newSessions: [{ day: today, segments: [{ surah: 78, from: 1, to: 40 }], amount: 1, outcome: "ok" }] };
    saveHifzPlan(ensureDay(plan, ranges, "balanced-review", today, Date.now()));
    const amount = loadHifzPlan().newAmount;
    // Three after-new tests, two of them needing help.
    for (const r of ["looked", "not-recalled", "recalled"]) {
      mount("after-new");
      click("[data-hifz-test-reveal]");
      await settle();
      click(`[data-hifz-test-response="${r}"]`);
      click("[data-hifz-test-save]");
      click("[data-hifz-test-end]");
      act(() => root.unmount());
      root = createRoot(container);
    }
    expect(loadHifzTests().sessions.filter((s) => s.kind === "after-new").length).toBe(3);
    act(() => root.render(<LanguageProvider><HifzPlanScreen onBack={() => {}} onMemorized={() => {}} onMethods={() => {}} onTestNew={() => calls.push("test-new")} /></LanguageProvider>));
    expect($('[data-hifz-note="suggest-decrease"]')).not.toBeNull();
    expect(loadHifzPlan().newAmount).toBe(amount); // offered, not imposed
    click('[data-hifz-decrease="no"]');
    expect($('[data-hifz-note="suggest-decrease"]')).toBeNull();
    expect(loadHifzPlan().decreaseDeclinedAt).toBeDefined();
    // Phase 3 records were never edited by the tests.
    expect(JSON.parse(localStorage.getItem(HIFZ_MEMORIZED_KEY)!).ranges.map((r: { surah: number; from: number; to: number }) => [r.surah, r.from, r.to])).toEqual([[78, 1, 40]]);
  });
});
