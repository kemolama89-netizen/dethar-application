// @vitest-environment jsdom
// The page's al-Tafsir al-Muyassar in the reader's vertical side panel (components/MushafPageTafsir.tsx,
// lib/pageTafsir.ts): off by default; on, it lists every verse of the page shown, in order, each under its
// number with its whole stored Tafsir, and follows the page as it turns, with no tap needed. The panel
// keeps its place, width, ×, icon, handle, see-through and own scrolling, and the page is never resized
// or moved for it. A verse's long press (Share, its Tafsir booklet) works as before.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { QuranReaderScreen } from "./QuranReaderScreen";
import { resetQuranReadingCacheForTesting } from "../lib/quranReading";
import { resetPageTafsirCacheForTesting } from "../lib/pageTafsir";
import { muyassarTextForSharing, parseMuyassarText } from "../lib/muyassarTafsir";
import { pageVerses } from "../lib/quranMeta";
import kfgqpcHafs from "../data/quran/kfgqpc-hafs-text.json";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot> | null = null;
const click = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const PAGE_JSON = import.meta.glob<unknown>("/public/mushaf/hafs-kfqc/json/*.json", { eager: true, import: "default" });
const FILES = import.meta.glob<{ ayat: { ayah: number; text: string }[] }>("../data/tafsir/muyassar-kfgqpc/surah-*.json", { eager: true, import: "default" });
/** The stored Tafsir of a verse as the screen shows it (the source's characters without the span markup). */
const shown = (surah: number, ayah: number) => muyassarTextForSharing(parseMuyassarText(FILES[`../data/tafsir/muyassar-kfgqpc/surah-${surah}.json`].ayat.find((a) => a.ayah === ayah)!.text));

let size = { w: 400, h: 820 };
beforeEach(() => {
  localStorage.clear();
  resetQuranReadingCacheForTesting();
  resetPageTafsirCacheForTesting();
  container = document.createElement("div");
  document.body.appendChild(container);
  vi.stubGlobal("fetch", async (url: string) => {
    const data = PAGE_JSON[`/public/mushaf/hafs-kfqc/json/${String(url).split("/").pop()}`];
    return data ? { ok: true, status: 200, json: async () => data } : { ok: false, status: 404, json: async () => null };
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  size = { w: 400, h: 820 };
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute("data-quran-area") ? size.w : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute("data-quran-area") ? size.h : 0;
  });
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  root = null;
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const open = async (start = { surah: 2, ayah: 142 }) => {
  root = createRoot(container);
  act(() =>
    root!.render(
      <LanguageProvider>
        <QuranReaderScreen start={start} onBack={() => {}} />
      </LanguageProvider>,
    ),
  );
  await settle();
  await settle();
};
const one = (sel: string) => container.querySelector<HTMLElement>(sel);
const all = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
const sheetWidth = () => one("[data-quran-sheet]")!.style.width;
const pageShown = () => one("[data-quran-mushaf-page]")!.dataset.quranMushafPage;
const openSettings = () => {
  click(one("[data-quran-swipe]")!);
  click(one("[data-quran-open-settings]")!);
};
const waitForPanelPage = (page: number) => vi.waitFor(() => expect(one("[data-pt-page]")?.dataset.ptPage).toBe(String(page)));
const turnOn = async () => {
  openSettings();
  click(one("[data-quran-page-tafsir]")!);
  click(one("[data-quran-panel]")!); // the backdrop closes the settings
  click(one("[data-quran-swipe]")!); // and the controls are hidden again
  await settle();
  await settle();
};
const nextPage = async () => {
  act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
  await settle();
  await settle();
};
/** The panel's items as "s:a,a" and the verses they cover, in order. */
const items = () => all("[data-pt-item]").map((el) => el.dataset.ptItem!);
const coveredVerses = () => items().flatMap((k) => {
  const [s, ayahs] = k.split(":");
  return ayahs.split(",").map((a) => `${s}:${a}`);
});
const expectPage = async (page: number) => {
  await waitForPanelPage(page);
  expect(coveredVerses()).toEqual(pageVerses(page).map(([s, a]) => `${s}:${a}`));
  for (const el of all("[data-pt-item]")) {
    const [s, ayahs] = el.dataset.ptItem!.split(":");
    const text = el.querySelector("[data-pt-text]")!.textContent;
    // The stored text exactly: with the Complex's font its own bracket glyphs, without it the standard
    // ornate brackets (the booklet's own rule, lib/muyassarTafsir.ts muyassarTextOutsideApp).
    const own = shown(Number(s), Number(ayahs.split(",")[0]));
    expect([own, own.replace(/ﵡ/g, "﴿").replace(/ﵠ/g, "﴾")]).toContain(text);
  }
};

describe("the page's Tafsir in the reader's side panel", () => {
  it("is off by default and offered in the settings; on, it floats over the page, which keeps its size and place", async () => {
    await open();
    expect(pageShown()).toBe("22");
    const before = sheetWidth();
    expect(one("[data-wm-float]")).toBeNull();
    openSettings();
    expect(one("[data-quran-page-tafsir]")!.getAttribute("aria-checked")).toBe("false");
    click(one("[data-quran-page-tafsir]")!);
    expect(localStorage.getItem("dithar:quran:page-tafsir:v1")).toBe("1");
    click(one("[data-quran-panel]")!);
    click(one("[data-quran-swipe]")!);
    await settle();
    const float = one("[data-wm-float]")!;
    expect(float.dataset.side).toBe("left");
    expect(float.closest("[data-quran-leaf]")).toBeNull();
    expect(sheetWidth()).toBe(before);
    expect(float.getAttribute("aria-label")).toBe("التفسير الميسّر");
    expect(one("[data-wm-margin]")).toBeNull();
    expect(one("[data-wm-mark]")).toBeNull();
  });

  it("lists every verse of the page, in order, each under its number with its whole stored Tafsir — no tap needed", async () => {
    await open();
    await turnOn();
    await expectPage(22);
    const first = all("[data-pt-item]")[0];
    expect(first.querySelector("[data-pt-ref]")!.textContent).toBe("الآية ١٤٢");
    expect(one("[data-pt-surah]")!.textContent).toBe("سورة البقرة");
    expect(one("[data-wm-source]")!.textContent).toContain("التفسير الميسّر");
  });

  it("follows the page as it turns, back to the top of the new page's list", async () => {
    await open();
    await turnOn();
    await expectPage(22);
    const list = one("[data-wm-float-scroll]")!;
    list.scrollTop = 200;
    act(() => void list.dispatchEvent(new Event("scroll")));
    await nextPage();
    expect(pageShown()).toBe("23");
    await expectPage(23);
    expect(one("[data-wm-float-scroll]")!.scrollTop).toBe(0);
    // And back.
    act(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    await settle();
    await expectPage(22);
  });

  it("the first page, al-Fatiha's seven verses", async () => {
    await open({ surah: 1, ayah: 1 });
    await turnOn();
    await expectPage(1);
    expect(items()).toEqual(["1:1", "1:2", "1:3", "1:4", "1:5", "1:6", "1:7"]);
  });

  it("a page of many verses that also begins a new surah (page 106), with each surah named where it starts", async () => {
    await open({ surah: 5, ayah: 1 });
    expect(pageShown()).toBe("106");
    await turnOn();
    await expectPage(106);
    expect(all("[data-pt-surah]").map((el) => el.dataset.ptSurah)).toEqual(["4", "5"]);
  });

  it("verses the source explains together (28:33–34, page 389) appear once, under both numbers", async () => {
    await open({ surah: 28, ayah: 33 });
    await turnOn();
    await expectPage(389);
    const joint = one("[data-pt-item='28:33,34']")!;
    expect(joint.querySelector("[data-pt-ref]")!.textContent).toBe("الآيتان ٣٣ و٣٤");
    expect(items().filter((k) => k.includes("33") || k.includes("34"))).toEqual(["28:33,34"]);
  });

  it("the last page, 604", async () => {
    await open({ surah: 114, ayah: 1 });
    expect(pageShown()).toBe("604");
    await turnOn();
    await expectPage(604);
    expect(all("[data-pt-surah]").map((el) => el.dataset.ptSurah)).toEqual(["112", "113", "114"]);
  });

  it("closes with the ×, leaving the page unobstructed, and reopens from its floating button — the feature stays on", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    const before = sheetWidth();
    click(one("[data-wm-close]")!);
    expect(one("[data-wm-float]")).toBeNull();
    expect(sheetWidth()).toBe(before);
    expect(one("[data-quran-page-tafsir-toggle]")!.dataset.quranPageTafsirToggle).toBe("on");
    click(one("[data-wm-icon]")!);
    expect(one("[data-wm-float]")).not.toBeNull();
  });

  it("closed, leaves only the small book icon, which reopens the list where it was scrolled to", async () => {
    const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top, toJSON() {} }) as DOMRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.hasAttribute("data-quran-swipe")) return rect(0, 0, 390, 844);
      if (this.hasAttribute("data-quran-sheet")) return rect(7, 100, 383, 709);
      if (this.hasAttribute("data-quran-folio")) return rect(7, 709, 383, 739);
      return rect(0, 0, 0, 0);
    });
    await open();
    await turnOn();
    await waitForPanelPage(22);
    const list = one("[data-wm-float-scroll]")!;
    list.scrollTop = 120;
    act(() => void list.dispatchEvent(new Event("scroll")));
    click(one("[data-wm-close]")!);
    const icon = one("[data-wm-icon]")!;
    expect(icon.getAttribute("aria-label")).toBe("عرض تفسير الصفحة");
    expect(parseFloat(icon.style.top) + 28).toBeLessThanOrEqual(100);
    click(icon);
    expect(one("[data-wm-icon]")).toBeNull();
    expect(one("[data-wm-float-scroll]")!.scrollTop).toBe(120);
  });

  // 2026-12-07: the round book button can be dragged anywhere on the screen; a tap still opens the Tafsir.
  it("the book button drags freely, is remembered, settles off the page, and a tap (or a tiny wobble) still opens it", async () => {
    const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top, toJSON() {} }) as DOMRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.hasAttribute("data-quran-swipe")) return rect(0, 0, 390, 844);
      if (this.hasAttribute("data-quran-sheet")) return rect(7, 100, 383, 709);
      if (this.hasAttribute("data-quran-folio")) return rect(7, 709, 383, 739);
      return rect(0, 0, 0, 0);
    });
    const pointer = (el: HTMLElement, type: string, x: number, y: number) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      Object.defineProperties(e, { pointerId: { value: 7 }, pointerType: { value: "touch" } });
      act(() => void el.dispatchEvent(e));
    };
    const dragBy = (el: HTMLElement, dx: number, dy: number) => {
      pointer(el, "pointerdown", 50, 50);
      pointer(el, "pointermove", 50 + dx / 2, 50 + dy / 2);
      pointer(el, "pointermove", 50 + dx, 50 + dy);
      pointer(el, "pointerup", 50 + dx, 50 + dy);
      click(el); // the click a finger lifting sends
    };
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!);
    let icon = one("[data-wm-icon]")!;
    const start = { left: parseFloat(icon.style.left), top: parseFloat(icon.style.top) };

    // A drag to the empty room under the page: moves it there, and opens nothing.
    dragBy(icon, 200, 760 - start.top);
    expect(one("[data-wm-float]")).toBeNull();
    icon = one("[data-wm-icon]")!;
    expect(parseFloat(icon.style.left)).toBe(start.left + 200);
    expect(parseFloat(icon.style.top)).toBe(760);
    expect(JSON.parse(localStorage.getItem("dithar:quran:page-tafsir:icon-place:v1")!)).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });

    // Dropped on the verses: it settles just clear of the page instead.
    dragBy(icon, 0, 400 - 760);
    icon = one("[data-wm-icon]")!;
    const top = parseFloat(icon.style.top);
    expect(top + 34 <= 100 || top >= 709).toBe(true);

    // Never off the screen.
    dragBy(icon, -1000, 2000);
    icon = one("[data-wm-icon]")!;
    expect(parseFloat(icon.style.left)).toBe(0);
    expect(parseFloat(icon.style.top)).toBe(844 - 34);

    // A wobble under the drag threshold is a tap: it opens the Tafsir.
    pointer(icon, "pointerdown", 50, 50);
    pointer(icon, "pointermove", 53, 52);
    pointer(icon, "pointerup", 53, 52);
    click(icon);
    expect(one("[data-wm-float]")).not.toBeNull();

    // Closed again (and after the reader reopens): it comes back where it was left.
    click(one("[data-wm-close]")!);
    icon = one("[data-wm-icon]")!;
    expect(parseFloat(icon.style.left)).toBe(0);
    expect(parseFloat(icon.style.top)).toBe(844 - 34);
  });

  it("the book button moves with the arrow keys, and Enter still opens it", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!);
    const icon = one("[data-wm-icon]")!;
    const page = one("[data-quran-mushaf-page]")!.dataset.quranMushafPage;
    expect(page).toBe("22");
    act(() => void icon.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true })));
    // The arrow moved the button (and remembered it), not the page.
    expect(one("[data-quran-mushaf-page]")!.dataset.quranMushafPage).toBe(page);
    expect(localStorage.getItem("dithar:quran:page-tafsir:icon-place:v1")).not.toBeNull();
    click(one("[data-wm-icon]")!);
    expect(one("[data-wm-float]")).not.toBeNull();
  });

  it("the book button: 34 px with a 44 px tap ring beside the page, never over it — and its earlier 28 px where only that fits in its place", async () => {
    const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top, toJSON() {} }) as DOMRect;
    let pageTop = 100;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.hasAttribute("data-quran-swipe")) return rect(0, 0, 390, 844);
      if (this.hasAttribute("data-quran-sheet")) return rect(7, pageTop, 383, 709);
      if (this.hasAttribute("data-quran-folio")) return rect(7, 709, 383, 739);
      return rect(0, 0, 0, 0);
    });
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!);
    let icon = one("[data-wm-icon]")!;
    expect(icon.style.width).toBe("34px");
    expect(icon.classList.contains("dithar-wm-icon--tight")).toBe(false);
    expect(icon.querySelector("svg")!.getAttribute("width")).toBe("16");
    // Its whole 44 px tap ring (5 px around it) stays above the page.
    expect(parseFloat(icon.style.top) + 34 + 5).toBeLessThanOrEqual(pageTop);
    // A tap on it still opens the Tafsir.
    click(icon);
    expect(one("[data-wm-float]")).not.toBeNull();
    // Very little room above the page (a short screen): the 34 px icon doesn't fit there, so the earlier
    // 28 px one stays in its place rather than the larger one moving elsewhere.
    pageTop = 41;
    click(one("[data-wm-close]")!);
    icon = one("[data-wm-icon]")!;
    expect(icon.style.width).toBe("28px");
    expect(icon.classList.contains("dithar-wm-icon--tight")).toBe(true);
    expect(parseFloat(icon.style.top) + 28).toBeLessThanOrEqual(pageTop);
  });

  it("closed, always keeps the small reopen button — even where no spot beside the page is free — and closing never turns the feature off", async () => {
    // jsdom lays nothing out, so no spot beside the page is found: the button falls back to the panel's own area.
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!);
    expect(one("[data-wm-float]")).toBeNull();
    const icon = one("[data-wm-icon]")!;
    expect(icon).not.toBeNull();
    expect(icon.style.left).toBe("10px");
    // The saved preference is untouched by the ×.
    expect(localStorage.getItem("dithar:quran:page-tafsir:v1")).toBe("1");
    openSettings();
    expect(one("[data-quran-page-tafsir]")!.getAttribute("aria-checked")).toBe("true");
    click(one("[data-quran-panel]")!);
    click(one("[data-quran-swipe]")!);
    // Still closed while reading on: turning the page keeps it closed, with the button there.
    await nextPage();
    expect(one("[data-wm-float]")).toBeNull();
    click(one("[data-wm-icon]")!);
    await waitForPanelPage(23);
    expect(one("[data-wm-icon]")).toBeNull();
  });

  const restart = async () => {
    act(() => root!.unmount());
    root = null;
    resetPageTafsirCacheForTesting();
    await open();
  };
  const ENABLED = "dithar:quran:page-tafsir:v1";
  const PANEL_OPEN = "dithar:quran:page-tafsir:panel-open:v1";

  it("keeps two separate saved states: the feature's setting, and the panel expanded or collapsed", async () => {
    await open();
    expect(localStorage.getItem(ENABLED)).toBeNull();
    expect(localStorage.getItem(PANEL_OPEN)).toBeNull();
    await turnOn();
    await waitForPanelPage(22);
    expect(localStorage.getItem(ENABLED)).toBe("1");
    expect(localStorage.getItem(PANEL_OPEN)).toBe("1");
    click(one("[data-wm-close]")!);
    expect(localStorage.getItem(PANEL_OPEN)).toBe("0");
    expect(localStorage.getItem(ENABLED)).toBe("1"); // collapsing never turns the feature off
    click(one("[data-wm-icon]")!);
    expect(localStorage.getItem(PANEL_OPEN)).toBe("1");
    expect(localStorage.getItem(ENABLED)).toBe("1");
  });

  it("collapsed stays collapsed across a restart (only the reopen button), and expands again from that button", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!);
    await restart();
    expect(one("[data-wm-float]")).toBeNull();
    expect(one("[data-wm-icon]")).not.toBeNull();
    // Collapsed through page turns too.
    await nextPage();
    expect(pageShown()).toBe("23");
    expect(one("[data-wm-float]")).toBeNull();
    expect(one("[data-wm-icon]")).not.toBeNull();
    click(one("[data-wm-icon]")!);
    await waitForPanelPage(23);
    expect(one("[data-wm-icon]")).toBeNull();
    // Expanded stays expanded across a restart (the test reopens the reader at 2:142, page 22).
    await restart();
    await waitForPanelPage(22);
    expect(one("[data-wm-float]")).not.toBeNull();
    expect(one("[data-wm-icon]")).toBeNull();
  });

  it("turned off, shows neither the panel nor the button — whether it was expanded or collapsed — before and after a restart", async () => {
    for (const collapsed of [false, true]) {
      localStorage.clear();
      await open();
      await turnOn();
      await waitForPanelPage(22);
      if (collapsed) click(one("[data-wm-close]")!);
      openSettings();
      click(one("[data-quran-page-tafsir]")!);
      expect(localStorage.getItem(ENABLED)).toBe("0");
      click(one("[data-quran-panel]")!);
      click(one("[data-quran-swipe]")!);
      expect(one("[data-wm-float]")).toBeNull();
      expect(one("[data-wm-icon]")).toBeNull();
      expect(one("[data-quran-page-tafsir-toggle]")!.dataset.quranPageTafsirToggle).toBe("off"); // the toolbar's book shows it off
      await nextPage();
      expect(one("[data-wm-float]")).toBeNull();
      expect(one("[data-wm-icon]")).toBeNull();
      await restart();
      expect(one("[data-wm-float]")).toBeNull();
      expect(one("[data-wm-icon]")).toBeNull();
      act(() => root!.unmount());
      root = null;
    }
  });

  it("off with a saved collapsed or expanded state from before still shows nothing; turning it on again expands it", async () => {
    localStorage.setItem(ENABLED, "0");
    localStorage.setItem(PANEL_OPEN, "0");
    await open();
    expect(one("[data-wm-float]")).toBeNull();
    expect(one("[data-wm-icon]")).toBeNull();
    await turnOn();
    await waitForPanelPage(22);
    expect(one("[data-wm-float]")).not.toBeNull();
    expect(localStorage.getItem(PANEL_OPEN)).toBe("1");
  });

  it("keeps the handle (width kept after closing) and the see-through hold", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    const float = () => one("[data-wm-float]")!;
    expect(float().dataset.width).toBe("medium");
    act(() => void one("[data-wm-grip]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
    expect(float().dataset.width).toBe("wide");
    expect(pageShown()).toBe("22");
    click(one("[data-wm-close]")!);
    click(one("[data-wm-icon]")!);
    expect(float().dataset.width).toBe("wide");
    vi.useFakeTimers();
    try {
      const head = one("[data-wm-hold]")!;
      act(() => void head.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10, button: 0 })));
      act(() => void vi.advanceTimersByTime(400));
      expect(float().classList.contains("is-peeking")).toBe(true);
      act(() => void head.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 10, clientY: 10, button: 0 })));
      expect(float().classList.contains("is-peeking")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves a verse's long press as it was: Share and its own Tafsir booklet, with the panel open", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    act(() => void container.querySelector("[data-verse='2:143']")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
    await vi.waitFor(() => expect(one("[data-quran-select-share]")).not.toBeNull(), { timeout: 8000 });
    expect(one("[data-quran-selection]")!.dataset.quranSelection).toBe("2:143");
    // The panel still shows the whole page, untouched by the selection.
    expect(coveredVerses()).toEqual(pageVerses(22).map(([s, a]) => `${s}:${a}`));
    // The verse's own Tafsir opens over the page as before, and closes back to the same selection.
    click(one("[data-quran-select-tafsir]")!);
    await vi.waitFor(() => expect(one("[data-verse-tafsir]")).not.toBeNull(), { timeout: 15000 });
    expect(one("[data-verse-tafsir]")!.getAttribute("data-verse-tafsir")).toBe("2:143");
    click(one("[data-tafsir-back]")!);
    expect(one("[data-verse-tafsir]")).toBeNull();
    expect(one("[data-quran-selection]")!.dataset.quranSelection).toBe("2:143");
  });

  it("in English: the same Arabic Tafsir, with the reader's own labels", async () => {
    localStorage.setItem("dithar:appearance:language:v1", "en");
    await open({ surah: 1, ayah: 1 });
    await turnOn();
    await waitForPanelPage(1);
    expect(one("[data-wm-float]")!.getAttribute("aria-label")).toBe("al-Tafsir al-Muyassar");
    expect(all("[data-pt-ref]")[0].textContent).toBe("Verse 1");
    expect(one("[data-pt-text]")!.getAttribute("lang")).toBe("ar");
  });
});

describe("the choice of Tafsir in the page panel, and the panel level with the page", () => {
  const SAADI = import.meta.glob<{ ayat: { ayah: number; text: string }[] }>("../data/tafsir/saadi-itqan/surah-*.json", { eager: true, import: "default" });
  const saadiStored = (surah: number, ayah: number) => SAADI[`../data/tafsir/saadi-itqan/surah-${surah}.json`].ayat.find((a) => a.ayah === ayah)!.text;
  const BOOK = "dithar:quran:page-tafsir:book:v1";
  const title = () => one("[data-wm-float] .dithar-wm-float-title")!.textContent;
  const option = (k: string) => one(`[data-pt-book-option='${k}']`)!;

  it("shows al-Muyassar by default, names it in the header, and switches to al-Sa'di without closing or leaving the page", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    expect(one("[data-pt-book]")!.dataset.ptBook).toBe("muyassar");
    expect(title()).toBe("التفسير الميسّر");
    expect(option("muyassar").getAttribute("aria-checked")).toBe("true");
    click(option("saadi"));
    await vi.waitFor(() => expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi"));
    expect(title()).toBe("تفسير السعدي");
    expect(option("saadi").getAttribute("aria-checked")).toBe("true");
    expect(localStorage.getItem(BOOK)).toBe("saadi");
    // Same page, panel still open, every verse once, only al-Sa'di shown.
    expect(pageShown()).toBe("22");
    expect(coveredVerses()).toEqual(pageVerses(22).map(([s, a]) => `${s}:${a}`));
    expect(one("[data-wm-source]")!.textContent).toContain("السعدي");
    expect(one("[data-wm-source]")!.textContent).not.toContain("الميسّر");
    // Each verse's text is that verse's own stored al-Sa'di (its first words, as stored).
    for (const el of all("[data-pt-item]")) {
      const [s, a] = el.dataset.ptItem!.split(":").map((x) => Number(x.split(",")[0]));
      const firstWords = saadiStored(s, a).split("¬")[0].split("\n")[0].slice(0, 30);
      expect(el.querySelector("[data-pt-text]")!.textContent).toContain(firstWords);
    }
    // And back.
    click(option("muyassar"));
    await vi.waitFor(() => expect(one("[data-pt-book]")!.dataset.ptBook).toBe("muyassar"));
    expect(pageShown()).toBe("22");
  });

  it("al-Sa'di follows the page and shows a page with several surahs, each named", async () => {
    localStorage.setItem(BOOK, "saadi");
    await open({ surah: 5, ayah: 1 });
    await turnOn();
    await waitForPanelPage(106);
    expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi");
    expect(all("[data-pt-surah]").map((el) => el.dataset.ptSurah)).toEqual(["4", "5"]);
    await nextPage();
    await waitForPanelPage(107);
    expect(coveredVerses()).toEqual(pageVerses(107).map(([s, a]) => `${s}:${a}`));
    expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi");
  });

  it("remembers the chosen book across a restart", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(option("saadi"));
    await vi.waitFor(() => expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi"));
    act(() => root!.unmount());
    root = null;
    resetPageTafsirCacheForTesting();
    await open();
    await vi.waitFor(() => expect(one("[data-pt-book]")?.dataset.ptBook).toBe("saadi"));
    expect(title()).toBe("تفسير السعدي");
  });

  it("runs from the page's top edge to its bottom edge — and keeps to the visible part of a taller, scrolling page", async () => {
    const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top, toJSON() {} }) as DOMRect;
    let sheet = rect(7, 100, 383, 709);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.hasAttribute("data-quran-swipe")) return rect(0, 0, 390, 844);
      if (this.hasAttribute("data-quran-sheet")) return sheet;
      if (this.hasAttribute("data-quran-folio")) return rect(7, 709, 383, 739);
      return rect(0, 0, 0, 0);
    });
    await open();
    await turnOn();
    await waitForPanelPage(22);
    const float = () => one("[data-wm-float]")!;
    expect(float().hasAttribute("data-aligned")).toBe(true);
    expect(float().style.top).toBe("100px");
    expect(float().style.height).toBe("609px");
    // A page taller than the screen, scrolled (landscape or zoomed): the panel spans what is on screen.
    sheet = rect(7, -300, 383, 1500);
    act(() => void one("[data-quran-area]")!.dispatchEvent(new Event("scroll")));
    await act(async () => void (await new Promise((r) => requestAnimationFrame(() => r(null)))));
    expect(float().style.top).toBe("0px");
    expect(float().style.height).toBe("844px");
    // The page turns: still level with it.
    sheet = rect(7, 120, 383, 690);
    await nextPage();
    await waitForPanelPage(23);
    expect(float().style.top).toBe("120px");
    expect(float().style.height).toBe("570px");
  });
});

describe("al-Muyassar's verse heading and the panel's text size", () => {
  const KFGQPC = kfgqpcHafs as unknown as [number, number, number, string][];
  /** The Complex's text of a verse, as the Mushaf data has it (words, then its verse-number glyph). */
  const mushafText = (s: number, a: number) => KFGQPC.find(([ss, aa]) => ss === s && aa === a)![3];
  const FONT = "dithar:quran:page-tafsir:font:v1";
  const scaleOf = () => one("[data-pt-book]")!.style.getPropertyValue("--pt-scale");

  it("shows each verse, complete with its number, before its al-Muyassar Tafsir — from the Mushaf's own text", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    await vi.waitFor(() => expect(all("[data-pt-verse]")).toHaveLength(all("[data-pt-item]").length));
    for (const el of all("[data-pt-item]")) {
      const [s, a] = el.dataset.ptItem!.split(":").map((x) => Number(x.split(",")[0]));
      const heading = el.querySelector("[data-pt-verse]")!;
      // Before the Tafsir, in the heading's place.
      expect(heading.compareDocumentPosition(el.querySelector("[data-pt-text]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(heading.classList.contains("dithar-pt-saadi-heading")).toBe(true);
      // The verse's words and its number glyph, exactly as the Mushaf data has them (only spacing between).
      expect(heading.textContent!.replace(/\s+/g, " ").trim()).toBe(mushafText(s, a).replace(/\s+/g, " ").trim());
    }
  });

  it("puts both verses in the heading where the source explains two together (28:33–34)", async () => {
    await open({ surah: 28, ayah: 33 });
    await turnOn();
    await waitForPanelPage(389);
    await vi.waitFor(() => expect(one("[data-pt-verse='28:33,34']")).not.toBeNull());
    const text = one("[data-pt-verse='28:33,34']")!.textContent!.replace(/\s+/g, " ").trim();
    expect(text).toBe(`${mushafText(28, 33)} ${mushafText(28, 34)}`.replace(/\s+/g, " ").trim());
  });

  it("leaves al-Sa'di as it was: its own printed heading, no heading added", async () => {
    localStorage.setItem("dithar:quran:page-tafsir:book:v1", "saadi");
    await open();
    await turnOn();
    await waitForPanelPage(22);
    expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi");
    expect(all("[data-pt-verse]")).toHaveLength(0);
    expect(all("[data-pt-paragraph]").length).toBeGreaterThan(0);
  });

  it("− / reset / + change the verses' and Tafsir's size within limits, for both books, kept after a restart, apart from the Mushaf's zoom", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    const sheet = sheetWidth();
    const zoomBefore = localStorage.getItem("dithar:quran:zoom:v1");
    const larger = () => one("[data-pt-font-larger]")!;
    const smaller = () => one("[data-pt-font-smaller]")!;
    const reset = () => one("[data-pt-font-reset]")!;
    expect(scaleOf()).toBe("1");
    expect((reset() as HTMLButtonElement).disabled).toBe(true);
    click(larger());
    expect(scaleOf()).toBe("1.15");
    expect(localStorage.getItem(FONT)).toBe("1.15");
    for (let i = 0; i < 10; i++) click(larger());
    expect(scaleOf()).toBe("1.75"); // the largest
    expect((larger() as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 10; i++) click(smaller());
    expect(scaleOf()).toBe("0.85"); // the smallest
    expect((smaller() as HTMLButtonElement).disabled).toBe(true);
    click(reset());
    expect(scaleOf()).toBe("1");
    click(larger());
    click(larger());
    expect(scaleOf()).toBe("1.3");
    // The Mushaf page and its zoom are untouched; the panel keeps its width.
    expect(sheetWidth()).toBe(sheet);
    expect(localStorage.getItem("dithar:quran:zoom:v1")).toBe(zoomBefore);
    expect(one("[data-wm-float]")!.dataset.width).toBe("medium");
    // The same size for al-Sa'di.
    click(one("[data-pt-book-option='saadi']")!);
    await vi.waitFor(() => expect(one("[data-pt-book]")!.dataset.ptBook).toBe("saadi"));
    expect(scaleOf()).toBe("1.3");
    // Kept after a restart.
    act(() => root!.unmount());
    root = null;
    resetPageTafsirCacheForTesting();
    await open();
    await vi.waitFor(() => expect(one("[data-pt-book]")).not.toBeNull());
    expect(scaleOf()).toBe("1.3");
    expect(one("[data-pt-font]")!.dataset.ptFont).toBe("1.3");
  });
});

describe("the quick toolbar's Tafsir book and page-turn sound", () => {
  const ENABLED = "dithar:quran:page-tafsir:v1";
  const PANEL_OPEN = "dithar:quran:page-tafsir:panel-open:v1";
  const SOUND = "dithar:quran:turn-sound:v1";
  const showToolbar = () => click(one("[data-quran-swipe]")!);
  const book = () => one("[data-quran-page-tafsir-toggle]")!;
  const sound = () => one("[data-quran-quick-turn-sound]")!;
  const settingsSwitch = (sel: string) => {
    click(one("[data-quran-open-settings]")!);
    const v = one(sel)!.getAttribute("aria-checked");
    click(one("[data-quran-panel]")!);
    return v;
  };
  const restart = async () => {
    act(() => root!.unmount());
    root = null;
    resetPageTafsirCacheForTesting();
    await open();
  };

  it("the book sits between search and landscape, always shown, and turns the side Tafsir on and off, in step with the settings", async () => {
    await open();
    showToolbar();
    const tools = all("[data-quran-tools] button").map((b) => [...b.attributes].find((a) => a.name.startsWith("data-quran-"))?.name);
    expect(tools.indexOf("data-quran-page-tafsir-toggle")).toBe(tools.indexOf("data-quran-open-search") + 1);
    expect(tools.indexOf("data-quran-quick-orientation")).toBeGreaterThan(tools.indexOf("data-quran-page-tafsir-toggle"));
    // Off at first: shown as off, nothing of the panel.
    expect(book().dataset.quranPageTafsirToggle).toBe("off");
    expect(book().getAttribute("aria-pressed")).toBe("false");
    click(book());
    await settle();
    expect(book().dataset.quranPageTafsirToggle).toBe("on");
    expect(book().getAttribute("aria-pressed")).toBe("true");
    expect(localStorage.getItem(ENABLED)).toBe("1");
    expect(settingsSwitch("[data-quran-page-tafsir]")).toBe("true");
    showToolbar(); // hide the controls: the panel shows
    await waitForPanelPage(22);
    // Off from the book: panel and reopen button gone; the settings agree.
    showToolbar();
    click(book());
    expect(localStorage.getItem(ENABLED)).toBe("0");
    expect(one("[data-wm-float]")).toBeNull();
    expect(one("[data-wm-icon]")).toBeNull();
    expect(settingsSwitch("[data-quran-page-tafsir]")).toBe("false");
    // Turned on in the settings: the book shows it on.
    click(one("[data-quran-open-settings]")!);
    click(one("[data-quran-page-tafsir]")!);
    click(one("[data-quran-panel]")!);
    showToolbar();
    expect(book().dataset.quranPageTafsirToggle).toBe("on");
  });

  it("turned on from the book, the panel comes back as it was left: collapsed stays collapsed (only its button), expanded stays expanded", async () => {
    await open();
    await turnOn();
    await waitForPanelPage(22);
    click(one("[data-wm-close]")!); // the × only collapses it
    expect(localStorage.getItem(ENABLED)).toBe("1");
    expect(localStorage.getItem(PANEL_OPEN)).toBe("0");
    showToolbar();
    click(book()); // off
    click(book()); // on again
    showToolbar();
    expect(one("[data-wm-float]")).toBeNull();
    expect(one("[data-wm-icon]")).not.toBeNull();
    click(one("[data-wm-icon]")!);
    expect(one("[data-wm-float]")).not.toBeNull();
    showToolbar();
    click(book());
    click(book());
    showToolbar();
    expect(one("[data-wm-float]")).not.toBeNull();
  });

  it("the sound toggle shows on or muted, shares the settings' switch both ways, and is kept after a restart", async () => {
    await open();
    showToolbar();
    expect(sound().dataset.quranQuickTurnSound).toBe("on"); // on by default, as before
    click(sound());
    expect(sound().dataset.quranQuickTurnSound).toBe("off");
    expect(sound().getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem(SOUND)).toBe("false");
    expect(settingsSwitch("[data-quran-turn-sound]")).toBe("false");
    // Changed in the settings: the toolbar follows.
    click(one("[data-quran-open-settings]")!);
    click(one("[data-quran-turn-sound]")!);
    click(one("[data-quran-panel]")!);
    showToolbar();
    expect(sound().dataset.quranQuickTurnSound).toBe("on");
    click(sound()); // muted again
    await restart();
    showToolbar();
    expect(sound().dataset.quranQuickTurnSound).toBe("off");
    expect(settingsSwitch("[data-quran-turn-sound]")).toBe("false");
  });

  it("both are kept after a restart, and the Surah name's arrow still opens the navigation", async () => {
    await open();
    showToolbar();
    click(book());
    click(sound());
    await restart();
    showToolbar();
    expect(book().dataset.quranPageTafsirToggle).toBe("on");
    expect(sound().dataset.quranQuickTurnSound).toBe("off");
    click(one("[data-quran-open-goto]")!);
    expect(one("[data-quran-panel]")!.dataset.quranPanel).toBe("goto");
    click(one("[data-quran-panel]")!);
    showToolbar();
    expect(one("[data-quran-tools]")).not.toBeNull();
  });
});
