import { describe, expect, it } from "vitest";
import { mushafPageGaps } from "./mushafPlacement";

// The same way as mushafOpening.test.ts reads files (no Node types in the app's tsconfig).
const nodeModule = (name: string) => import(/* @vite-ignore */ ["node", name].join(":"));

// The Mushaf page across the reader (2026-12-07): centred on wide screens, unchanged on phones.
describe("mushafPageGaps", () => {
  it("a phone (the page fills the width): 7px at the leaves' side, the slim 4px at the other — as before", () => {
    // area 390, page 390 − 4 − 7 = 379.
    expect(mushafPageGaps(390, 379, "right", 7)).toEqual({ left: 4, right: 7 });
    expect(mushafPageGaps(390, 379, "left", 7)).toEqual({ left: 7, right: 4 });
  });

  it("an iPad in portrait (the page narrower than the screen): centred, the same on right- and left-hand pages", () => {
    // 820 px wide; the page fitted to the height is about 640 px wide.
    const odd = mushafPageGaps(820, 640, "right", 7);
    const even = mushafPageGaps(820, 640, "left", 7);
    expect(odd).toEqual({ left: 90, right: 90 });
    expect(even).toEqual(odd);
  });

  it("the page's own size never changes: the gaps and the page always add up to the screen's width", () => {
    for (const [area, sheet] of [
      [390, 379],
      [744, 600],
      [1024, 700],
      [1366, 760],
      [400, 395],
    ]) {
      for (const side of ["left", "right"] as const) {
        const g = mushafPageGaps(area, sheet, side, 7);
        expect(g.left + sheet + g.right).toBe(Math.max(area, sheet + g.left + g.right));
        expect(side === "left" ? g.left : g.right).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("the stylesheet applies the same rule to the page's leaf (min 7px at the leaves' side, centred otherwise)", async () => {
    const css: string = (await nodeModule("fs")).readFileSync(new URL("../components/quranReader.css", import.meta.url), "utf8");
    for (const side of ["right", "left"]) {
      const rule = new RegExp(`\\.dithar-mushaf-leaf\\[data-leaf-side="${side}"\\]\\s*\\{\\s*margin-${side}:\\s*max\\(7px, calc\\(\\(100% - var\\(--mushaf-sheet-w, 100%\\)\\) / 2\\)\\);`);
      expect(css).toMatch(rule);
    }
  });
});
