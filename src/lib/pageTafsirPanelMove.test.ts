// @vitest-environment jsdom
// The page-Tafsir panel moved by the reader (2026-12-07): kept on the device as a share of the reader's
// size, and always re-fitted inside the reader, below the page's top edge.
import { beforeEach, describe, expect, it } from "vitest";
import { clampPanelMove, loadPageTafsirPanelOffset, savePageTafsirPanelOffset } from "./pageTafsir";

beforeEach(() => localStorage.clear());

describe("the panel's kept position", () => {
  it("its own place until moved", () => {
    expect(loadPageTafsirPanelOffset()).toEqual({ x: 0, y: 0 });
  });

  it("is kept and read back", () => {
    savePageTafsirPanelOffset({ x: 0.62, y: 0.15 });
    expect(loadPageTafsirPanelOffset()).toEqual({ x: 0.62, y: 0.15 });
  });

  it("a broken or impossible value is ignored: its own place", () => {
    for (const raw of ["{", "null", '{"x":"a","y":0}', '{"x":5,"y":0}', '{"x":0.2}']) {
      localStorage.setItem("dithar:quran:page-tafsir:panel-offset:v1", raw);
      expect(loadPageTafsirPanelOffset(), raw).toEqual({ x: 0, y: 0 });
    }
    savePageTafsirPanelOffset({ x: Number.NaN, y: 0 });
    expect(loadPageTafsirPanelOffset()).toEqual({ x: 0, y: 0 });
  });
});

describe("clampPanelMove", () => {
  // A 390 × 844 reader; the panel unmoved at the page's left edge, level with the page (top 100, 614 tall).
  const natural = { left: 10, top: 100, width: 130, height: 614 };
  const room = { left: 4, top: 100, right: 386, bottom: 840 };

  it("a move inside the room is kept", () => {
    expect(clampPanelMove({ x: 120, y: 40 }, natural, room)).toEqual({ x: 120, y: 40 });
  });

  it("never past the reader's sides or bottom", () => {
    expect(clampPanelMove({ x: 5000, y: 5000 }, natural, room)).toEqual({ x: 386 - 130 - 10, y: 840 - 614 - 100 });
    expect(clampPanelMove({ x: -5000, y: 0 }, natural, room)).toEqual({ x: 4 - 10, y: 0 });
  });

  it("never above the page's top edge (the page head and the toolbar stay clear)", () => {
    expect(clampPanelMove({ x: 0, y: -300 }, natural, room).y).toBe(0);
  });

  it("re-fitted on a smaller screen (turned, or another device): still wholly inside", () => {
    // The same share of a larger screen, now on a 360-wide one.
    const small = { left: 4, top: 100, right: 356, bottom: 776 };
    const fitted = clampPanelMove({ x: 0.9 * 360, y: 0 }, natural, small);
    expect(natural.left + fitted.x + natural.width).toBeLessThanOrEqual(356);
  });

  it("a panel larger than the room keeps its own place on that axis", () => {
    expect(clampPanelMove({ x: 50, y: 50 }, { ...natural, height: 900 }, room)).toEqual({ x: 50, y: 0 });
  });
});
