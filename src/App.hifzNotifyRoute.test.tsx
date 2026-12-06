// @vitest-environment jsdom
//
// Phase 4B: tapping the Hifz daily reminder opens «خطتي» on today's plan through the real App — at a cold
// start and while the app runs, in Arabic and English — and opening it completes no task and records no
// revision: no page history, no rated task, no coverage, no change to «محفوظي».
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const routes = vi.hoisted(() => ({ launch: null as string | null, onRoute: null as ((r: string) => void) | null }));
vi.mock("./lib/floatingTasbeehSync", async (original) => ({
  ...(await original<typeof import("./lib/floatingTasbeehSync")>()),
  startFloatingTasbeehSync: () => {},
  startFloatingOpenRouteRequests: (onRoute: (r: string) => void) => {
    routes.onRoute = onRoute;
    if (routes.launch) {
      const r = routes.launch;
      routes.launch = null;
      onRoute(r);
    }
    return () => {};
  },
}));

import App from "./App";
import { LANGUAGE_STORAGE_KEY } from "./lib/appearancePreferences";
import { HIFZ_MEMORIZED_KEY, addMemorized, juzSegments } from "./lib/hifzMemorized";
import type { HifzMemorizedState } from "./lib/hifzMemorized";
import { HIFZ_METHOD_KEY } from "./lib/hifzMethod";
import { HIFZ_ONBOARDING_KEY } from "./lib/hifzOnboarding";
import { startPlan } from "./lib/hifzPlanEngine";
import { HIFZ_PLAN_KEY, emptyPlan } from "./lib/hifzPlanModel";
import type { HifzPlanState } from "./lib/hifzPlanModel";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const settle = () => act(async () => new Promise((r) => setTimeout(r, 30)));
async function waitFor(ok: () => boolean, what: string) {
  for (let waited = 0; !ok(); waited += 30) {
    if (waited > 6000) throw new Error(`timed out waiting for ${what}; h1: ${container.querySelector("h1")?.textContent}`);
    await settle();
  }
}
const planView = () => container.querySelector("[data-hifz-plan]")?.getAttribute("data-hifz-plan") ?? null;

function storeHifz() {
  const now = Date.now();
  const mem: HifzMemorizedState = addMemorized({ ranges: [], startingFromZeroAt: null }, juzSegments(30), { status: "good", addedAs: { kind: "juz", juz: 30 } }, now).state;
  const plan = startPlan(emptyPlan(now), { dailyMinutes: 30, newDaysPerWeek: 0, targetMonths: null, order: null }, "balanced-review", {}, null, now, mem.ranges);
  localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify(mem));
  localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(plan));
  localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: "balanced-review", history: [{ method: "balanced-review", at: now }] }));
  return { mem: localStorage.getItem(HIFZ_MEMORIZED_KEY), method: localStorage.getItem(HIFZ_METHOD_KEY), onboarding: localStorage.getItem(HIFZ_ONBOARDING_KEY) };
}

/** Nothing recorded: no task done or rated, no page history, no coverage spans. */
function expectNothingRecorded(before: ReturnType<typeof storeHifz>) {
  const plan = JSON.parse(localStorage.getItem(HIFZ_PLAN_KEY)!) as HifzPlanState;
  const tasks = Object.values(plan.days).flatMap((d) => d.tasks);
  expect(tasks.length).toBeGreaterThan(0);
  expect(tasks.every((t) => t.status === "pending" && t.outcome === undefined && t.doneAt === undefined)).toBe(true);
  expect(Object.values(plan.units).every((u) => u.history.length === 0 && u.lastReviewed === null)).toBe(true);
  expect(plan.coverage?.spans ?? []).toEqual([]);
  expect(localStorage.getItem(HIFZ_MEMORIZED_KEY)).toBe(before.mem);
  expect(localStorage.getItem(HIFZ_METHOD_KEY)).toBe(before.method);
  expect(localStorage.getItem(HIFZ_ONBOARDING_KEY)).toBe(before.onboarding);
}

async function launch(language: "ar" | "en", route: string | null) {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  routes.launch = route;
  root = createRoot(container);
  await act(async () => root.render(<App />));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem("dithar:startup-intro-shown", "1");
  Element.prototype.scrollIntoView ??= () => {};
  routes.onRoute = null;
  routes.launch = null;
  container = document.createElement("div");
  document.body.appendChild(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
afterAll(() => new Promise((r) => setTimeout(r, 400)));

describe.each(["ar", "en"] as const)("the Hifz reminder's tap (%s)", (language) => {
  it("a cold start opens «خطتي» on today's plan, and records nothing", async () => {
    const before = storeHifz();
    await launch(language, "hifz-plan");
    await waitFor(() => planView() === "day", "the day plan");
    expect(container.querySelectorAll("[data-hifz-task]").length).toBeGreaterThan(0);
    expectNothingRecorded(before);
  });

  it("while running, it navigates to the plan; a repeated tap changes nothing", async () => {
    const before = storeHifz();
    await launch(language, null);
    await settle();
    expect(planView()).toBeNull();
    await act(async () => routes.onRoute!("hifz-plan"));
    await waitFor(() => planView() === "day", "the day plan");
    await act(async () => routes.onRoute!("hifz-plan"));
    await settle();
    expect(planView()).toBe("day");
    expectNothingRecorded(before);
  });
});

it("without a method yet, the tap opens the plan screen's own «choose a method» state", async () => {
  await launch("ar", "hifz-plan");
  await waitFor(() => planView() === "no-method", "the no-method state");
});
