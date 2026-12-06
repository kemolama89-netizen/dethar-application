// @vitest-environment jsdom
// «صلاتك من محفوظك» and D11 on screen (Phase 6, 2026-12-06): the hub card (outlined, shown only with
// registered memorization, hideable and restorable), one passage with its exact opening from the Qur'an
// text, the note before the passage, the answers folded until asked for, «لم أقرأه» recording nothing,
// the passage remembered for the return after prayer, the mode choice, and the optional checks in «خطتي».
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { HifzPrayerScreen } from "./HifzPrayerScreen";
import { HifzScreen } from "./HifzScreen";
import { HifzPlanScreen } from "./HifzPlanScreen";
import { HIFZ_ONBOARDING_KEY } from "../lib/hifzOnboarding";
import { HIFZ_METHOD_KEY } from "../lib/hifzMethod";
import { HIFZ_MEMORIZED_KEY, addMemorized, loadHifzMemorized } from "../lib/hifzMemorized";
import { HIFZ_PLAN_KEY, dayNumber, emptyPlan, loadHifzPlan, saveHifzPlan } from "../lib/hifzPlanModel";
import { ensureDay, startPlan } from "../lib/hifzPlanEngine";
import { HIFZ_PRAYER_KEY, loadHifzPrayer } from "../lib/hifzPrayer";
import { HIFZ_TESTS_KEY } from "../lib/hifzTests";
import { verseForSharing } from "../lib/quranText";

let container: HTMLDivElement;
let root: Root;
let calls: string[] = [];
const render = (node: React.ReactNode) => act(() => root.render(<LanguageProvider>{node}</LanguageProvider>));
const remount = (node: React.ReactNode) => {
  act(() => root.unmount());
  root = createRoot(container);
  render(node);
};
const prayerScreen = () => <HifzPrayerScreen onBack={() => calls.push("back")} onMemorized={() => calls.push("memorized")} />;
const hub = () => <HifzScreen onBack={() => {}} onMethods={() => {}} onMemorized={() => {}} onPlan={() => {}} onTests={() => {}} onPrayer={() => calls.push("prayer")} />;
const $ = (sel: string) => container.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
const click = (sel: string) => {
  const el = $(sel);
  if (!el) throw new Error(`no ${sel}`);
  act(() => el.click());
};
const settle = async () => {
  for (let i = 0; i < 25 && !$("[data-hifz-prayer-opening]"); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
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

describe("«صلاتك من محفوظك» in the hub", () => {
  it("outlined, after «اختبر محفوظك», only with registered memorization; hideable and restorable", () => {
    journey();
    render(hub());
    expect($("[data-hifz-prayer-entry]")).toBeNull(); // nothing registered
    register(112, 1, 4);
    remount(hub());
    const card = $("[data-hifz-prayer-entry]")!;
    expect(card).not.toBeNull();
    expect(card.getAttribute("style")).toContain("inset"); // outlined, never a solid navy card
    const order = $$("[data-hifz-tests-entry], [data-hifz-prayer-entry]").map((el) => (el.hasAttribute("data-hifz-prayer-entry") ? "prayer" : "tests"));
    expect(order).toEqual(["tests", "prayer"]);
    click("[data-hifz-prayer-entry]");
    expect(calls).toEqual(["prayer"]);
    // Hidden by the user: one quiet line brings it back.
    localStorage.setItem(HIFZ_PRAYER_KEY, JSON.stringify({ ...loadHifzPrayer(), enabled: false }));
    remount(hub());
    expect($("[data-hifz-prayer-entry]")).toBeNull();
    click("[data-hifz-prayer-show]");
    expect($("[data-hifz-prayer-entry]")).not.toBeNull();
    expect(loadHifzPrayer().enabled).toBe(true);
  });
});

describe("the suggestion", () => {
  it("nothing registered: explains, offers «محفوظي», suggests nothing", () => {
    render(prayerScreen());
    expect($("[data-hifz-prayer-empty]")).not.toBeNull();
    expect($("[data-hifz-prayer-passage]")).toBeNull();
    click("[data-hifz-prayer-to-memorized]");
    expect(calls).toEqual(["memorized"]);
  });

  it("one passage: a fully registered surah whole, its exact opening words, the note before it", async () => {
    register(112, 1, 4);
    render(prayerScreen());
    await settle();
    const slip = $("[data-hifz-prayer-passage]")!;
    expect(slip.getAttribute("data-hifz-prayer-passage")).toBe("112:1-4");
    expect(slip.getAttribute("data-hifz-prayer-whole")).toBe("true");
    expect($$("[data-hifz-prayer-passage]")).toHaveLength(1);
    const opening = $('[data-hifz-prayer-opening="shown"]')!.textContent!;
    // Whole words of the verse, byte for byte, never an ellipsis.
    expect(verseForSharing(112, 1)!.startsWith(opening)).toBe(true);
    expect(opening).not.toContain("…");
    // The note is read before the passage.
    const note = $("[data-hifz-prayer-note]")!;
    expect(note.compareDocumentPosition(slip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Nothing about prayer times or obligation wording.
    expect(container.textContent).not.toMatch(/الأذان|وقت الصلاة|يجب|واجب|لا بد/);
  });

  it("a partial surah: the exact registered range only", async () => {
    register(36, 1, 12);
    render(prayerScreen());
    await settle();
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-passage")).toBe("36:1-12");
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-whole")).toBe("false");
  });

  it("the answers stay folded until asked for; «لم أقرأه» records nothing", async () => {
    register(112, 1, 4);
    register(113, 1, 5);
    render(prayerScreen());
    await settle();
    expect($("[data-hifz-prayer-answers]")).toBeNull();
    click("[data-hifz-prayer-after]");
    expect($$("[data-hifz-prayer-answer]").map((b) => b.getAttribute("data-hifz-prayer-answer"))).toEqual(["easy", "hesitated", "none"]);
    click('[data-hifz-prayer-answer="none"]');
    expect($('[data-hifz-prayer-answered="none"]')).not.toBeNull();
    expect(loadHifzPrayer().events).toEqual([]);
  });

  it("recited easily: one event, verse references only; «in order» then moves on", async () => {
    journey();
    register(112, 1, 4);
    register(113, 1, 5);
    render(prayerScreen());
    await settle();
    click("[data-hifz-prayer-after]");
    click('[data-hifz-prayer-answer="easy"]');
    const events = loadHifzPrayer().events;
    expect(events.map((e) => [e.surah, e.from, e.to, e.result])).toEqual([[112, 1, 4, "easy"]]);
    expect(localStorage.getItem(HIFZ_PRAYER_KEY)).not.toContain(verseForSharing(112, 1)!);
    click("[data-hifz-prayer-next]");
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-passage")).toBe("113:1-5");
  });

  it("hesitation is a signal only: no revision, no date change, nothing in «محفوظي»", async () => {
    journey();
    register(112, 1, 4);
    const ranges = loadHifzMemorized().ranges;
    const today = dayNumber();
    saveHifzPlan(ensureDay(startPlan(emptyPlan(Date.now()), { dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, Date.now(), ranges), ranges, "balanced-review", today, Date.now()));
    const planBefore = localStorage.getItem(HIFZ_PLAN_KEY);
    const memBefore = localStorage.getItem(HIFZ_MEMORIZED_KEY);
    render(prayerScreen());
    await settle();
    click("[data-hifz-prayer-after]");
    click('[data-hifz-prayer-answer="hesitated"]');
    expect(loadHifzPrayer().events.map((e) => e.result)).toEqual(["hesitated"]);
    // The screen itself writes neither the plan nor the map; the plan reads the signal when it opens.
    expect(localStorage.getItem(HIFZ_PLAN_KEY)).toBe(planBefore);
    expect(localStorage.getItem(HIFZ_MEMORIZED_KEY)).toBe(memBefore);
  });

  it("«اقترح غيره» walks the registered passages; coming back the same day shows the same one", async () => {
    register(112, 1, 4);
    register(113, 1, 5);
    register(114, 1, 6);
    render(prayerScreen());
    await settle();
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-passage")).toBe("112:1-4");
    click("[data-hifz-prayer-another]");
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-passage")).toBe("113:1-5");
    remount(prayerScreen());
    expect($("[data-hifz-prayer-passage]")!.getAttribute("data-hifz-prayer-passage")).toBe("113:1-5");
    // Returning after the prayer: the answers are ready.
    expect($("[data-hifz-prayer-answers]")).not.toBeNull();
    click("[data-hifz-prayer-not-now]");
    expect(calls).toEqual(["back"]);
  });

  it("the mode is one quiet line that opens the choice, «بالترتيب» first", async () => {
    register(112, 1, 4);
    render(prayerScreen());
    expect($("[data-hifz-prayer-modes]")).toBeNull();
    click("[data-hifz-prayer-mode]");
    expect($$("[data-hifz-prayer-mode-option]").map((b) => b.getAttribute("data-hifz-prayer-mode-option"))).toEqual(["sequential", "random", "care"]);
    click('[data-hifz-prayer-mode-option="care"]');
    expect(loadHifzPrayer().mode).toBe("care");
    expect($("[data-hifz-prayer-mode]")!.getAttribute("data-hifz-prayer-mode")).toBe("care");
  });

  it("hiding the card from the screen", () => {
    register(112, 1, 4);
    render(prayerScreen());
    click("[data-hifz-prayer-hide]");
    expect(loadHifzPrayer().enabled).toBe(false);
    expect(calls).toEqual(["back"]);
  });
});

describe("D11 in «خطتي»", () => {
  const planScreen = () => <HifzPlanScreen onBack={() => {}} onMemorized={() => {}} onMethods={() => {}} onTestNew={() => {}} onDailyCheck={(place) => calls.push(`check:${place}`)} />;
  const startedPlan = () => {
    journey();
    register(78, 1, 40);
    register(79, 1, 46);
    register(80, 1, 42);
    register(81, 1, 29);
    const ranges = loadHifzMemorized().ranges;
    saveHifzPlan(ensureDay(startPlan(emptyPlan(Date.now()), { dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, Date.now(), ranges), ranges, "balanced-review", dayNumber(), Date.now()));
  };

  it("plain optional rows (no «أنجزته», no count) that open the test on that passage", () => {
    startedPlan();
    render(planScreen());
    const section = $('[data-hifz-section="daily-checks"]')!;
    expect(section).not.toBeNull();
    const rows = $$("[data-hifz-daily-check]");
    expect(rows.length).toBe(3);
    expect(section.textContent).not.toMatch(/[0-9٠-٩]+\s*\/\s*[0-9٠-٩]+|من ٣/);
    expect(section.querySelector("[data-hifz-task-done], [data-hifz-done]")).toBeNull();
    act(() => rows[0].click());
    expect(calls).toEqual([`check:${rows[0].getAttribute("data-hifz-daily-check")}`]);
    // Never a plan task.
    expect(loadHifzPlan().days[String(dayNumber())].tasks.some((t) => (t.track as string) === "daily-check")).toBe(false);
  });

  it("the user chooses 0–3 in the adjustments; 0 removes the section", () => {
    startedPlan();
    render(planScreen());
    click("[data-hifz-plan-adjust]");
    click('[data-hifz-plan-checks="0"]');
    click("[data-hifz-plan-adjust-done]");
    expect($('[data-hifz-section="daily-checks"]')).toBeNull();
    click("[data-hifz-plan-adjust]");
    click('[data-hifz-plan-checks="1"]');
    click("[data-hifz-plan-adjust-done]");
    expect($$("[data-hifz-daily-check]")).toHaveLength(1);
  });

  it("a check done today leaves the list", () => {
    startedPlan();
    render(planScreen());
    const first = $("[data-hifz-daily-check]")!.getAttribute("data-hifz-daily-check")!;
    const [, page, surah] = /^p(\d+)s(\d+)$/.exec(first)!;
    const item = { id: "i1", surah: Number(surah), from: 1, to: 1, page: Number(page), reason: "daily-check", status: "done", response: "recalled", revealed: true, answeredAt: 1 };
    localStorage.setItem(HIFZ_TESTS_KEY, JSON.stringify({ sessions: [{ id: "t1", kind: "daily-check", day: dayNumber(), startedAt: 1, endedAt: 2, endedEarly: false, items: [item] }], observations: [], prefs: { suggestions: true, weekly: true, monthly: true }, prefsHistory: [] }));
    remount(planScreen());
    expect($$("[data-hifz-daily-check]").map((r) => r.getAttribute("data-hifz-daily-check"))).not.toContain(first);
    expect($$("[data-hifz-daily-check]").length).toBe(2);
  });
});
