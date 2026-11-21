// @vitest-environment jsdom
// The tour lights only controls that are really on screen: a missing one is passed over, one inside a
// hidden bar is never lit, with none it ends quietly; it opens each step's screen. A section's first-visit hint shows once.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { OnboardingTour } from "./OnboardingTour";
import type { TourStep } from "../lib/tourSteps";
import { FirstVisitHint } from "./FirstVisitHint";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const realRect = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
  // Laid out: an element counts as on screen when it has a box (jsdom gives none by itself).
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const on = (this as HTMLElement).dataset?.onscreen === "1" || this.closest?.("[data-onboarding-card]");
    return (on ? { x: 40, y: 600, top: 600, left: 40, right: 340, bottom: 650, width: 300, height: 50 } : { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.querySelectorAll("[data-fixture]").forEach((e) => e.remove());
  Element.prototype.getBoundingClientRect = realRect;
});

function fixture(html: string) {
  const host = document.createElement("div");
  host.setAttribute("data-fixture", "");
  host.innerHTML = html;
  document.body.appendChild(host);
}

const settle = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)));
const stepId = () => container.querySelector("[data-onboarding-tour]")?.getAttribute("data-onboarding-tour");
const STEPS: TourStep[] = [
  { id: "prayer", screen: "home", target: "[data-toggles-row]" },
  { id: "lamps", screen: "home", target: "[data-home-wirds]" },
  { id: "adhkar", screen: "home", target: "[data-tour-tab='adhkar']" },
];

describe("the tour on what is really there", () => {
  it("passes over a step whose control never appears, in the direction the user is going", async () => {
    fixture(`<div data-toggles-row data-onscreen="1"></div><div data-home-wirds></div><button data-tour-tab="adhkar" data-onscreen="1"></button>`);
    const onClose = vi.fn();
    await act(async () => root.render(<LanguageProvider><OnboardingTour onClose={onClose} steps={STEPS} waitMs={150} /></LanguageProvider>));
    expect(stepId()).toBe("prayer");
    expect(container.querySelector("[data-onboarding-count]")!.textContent).toBe("1 / 3");
    expect(container.querySelector("[data-onboarding-ring]")).not.toBeNull();
    await act(async () => void (container.querySelector("[data-onboarding-next]") as HTMLElement).click());
    for (let i = 0; i < 12; i++) await settle(30);
    // The lamps aren't on screen: never lit wrongly — the tour moved on.
    expect(stepId()).toBe("adhkar");
    expect(container.querySelector("[data-onboarding-next]")!.textContent).toBe("Finish");
    await act(async () => void (container.querySelector("[data-onboarding-back]") as HTMLElement).click());
    await settle(300);
    expect(stepId()).toBe("prayer");
    await act(async () => void (container.querySelector("[data-onboarding-skip]") as HTMLElement).click());
    expect(onClose).toHaveBeenCalledWith("skipped");
  });

  it("never lights a control inside something hidden (the reader's bars before they show)", async () => {
    fixture(`<header aria-hidden="true" inert><div data-toggles-row data-onscreen="1"></div></header>`);
    const onClose = vi.fn();
    await act(async () => root.render(<LanguageProvider><OnboardingTour onClose={onClose} steps={STEPS.slice(0, 1)} waitMs={120} /></LanguageProvider>));
    expect(container.querySelector("[data-onboarding-ring]")).toBeNull();
    await settle(250);
    expect(onClose).toHaveBeenCalledWith("skipped");
  });

  it("ends quietly when nothing it points at is on screen", async () => {
    const onClose = vi.fn();
    await act(async () => root.render(<LanguageProvider><OnboardingTour onClose={onClose} steps={STEPS} waitMs={60} /></LanguageProvider>));
    // Short waits: React applies each passed-over step as the test's act() returns.
    for (let i = 0; i < 30 && !onClose.mock.calls.length; i++) await settle(40);
    expect(onClose).toHaveBeenCalledWith("skipped");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens each step's screen first", async () => {
    const onNavigate = vi.fn();
    await act(async () => root.render(<LanguageProvider><OnboardingTour onClose={() => {}} place="home" onNavigate={onNavigate} steps={[{ id: "counter", screen: "tasbeeh", target: "[data-tour='tasbeeh-counter']" }]} /></LanguageProvider>));
    expect(onNavigate.mock.calls[0][0].screen).toBe("tasbeeh");
  });

  it("is a labelled dialog, in the interface's direction, its main button focused; the welcome is a centred note", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
    await act(async () => root.render(<LanguageProvider><OnboardingTour onClose={() => {}} /></LanguageProvider>));
    expect(stepId()).toBe("welcome");
    const card = container.querySelector("[data-onboarding-card]")!;
    expect(card.getAttribute("role")).toBe("dialog");
    expect(card.getAttribute("aria-label")).toBe("جولة في دِثار");
    expect(container.querySelector("[data-onboarding-tour]")!.getAttribute("dir")).toBe("rtl");
    expect(container.querySelector("[data-onboarding-ring]")).toBeNull();
    expect(container.querySelector("[data-onboarding-veil]")).not.toBeNull();
    expect(container.querySelector("[data-onboarding-count]")!.textContent).toBe("1 / 40");
    expect(container.querySelector("[data-onboarding-skip]")!.textContent).toBe("تخطي");
    expect(document.activeElement).toBe(container.querySelector("[data-onboarding-next]"));
  });
});

describe("first-visit hints", () => {
  it("shows once, until «Got it»", async () => {
    await act(async () => root.render(<LanguageProvider><FirstVisitHint id="audio-play-all" text="hint" /></LanguageProvider>));
    expect(container.querySelector("[data-first-visit-hint='audio-play-all']")).not.toBeNull();
    await act(async () => void (container.querySelector("[data-first-visit-hint-ok]") as HTMLElement).click());
    expect(container.querySelector("[data-first-visit-hint]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<LanguageProvider><FirstVisitHint id="audio-play-all" text="hint" /></LanguageProvider>));
    expect(container.querySelector("[data-first-visit-hint]")).toBeNull();
  });
});
