// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { basairLabels } from "../data/basairLabels";
import { composeShareText } from "./shareContent";
import { bookShareContent } from "./tafsirBooks";
import { DEFAULT_TAFSIR_MODE, loadTafsirMode, saveTafsirMode } from "./tafsirMode";
import { getSaadiVerse } from "./saadiTafsir";
import { saadiTextForSharing } from "./tafsirShare";

const t = basairLabels.ar;

describe("the choice of Tafsir", () => {
  beforeEach(() => localStorage.clear());

  it("is al-Sa'di until chosen otherwise, and is remembered", () => {
    expect(DEFAULT_TAFSIR_MODE).toBe("saadi");
    expect(loadTafsirMode()).toBe("saadi");
    saveTafsirMode("both");
    expect(loadTafsirMode()).toBe("both");
    saveTafsirMode("muyassar");
    expect(loadTafsirMode()).toBe("muyassar");
  });

  it("falls back to al-Sa'di on an unreadable value", () => {
    localStorage.setItem("dithar:tafsir:mode:v1", '"tabari"');
    expect(loadTafsirMode()).toBe("saadi");
    localStorage.setItem("dithar:tafsir:mode:v1", "{");
    expect(loadTafsirMode()).toBe("saadi");
  });
});

describe("sharing one book at a time", () => {
  it("shares al-Sa'di exactly as before: its own text, name and source, nothing of al-Muyassar", async () => {
    const content = (await bookShareContent("saadi", 2, 255, t, "سورة البقرة · الآية ٢٥٥"))!;
    const v = await getSaadiVerse(2, 255);
    expect(content.sections).toHaveLength(1);
    expect(content.sections![0].label).toBe("تفسير السعدي");
    expect(content.sections![0].source).toBe(`${t.saadiBook} — ${t.saadiAuthor}`);
    expect(content.sections![0].text).toBe(v.status === "found" ? saadiTextForSharing(v.parsed) : "");
    expect(composeShareText(content, "ar")).not.toContain("الميسّر");
  });

  it("shares al-Muyassar under its own name and the Complex's name, with drawable brackets", async () => {
    const content = (await bookShareContent("muyassar", 1, 1, t, "سورة الفاتحة · الآية ١"))!;
    expect(content.sections).toHaveLength(1);
    const [section] = content.sections!;
    expect(section.label).toBe("التفسير الميسّر");
    expect(section.source).toContain("مجمع الملك فهد لطباعة المصحف الشريف");
    expect(section.text.startsWith("[1] ")).toBe(true);
    expect(section.text).not.toMatch(/[ﵠﵡ]/);
    expect(section.text).toContain("﴿");
    const text = composeShareText(content, "ar");
    expect(text).not.toContain("السعدي");
  });

  it("gives nothing for a verse that doesn't exist", async () => {
    expect(await bookShareContent("muyassar", 1, 8, t, "")).toBeNull();
  });
});
