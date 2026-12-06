// @vitest-environment jsdom
// The full-screen reminder view draws a verse's pause (waqf) marks (2026-12-04):
// al-Ma'idah 13 and an-Nisa' 141, as reported, rendered by the real component.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { approveAllNewContentForTesting } from "../lib/contentReview";
import { SpiritualReminderView } from "./SpiritualReminderView";
import { TANZIL_SIMPLE_PAUSE_MARKED } from "../data/quranPauseMarks";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  localStorage.clear();
  approveAllNewContentForTesting();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const signs = (s: string) => [...s].filter((c) => /[ۖ-ۜ]/u.test(c));

describe("SpiritualReminderView draws the verse's pause marks", () => {
  for (const [id, key] of [["lataif:w152", "5:13"], ["lataif:w137", "4:141"]] as const) {
    it(`${key}`, () => {
      act(() => root.render(<LanguageProvider><SpiritualReminderView itemId={id} onClose={() => {}} /></LanguageProvider>));
      const text = container.textContent ?? "";
      const marked = TANZIL_SIMPLE_PAUSE_MARKED[key];
      expect(signs(marked).length).toBeGreaterThan(0);
      expect(text).toContain(marked);
      expect(signs(text).length).toBeGreaterThanOrEqual(signs(marked).length);
    });
  }
});
