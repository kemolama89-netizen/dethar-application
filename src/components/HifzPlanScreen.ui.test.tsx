// @vitest-environment jsdom
// «خطتي» (Phase 4) on screen: the short setup (only what's missing), skipping and taking the first
// estimate, the proposal (cycle and estimate), the daily plan by method, «أنجزته» with the user's own
// rating, postponing, pause/resume, a method change, restoring after a restart, and the Phase 3 map.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { HifzPlanScreen } from "./HifzPlanScreen";
import { HIFZ_ONBOARDING_KEY } from "../lib/hifzOnboarding";
import { HIFZ_METHOD_KEY } from "../lib/hifzMethod";
import { addMemorized, juzSegments, loadHifzMemorized } from "../lib/hifzMemorized";
import { HIFZ_PLAN_KEY, loadHifzPlan } from "../lib/hifzPlanModel";

let container: HTMLDivElement;
let root: Root;
const mount = () => act(() => root.render(<LanguageProvider><HifzPlanScreen onBack={() => {}} onMemorized={() => {}} onMethods={() => {}} /></LanguageProvider>));
const remount = () => {
  act(() => root.unmount());
  root = createRoot(container);
  mount();
};
const answers = (a: object) => localStorage.setItem(HIFZ_ONBOARDING_KEY, JSON.stringify({ answers: a, completedAt: 1, updatedAt: 1 }));
const method = (m: string) => localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: m, history: [{ method: m, at: 1 }] }));
const juz = (...js: number[]) => js.forEach((j) => addMemorized(loadHifzMemorized(), juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }));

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
const $$ = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
const click = (sel: string) => {
  const el = $(sel);
  if (!el) throw new Error(`no ${sel}`);
  act(() => el.click());
};

function setup(m: string, mins = "30", extra: () => void = () => {}) {
  method(m);
  mount();
  click(`[data-hifz-plan-minutes="${mins}"]`);
  extra();
}

describe("HifzPlanScreen", () => {
  it("asks to choose a method first when none is chosen", () => {
    mount();
    expect($("[data-hifz-plan='no-method']")).not.toBeNull();
  });

  it("whole Qur'an: asks only the daily time, then proposes a review-only plan", () => {
    answers({ situation: "whole" });
    juz(...Array.from({ length: 30 }, (_, i) => i + 1));
    setup("balanced-review", "20");
    expect($("[data-hifz-plan-question]")).toBeNull();
    click("[data-hifz-plan-continue]");
    expect($("[data-hifz-plan='proposal']")).not.toBeNull();
    expect($("[data-hifz-plan-new='none']")).not.toBeNull();
    // 604 pages in 20 minutes: a longer cycle is proposed and can be accepted
    click("[data-hifz-plan-cycle-accept]");
    expect(loadHifzPlan().cycleDays).toBeGreaterThan(30);
    click("[data-hifz-plan-begin]");
    expect($("[data-hifz-section='old']")).not.toBeNull();
    expect($("[data-hifz-section='new']")).toBeNull();
  });

  it("starting from zero (Juz' 'Amma known from Phase 1): no order question; skipping the estimate; one new task", () => {
    answers({ situation: "new", startFrom: "amma" });
    setup("balanced-review", "30", () => {
      click('[data-hifz-plan-days="5"]');
      click('[data-hifz-plan-target="null"]');
    });
    expect($("[data-hifz-plan-question='assess']")).not.toBeNull();
    click('[data-hifz-plan-assess="skip"]');
    click("[data-hifz-plan-continue]");
    expect($("[data-hifz-plan-estimate]")).not.toBeNull();
    click("[data-hifz-plan-begin]");
    expect($$("[data-hifz-task]").map((t) => t.dataset.hifzTask)).toEqual(["new"]);
    expect(container.textContent).toContain("الناس");
    expect(loadHifzPlan().capacity.source).toBe("default");
  });

  it("«أنجزته» asks for the user's own rating; the passage joins the map only then", () => {
    answers({ situation: "new", startFrom: "amma" });
    setup("dithar-adaptive", "30", () => {
      click('[data-hifz-plan-days="7"]');
      click('[data-hifz-plan-target="null"]');
      click('[data-hifz-plan-assess="skip"]');
    });
    click("[data-hifz-plan-continue]");
    click("[data-hifz-plan-begin]");
    click("[data-hifz-task-did]");
    expect(loadHifzMemorized().ranges).toHaveLength(0);
    click('[data-hifz-outcome="ok"]');
    expect($("[data-hifz-task]")!.dataset.hifzTaskStatus).toBe("done");
    expect(loadHifzMemorized().ranges[0]).toMatchObject({ surah: 114, status: "new" });
    expect($("[data-hifz-all-done]")).not.toBeNull();
  });

  it("the first estimate: text from the Mushaf source, hidden by the user, rated by the user", async () => {
    answers({ situation: "new", startFrom: "amma" });
    setup("balanced-review", "30", () => {
      click('[data-hifz-plan-days="5"]');
      click('[data-hifz-plan-target="12"]');
      click('[data-hifz-plan-assess="take"]');
    });
    click("[data-hifz-plan-continue]");
    await act(async () => {
      await import("../lib/quranText");
      await new Promise((r) => setTimeout(r, 0));
    });
    const { verseForSharing } = await import("../lib/quranText");
    expect($("[data-hifz-assess-text='shown']")!.textContent).toContain(verseForSharing(103, 1)!);
    for (let i = 1; i <= 3; i++) {
      expect($(`[data-hifz-assess="${i}"]`)).not.toBeNull();
      click('[data-hifz-assess-time="5"]');
      click("[data-hifz-assess-hide]");
      expect($("[data-hifz-assess-text='hidden']")).not.toBeNull();
      click('[data-hifz-assess-outcome="hesitated"]');
    }
    expect($("[data-hifz-plan='proposal']")).not.toBeNull();
    expect($("[data-hifz-plan-capacity]")).not.toBeNull();
    const p = loadHifzPlan();
    expect(p.capacity.source).toBe("assessment");
    expect(p.assessments[0].passages).toHaveLength(3);
    // a one-year target from zero is not realistic: explained, with an alternative
    expect($("[data-hifz-plan-target-verdict='unrealistic']")).not.toBeNull();
  });

  it("Five Fortresses shows its own sections; postponing is not a revision", () => {
    answers({ situation: "several", connected: "from-end" });
    juz(28, 29, 30);
    setup("five-fortresses", "90", () => {
      click('[data-hifz-plan-days="5"]');
      click('[data-hifz-plan-target="null"]');
      click('[data-hifz-plan-assess="skip"]');
    });
    click("[data-hifz-plan-continue]");
    click("[data-hifz-plan-begin]");
    const sections = $$("[data-hifz-section]").map((s) => s.dataset.hifzSection);
    for (const s of ["new", "near", "prep", "reading"]) expect(sections).toContain(s);
    const near = $("[data-hifz-task='near']")!;
    act(() => near.querySelector<HTMLElement>("[data-hifz-task-postpone]")!.click());
    expect($("[data-hifz-task='near']")!.dataset.hifzTaskStatus).toBe("postponed");
    expect(Object.values(loadHifzPlan().units).every((u) => u.history.length === 0)).toBe(true);
    expect(loadHifzPlan().reschedules.length).toBeGreaterThan(0);
    // a postponement by mistake can be undone; the reschedule is withdrawn
    act(() => $("[data-hifz-task='near'] [data-hifz-task-undo]")!.click());
    expect($("[data-hifz-task='near']")!.dataset.hifzTaskStatus).toBe("pending");
    expect(loadHifzPlan().reschedules).toHaveLength(0);
    // the rating panel can be left without choosing
    act(() => $("[data-hifz-task='near'] [data-hifz-task-did]")!.click());
    act(() => $("[data-hifz-task='near'] [data-hifz-outcome-cancel]")!.click());
    expect($("[data-hifz-task='near'] [data-hifz-outcome]")).toBeNull();
    // the day says what it asks, within the time chosen
    expect(Number($("[data-hifz-day-summary]")!.dataset.hifzDaySummary)).toBeLessThanOrEqual(90);
  });

  it("pause/resume recorded; restored after a restart; a method change keeps history", () => {
    answers({ situation: "several", connected: "from-end" });
    juz(30);
    setup("balanced-review", "30", () => {
      click('[data-hifz-plan-days="5"]');
      click('[data-hifz-plan-target="null"]');
      click('[data-hifz-plan-assess="skip"]');
    });
    click("[data-hifz-plan-continue]");
    click("[data-hifz-plan-begin]");
    click("[data-hifz-plan-adjust]");
    click('[data-hifz-plan-pause="pause"]');
    click("[data-hifz-plan-adjust-done]");
    expect($("[data-hifz-note='new-paused']")).not.toBeNull();
    expect($("[data-hifz-section='new']")).toBeNull();
    const old = $("[data-hifz-task='old']")!;
    act(() => old.querySelector<HTMLElement>("[data-hifz-task-did]")!.click());
    act(() => old.querySelector<HTMLElement>('[data-hifz-outcome="easy"]')!.click());
    remount();
    expect($("[data-hifz-plan='day']")).not.toBeNull();
    expect($$("[data-hifz-task-status='done']")).toHaveLength(1);
    method("dithar-adaptive");
    remount();
    const p = loadHifzPlan();
    expect(p.supersededDays).toHaveLength(1);
    expect(p.adjustments.map((a) => a.kind)).toEqual(["pause", "method"]);
    expect(Object.values(p.units).some((u) => u.history.length === 1)).toBe(true);
    expect($$("[data-hifz-task-status='done']")).toHaveLength(1);
    click("[data-hifz-plan-adjust]");
    click('[data-hifz-plan-pause="resume"]');
    click("[data-hifz-plan-adjust-done]");
    expect($("[data-hifz-section='new']")).not.toBeNull();
    expect(localStorage.getItem(HIFZ_PLAN_KEY)).toBeTruthy();
  });
});

describe("HifzPlanScreen — daily revision program, Phase 4A", () => {
  const begin = (m: string, mins = "30") => {
    answers({ situation: "whole" });
    setup(m, mins);
    click("[data-hifz-plan-continue]");
    click("[data-hifz-plan-begin]");
  };

  it("Balanced: the portion comes from the bookmark; rating it moves the bookmark; the round is shown without overdue counts", () => {
    juz(29, 30);
    begin("balanced-review");
    const coverage = $("[data-hifz-coverage]")!;
    expect(coverage.dataset.hifzCoverageBookmark).toBe("562");
    expect($("[data-hifz-coverage-pages]")!.dataset.hifzCoveragePages).toBe("0/43");
    expect($$("[data-hifz-reason='old-coverage']").length).toBeGreaterThan(0);
    const first = $("[data-hifz-task='old']")!;
    act(() => first.querySelector<HTMLElement>("[data-hifz-task-did]")!.click());
    act(() => first.querySelector<HTMLElement>('[data-hifz-outcome="looked"]')!.click());
    expect(Number($("[data-hifz-coverage]")!.dataset.hifzCoverageBookmark)).toBeGreaterThan(562);
    expect(loadHifzPlan().coverage!.spans.length).toBeGreaterThan(0);
    // The «محفوظي» status is never changed by a rating.
    expect(loadHifzMemorized().ranges.every((r) => r.status === "good")).toBe(true);
    expect(container.textContent).not.toMatch(/متأخر|overdue/i);
  });

  it("«ليس اليوم» records nothing and can be undone", () => {
    juz(30);
    begin("balanced-review");
    const before = JSON.stringify(loadHifzPlan().units);
    act(() => $("[data-hifz-task='old'] [data-hifz-task-skip]")!.click());
    const skipped = $("[data-hifz-task-status='skipped']")!;
    expect(skipped).not.toBeNull();
    expect(JSON.stringify(loadHifzPlan().units)).toBe(before);
    expect(loadHifzPlan().coverage!.spans).toEqual([]);
    act(() => skipped.querySelector<HTMLElement>("[data-hifz-task-undo-skip]")!.click());
    expect($("[data-hifz-task-status='skipped']")).toBeNull();
  });

  it("add a passage to today: its own section, no postpone, counted only when rated", () => {
    juz(29, 30);
    begin("balanced-review", "10");
    click("[data-hifz-add-open]");
    expect($("[data-hifz-plan='add']")).not.toBeNull();
    // Pages already waiting today are not offered again.
    expect($("[data-hifz-add-page='562']")).toBeNull();
    click("[data-hifz-add-page='600']");
    const added = $("[data-hifz-section='added'] [data-hifz-task]")!;
    expect(added.dataset.hifzTaskExtra).toBe("added");
    expect(added.querySelector("[data-hifz-task-postpone]")).toBeNull();
    expect(loadHifzPlan().coverage!.spans).toEqual([]);
    act(() => added.querySelector<HTMLElement>("[data-hifz-task-did]")!.click());
    act(() => added.querySelector<HTMLElement>('[data-hifz-outcome="ok"]')!.click());
    expect(loadHifzPlan().coverage!.spans.length).toBeGreaterThan(0);
  });

  it("the revision settings: Juz target, shortest round and weak share; Five Fortresses shows only the weak share, as DITHAR's addition", () => {
    juz(30);
    begin("balanced-review");
    click("[data-hifz-plan-adjust]");
    expect($("[data-hifz-adjust-revision]")).not.toBeNull();
    click('[data-hifz-plan-target-juz="2"]');
    click('[data-hifz-plan-min-round="7"]');
    click('[data-hifz-plan-weak-share="0.3"]');
    expect(loadHifzPlan().revision).toEqual({ targetJuz: 2, minRoundDays: 7, weakShareMax: 0.3 });
    expect($('[data-hifz-plan-weak-share="0.3"]')!.getAttribute("aria-checked")).toBe("true");
    method("five-fortresses");
    remount();
    click("[data-hifz-plan-adjust]");
    expect($("[data-hifz-plan-target-juz]")).toBeNull();
    expect($("[data-hifz-plan-min-round]")).toBeNull();
    expect($("[data-hifz-plan-weak-share]")).not.toBeNull();
    expect($("[data-hifz-adjust-revision]")!.textContent).toContain("ليس من طريقة الحصون الخمسة");
  });

  it("the gentle return after 14 days is an offer; declining changes nothing", () => {
    answers({ situation: "several", connected: "from-end" });
    juz(30);
    setup("balanced-review", "30", () => {
      click('[data-hifz-plan-days="5"]');
      click('[data-hifz-plan-target="null"]');
      click('[data-hifz-plan-assess="skip"]');
    });
    click("[data-hifz-plan-continue]");
    click("[data-hifz-plan-begin]");
    // Away for 14 days: the stored plan of today is from before, so start the day afresh.
    const p = loadHifzPlan();
    localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify({ ...p, lastActiveDay: Number(Object.keys(p.days)[0]) - 14, days: {} }));
    remount();
    expect($("[data-hifz-note='long-away']")).not.toBeNull();
    expect(loadHifzPlan().newPaused).toBe(false);
    click("[data-hifz-return='no']");
    expect($("[data-hifz-note='long-away']")).toBeNull();
    expect(loadHifzPlan().newPaused).toBe(false);
    expect($("[data-hifz-section='new']")).not.toBeNull();
  });
});
