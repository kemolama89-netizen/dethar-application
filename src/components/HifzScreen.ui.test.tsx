// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 1 on screen: one question at a time, the written record,
// changing an answer, «السؤال السابق», the juz' grid, «لا أذكر بدقة» / «لاحقًا»,
// and resuming after leaving.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { HifzScreen } from "./HifzScreen";
import { HIFZ_ONBOARDING_KEY } from "../lib/hifzOnboarding";

let container: HTMLDivElement;
let root: Root;
const mount = () => act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => {}} /></LanguageProvider>));
beforeEach(() => {
  localStorage.clear();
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
const asking = () => $("[data-hifz-question]")?.getAttribute("data-hifz-question");
const stored = () => JSON.parse(localStorage.getItem(HIFZ_ONBOARDING_KEY) ?? "{}").answers;

describe("HifzScreen", () => {
  it("opens on the first question alone, with a friendly intro — no progress bar, no text field", () => {
    mount();
    expect(asking()).toBe("situation");
    expect($("#hifz-question")?.textContent).toBe("أين أنت الآن في رحلة حفظ القرآن؟");
    expect(container.querySelectorAll("[data-hifz-option]")).toHaveLength(5);
    expect($("[data-hifz-intro]")).not.toBeNull();
    expect(container.querySelector("progress, [role=progressbar], input, textarea")).toBeNull();
    expect(container.textContent).not.toMatch(/%|درجة|اختبار/u);
  });

  it("a tap answers and moves on; the answer stays above as a written line", () => {
    mount();
    click('[data-hifz-option="new"]');
    expect(asking()).toBe("reading");
    expect($('[data-hifz-answered="situation"]')?.textContent).toContain("أبدأ من الصفر.");
    expect(stored()).toEqual({ situation: "new" });
  });

  it("a tap on a past answer reopens that question with the answer marked; a new answer asks only what depends on it", () => {
    mount();
    click('[data-hifz-option="several"]');
    click('[data-hifz-option="from-start"]');
    click('[data-hifz-juz="12"]');
    click("[data-hifz-continue]");
    click('[data-hifz-option="firm"]');
    expect(asking()).toBe("wish");
    // Four answers above: the earlier ones are folded, so the question stays high on the screen.
    expect($('[data-hifz-answered="connected"]')).toBeNull();
    click("[data-hifz-unfold]");
    click('[data-hifz-answered="connected"]');
    expect(asking()).toBe("connected");
    expect($('[data-hifz-option="from-start"]')?.getAttribute("aria-pressed")).toBe("true");
    click('[data-hifz-option="scattered"]');
    expect(asking()).toBe("holdings");
    expect(stored()).toEqual({ situation: "several", connected: "scattered", strength: "firm" });
  });

  it("«السؤال السابق» steps back one question", () => {
    mount();
    click('[data-hifz-option="whole"]');
    expect(asking()).toBe("wholeState");
    click("[data-hifz-previous]");
    expect(asking()).toBe("situation");
    expect($('[data-hifz-option="whole"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("the reach question: a juz' from the grid, or «لا أذكر بدقة» as an equal answer", () => {
    mount();
    click('[data-hifz-option="several"]');
    click('[data-hifz-option="from-end"]');
    expect(asking()).toBe("reach");
    expect(container.querySelectorAll("[data-hifz-juz]")).toHaveLength(30);
    expect(($("[data-hifz-continue]") as HTMLButtonElement).disabled).toBe(true);
    click("[data-hifz-unsure]");
    expect(stored().reach).toBe("unsure");
    expect($('[data-hifz-answered="reach"]')?.textContent).toContain("لا أذكر بدقة");
  });

  it("what someone holds: juz' and surahs together, or «سأحددها لاحقًا»", () => {
    mount();
    click('[data-hifz-option="scattered"]');
    expect(asking()).toBe("holdings");
    click('[data-hifz-juz="30"]');
    click('[data-hifz-tab="surahs"]');
    click('[data-hifz-surah="18"]');
    click("[data-hifz-continue]");
    expect(stored().holdings).toEqual({ juz: [30], surahs: [18] });
    expect($('[data-hifz-answered="holdings"]')?.textContent).toContain("الكهف");
    click('[data-hifz-answered="holdings"]');
    click("[data-hifz-later]");
    expect(stored().holdings).toBe("later");
  });

  it("the last answer shows the summary; every answer stays changeable", () => {
    mount();
    click('[data-hifz-option="returning"]');
    click('[data-hifz-option="surahs"]');
    click('[data-hifz-option="unsure"]');
    click('[data-hifz-option="start-small"]');
    expect($("[data-hifz-screen]")?.getAttribute("data-hifz-screen")).toBe("complete");
    expect($("[data-hifz-done]")).not.toBeNull();
    expect(container.querySelectorAll("[data-hifz-answered]")).toHaveLength(4);
    click('[data-hifz-answered="lastReview"]');
    expect(asking()).toBe("lastReview");
  });

  it("once complete it leads to choosing a method; once one is chosen it shows it, changeable", () => {
    let methods = 0;
    const show = () => act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => (methods += 1)} /></LanguageProvider>));
    show();
    click('[data-hifz-option="whole"]');
    click('[data-hifz-option="solid"]');
    click('[data-hifz-option="regular"]');
    expect($("[data-hifz-your-method]")).toBeNull();
    click('[data-hifz-finish="choose-method"]');
    expect(methods).toBe(1);
    localStorage.setItem("dithar:hifz:method:v1", JSON.stringify({ current: "five-fortresses", history: [{ method: "five-fortresses", at: 1 }] }));
    act(() => root.unmount());
    root = createRoot(container);
    show();
    expect($('[data-hifz-your-method="five-fortresses"]')?.textContent).toContain("الحصون الخمسة");
    expect($('[data-hifz-finish="done"]')).not.toBeNull();
    click("[data-hifz-your-method]");
    expect(methods).toBe(2);
  });

  it("once complete it offers «محفوظي», showing how much is registered", () => {
    let opened = 0;
    localStorage.setItem("dithar:hifz:memorized:v1", JSON.stringify({ ranges: [{ id: "a", surah: 36, from: 1, to: 83, status: "good", createdAt: 1, updatedAt: 1 }], startingFromZeroAt: null }));
    act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => {}} onMemorized={() => (opened += 1)} /></LanguageProvider>));
    click('[data-hifz-option="whole"]');
    click('[data-hifz-option="solid"]');
    click('[data-hifz-option="regular"]');
    expect($("[data-hifz-memorized-entry]")?.textContent).toContain("٨٣ آية");
    click("[data-hifz-memorized-entry]");
    expect(opened).toBe(1);
  });

  it("once complete with a method chosen, it offers «خطتي اليوم»", () => {
    let opened = 0;
    localStorage.setItem("dithar:hifz:method:v1", JSON.stringify({ current: "dithar-adaptive", history: [{ method: "dithar-adaptive", at: 1 }] }));
    act(() => root.render(<LanguageProvider><HifzScreen onBack={() => {}} onMethods={() => {}} onMemorized={() => {}} onPlan={() => (opened += 1)} /></LanguageProvider>));
    expect($("[data-hifz-plan-entry]")).toBeNull();
    click('[data-hifz-option="whole"]');
    click('[data-hifz-option="solid"]');
    click('[data-hifz-option="regular"]');
    expect($("[data-hifz-plan-entry]")?.textContent).toContain("خطتي اليوم");
    click("[data-hifz-plan-entry]");
    expect(opened).toBe(1);
  });

  it("leaving and coming back resumes at the same question", () => {
    mount();
    click('[data-hifz-option="whole"]');
    click('[data-hifz-option="some-slipped"]');
    act(() => root.unmount());
    root = createRoot(container);
    mount();
    expect(asking()).toBe("reviewNow");
    expect(container.querySelectorAll("[data-hifz-answered]")).toHaveLength(2);
  });

  it("in English", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    mount();
    expect($("#hifz-question")?.textContent).toBe("Where are you now in your journey of memorizing the Qur'an?");
    click('[data-hifz-option="scattered"]');
    click('[data-hifz-juz="1"]');
    click("[data-hifz-continue]");
    expect($('[data-hifz-answered="holdings"]')?.textContent).toContain("Juz': 1");
  });
});
