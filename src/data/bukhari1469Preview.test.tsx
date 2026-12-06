// @vitest-environment jsdom
// Bukhari 1469: its whole narration (context restored 2026-11-27) is longer than the widget draws, and its
// opening alone doesn't reach the Prophet's words, so the widget shows pieces of the text taken verbatim
// and in order, each cut marked «…». A tap on the widget opens the whole hadith with its source and grade.
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ENRICHED_HADITHS } from "./widgetContent";
import { findReminderItem, reminderRotationPool } from "../lib/reminderContent";
import { isWidgetItem, widgetTextProblem, WIDGET_MAX_TEXT_CHARS } from "../lib/widgetFeed";
import { nativeReminderItem } from "../lib/remindersSync";
import { resolveOpenedReminder } from "../lib/reminderOpen";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { SpiritualReminderView } from "../components/SpiritualReminderView";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = "hadith:bukhari-1469";
const data = ENRICHED_HADITHS.find((h) => h.id === "bukhari-1469")!;
const preview = data.widgetPreviewAr!;

describe("Bukhari 1469 on the widget", () => {
  it("has a preview: short enough to draw, and drawable", () => {
    expect(preview).toBeTruthy();
    expect(data.textAr.length).toBeGreaterThan(WIDGET_MAX_TEXT_CHARS);
    expect(preview.length).toBeLessThanOrEqual(WIDGET_MAX_TEXT_CHARS);
    expect(widgetTextProblem(preview)).toBeNull();
  });

  it("the preview is the text's own words: each piece verbatim and in order, every cut marked «…»", () => {
    const pieces = preview.split("…").map((p) => p.trim()).filter(Boolean);
    expect(pieces.length).toBeGreaterThan(1);
    let from = 0;
    for (const piece of pieces) {
      const at = data.textAr.indexOf(piece, from);
      expect(at, piece).toBeGreaterThanOrEqual(from);
      from = at + piece.length;
    }
    // It names the narrator and the Prophet ﷺ, and ends where the hadith ends.
    expect(preview.startsWith("عن أبي سعيد الخدري")).toBe(true);
    expect(preview).toContain("رسول الله صلى الله عليه وسلم");
    expect(data.textAr.endsWith(pieces[pieces.length - 1])).toBe(true);
    // Nothing of the preview is outside the text, apart from the cut marks and spaces.
    let rest = preview;
    for (const piece of pieces) rest = rest.replace(piece, "");
    expect(rest.replace(/[\s…]/g, "")).toBe("");
  });

  it("keeps its place in the widget's rotation", () => {
    const item = findReminderItem(ID)!;
    expect(reminderRotationPool().some((i) => i.id === ID)).toBe(true);
    expect(isWidgetItem(item, "ar")).toBe(true);
  });

  it("native: the widget is given the preview; the notification and a tap carry the whole text", () => {
    const item = findReminderItem(ID)!;
    const n = nativeReminderItem(item, "ar");
    expect(n.widget).toBe(true);
    expect(n.widgetText ?? "").not.toBe("");
    expect((n.widgetText ?? "").replace(/\s/g, "")).toBe(preview.replace(/\s/g, ""));
    expect(n.text.replace(/\s/g, "")).toBe(data.textAr.replace(/\s/g, ""));
  });

  it("a tap on the widget opens the whole hadith from the library", () => {
    const item = findReminderItem(ID)!;
    const n = nativeReminderItem(item, "ar");
    // What the widget's tap sends (RemindersScheduler.openIntent → ReminderOpen.of: the item's text, not the preview).
    const opened = resolveOpenedReminder(ID, null, { category: n.category, title: n.title, text: n.text, meaning: n.meaning, detail: "", source: n.source, commentText: null }, "ar");
    expect(opened).toMatchObject({ from: "library", item: { id: ID } });
    expect(opened!.item.textAr).toBe(data.textAr);
  });
});

describe("the hadith opened from the widget", () => {
  let root: ReturnType<typeof createRoot> | undefined;
  let container: HTMLDivElement | undefined;
  afterEach(() => {
    const r = root;
    if (r) act(() => r.unmount());
    container?.remove();
    root = undefined;
  });

  it("shows the full text, with its narrator, reference and grade, right to left", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
    container = document.createElement("div");
    document.body.appendChild(container);
    const r = createRoot(container);
    root = r;
    act(() => r.render(<LanguageProvider><SpiritualReminderView itemId={ID} onClose={() => {}} /></LanguageProvider>));
    const text = container.querySelector("[data-reminder-text]")!;
    expect(text.textContent!.replace(/\s/g, "")).toBe(data.textAr.replace(/\s/g, ""));
    expect(text.textContent).toContain("عن أبي سعيد الخدري رضي الله عنه");
    expect(text.textContent).not.toContain("…");
    const source = container.querySelector("[data-reminder-source]")!.textContent!;
    expect(source).toContain("البخاري 1469");
    expect(source).toContain(data.gradeAr);
    expect(text.closest("[dir='rtl']") ?? (text.getAttribute("dir") === "rtl" ? text : null)).not.toBeNull();
  });
});
