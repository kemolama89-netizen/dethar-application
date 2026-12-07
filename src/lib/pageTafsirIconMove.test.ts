// @vitest-environment jsdom
// The closed page-Tafsir panel's round icon, moved by the reader (2026-12-07): kept as a share of its
// room, always inside the reader's area, and moved off the page where there is room for it.
import { beforeEach, describe, expect, it } from "vitest";
import { iconPlaceFromShare, iconPlaceShare, loadPageTafsirIconPlace, savePageTafsirIconPlace, settleIcon } from "./pageTafsir";

beforeEach(() => localStorage.clear());

const area = { left: 0, top: 50, right: 390, bottom: 800 };
// A phone page: nearly the full width, with empty room above and below it.
const page = { left: 7, top: 120, right: 383, bottom: 700 };

describe("the icon's kept place", () => {
  it("none until it is moved", () => {
    expect(loadPageTafsirIconPlace()).toBeNull();
  });

  it("kept and read back; broken values ignored", () => {
    savePageTafsirIconPlace({ x: 0.8, y: 0.1 });
    expect(loadPageTafsirIconPlace()).toEqual({ x: 0.8, y: 0.1 });
    for (const raw of ["{", '{"x":2,"y":0}', '{"x":"a","y":0.1}', '{"x":0.5}']) {
      localStorage.setItem("dithar:quran:page-tafsir:icon-place:v1", raw);
      expect(loadPageTafsirIconPlace(), raw).toBeNull();
    }
  });

  it("a share of its room, so it means the same at another screen size", () => {
    const share = iconPlaceShare({ left: 356, top: 50 }, 34, area);
    expect(share).toEqual({ x: 1, y: 0 });
    const wide = { left: 0, top: 0, right: 1024, bottom: 700 };
    expect(iconPlaceFromShare(share, 34, wide)).toEqual({ left: 990, top: 0 });
    expect(iconPlaceFromShare(iconPlaceShare({ left: 100, top: 300 }, 34, area), 34, area)).toEqual({ left: 100, top: 300 });
  });
});

describe("where it may rest", () => {
  it("anywhere clear of the page, as put", () => {
    expect(settleIcon({ left: 200, top: 70 }, 34, area, [page])).toEqual({ left: 200, top: 70 });
    expect(settleIcon({ left: 20, top: 740 }, 34, area, [page])).toEqual({ left: 20, top: 740 });
  });

  it("never off the screen", () => {
    expect(settleIcon({ left: -80, top: 10 }, 34, area, [])).toEqual({ left: 0, top: 50 });
    expect(settleIcon({ left: 900, top: 2000 }, 34, area, [])).toEqual({ left: 356, top: 766 });
  });

  it("dropped on the text: to the nearest spot just clear of the page", () => {
    // Near the page's top edge: just above it.
    expect(settleIcon({ left: 150, top: 130 }, 34, area, [page])).toEqual({ left: 150, top: 120 - 4 - 34 });
    // Near its bottom edge: just below it.
    expect(settleIcon({ left: 150, top: 680 }, 34, area, [page])).toEqual({ left: 150, top: 704 });
  });

  it("nor over the page number or catchword", () => {
    const number = { left: 180, top: 705, right: 210, bottom: 725 };
    const at = settleIcon({ left: 185, top: 704 }, 34, area, [page, number]);
    const hit = (b: typeof page) => at.left < b.right && b.left < at.left + 34 && at.top < b.bottom && b.top < at.top + 34;
    expect(hit(page) || hit(number)).toBe(false);
  });

  it("a page filling the whole area: stays where it was put, still on the screen", () => {
    const full = { left: 0, top: 50, right: 390, bottom: 800 };
    expect(settleIcon({ left: 120, top: 300 }, 34, area, [full])).toEqual({ left: 120, top: 300 });
  });
});
