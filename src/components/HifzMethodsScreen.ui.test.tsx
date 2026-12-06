// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 2 on screen: the three methods, a method's own page, choosing with a
// confirmation, «ليس الآن», the current method marked, and changing it later.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { HifzMethodsScreen } from "./HifzMethodsScreen";
import { HIFZ_METHOD_KEY, loadHifzMethod } from "../lib/hifzMethod";

let container: HTMLDivElement;
let root: Root;
let backs = 0;
const mount = () => act(() => root.render(<LanguageProvider><HifzMethodsScreen onBack={() => (backs += 1)} /></LanguageProvider>));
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

describe("HifzMethodsScreen", () => {
  it("lists the three methods with nothing preselected; DITHAR's two carry «من تصميم دِثار»", () => {
    mount();
    expect(Array.from(container.querySelectorAll("[data-hifz-method]")).map((b) => b.getAttribute("data-hifz-method"))).toEqual(["five-fortresses", "balanced-review", "dithar-adaptive"]);
    expect($("[data-hifz-method-current]")).toBeNull();
    expect($('[data-hifz-method="five-fortresses"]')?.textContent).toContain("د. سعيد أبو العلا حمزة");
    expect($('[data-hifz-method="balanced-review"] [data-hifz-method-origin="dithar"]')?.textContent).toBe("من تصميم دِثار");
    expect($('[data-hifz-method="dithar-adaptive"] [data-hifz-method-origin="dithar"]')?.textContent).toBe("من تصميم دِثار");
  });

  it("the Five Fortresses page: the figure, the five as a list that opens one at a time, the author's words folded, the source", () => {
    mount();
    click('[data-hifz-method="five-fortresses"]');
    expect($("[data-hifz-fortress-figure]")).not.toBeNull();
    expect(container.querySelectorAll("[data-hifz-method-part]")).toHaveLength(5);
    expect($("[data-hifz-method-explain]")).toBeNull();
    click('[data-hifz-method-part="preparation"]');
    expect($('[data-hifz-method-explain="preparation"]')?.textContent).toContain("أسبوعي");
    expect($('[data-hifz-ring="preparation"]')?.hasAttribute("data-on")).toBe(true);
    expect(($("[data-hifz-method-quotes]") as HTMLDetailsElement).open).toBe(false);
    expect($("[data-hifz-method-quotes]")?.textContent).toContain("ص ٤");
    expect($("[data-hifz-method-source] a")?.getAttribute("href")).toContain("quranpedia.net");
    expect($("[data-hifz-method-later]")).not.toBeNull();
  });

  it("choosing asks to confirm; «ليس الآن» saves nothing; «تأكيد» saves and marks it current", () => {
    mount();
    click('[data-hifz-method="dithar-adaptive"]');
    expect($("[data-hifz-method-origin-note]")?.textContent).toContain("ليست منهجًا علميًا معتمدًا");
    click("[data-hifz-method-choose]");
    expect($("[data-hifz-method-confirm]")?.textContent).toContain("دون أن يضيع شيء");
    click("[data-hifz-method-confirm-no]");
    expect(localStorage.getItem(HIFZ_METHOD_KEY)).toBeNull();
    click("[data-hifz-method-choose]");
    click("[data-hifz-method-confirm-yes]");
    expect(loadHifzMethod().current).toBe("dithar-adaptive");
    expect($('[data-hifz-method-chosen="dithar-adaptive"]')).not.toBeNull();
    expect($('[data-hifz-method="dithar-adaptive"] [data-hifz-method-current]')).not.toBeNull();
  });

  it("the current method's page says so; another can be chosen, and the earlier choice stays in the history", () => {
    mount();
    click('[data-hifz-method="five-fortresses"]');
    click("[data-hifz-method-choose]");
    click("[data-hifz-method-confirm-yes]");
    click('[data-hifz-method="five-fortresses"]');
    expect($("[data-hifz-method-is-current]")).not.toBeNull();
    expect($("[data-hifz-method-choose]")).toBeNull();
    click("[data-hifz-methods-back]");
    click('[data-hifz-method="balanced-review"]');
    click("[data-hifz-method-choose]");
    click("[data-hifz-method-confirm-yes]");
    expect(loadHifzMethod().history.map((c) => c.method)).toEqual(["five-fortresses", "balanced-review"]);
  });

  it("the header's Back returns from a method to the list, and from the list leaves the screen", () => {
    mount();
    click('[data-hifz-method="balanced-review"]');
    click("[data-hifz-methods-back]");
    expect($("[data-hifz-methods]")?.getAttribute("data-hifz-methods")).toBe("list");
    expect(backs).toBe(0);
    click("[data-hifz-methods-back]");
    expect(backs).toBe(1);
  });

  it("in English, the author's words stay in Arabic", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    mount();
    expect($('[data-hifz-method="five-fortresses"]')?.textContent).toContain("The Five Fortresses");
    click('[data-hifz-method="five-fortresses"]');
    expect($("[data-hifz-method-quotes] blockquote")?.getAttribute("lang")).toBe("ar");
  });
});
