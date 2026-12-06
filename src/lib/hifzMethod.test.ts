// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 2: the methods' data (data/hifzMethods.ts) and the saved choice (lib/hifzMethod.ts).
import { beforeEach, describe, expect, it } from "vitest";
import { HIFZ_METHOD_IDS, hifzMethods } from "../data/hifzMethods";
import { HIFZ_METHOD_KEY, chooseHifzMethod, loadHifzMethod } from "./hifzMethod";
import { HIFZ_ONBOARDING_KEY, answerHifzQuestion, loadHifzOnboarding } from "./hifzOnboarding";

beforeEach(() => localStorage.clear());

describe("the three methods", () => {
  it("are the Five Fortresses, DITHAR's Balanced Review and DITHAR's Adaptive plan — in both languages", () => {
    expect(HIFZ_METHOD_IDS).toEqual(["five-fortresses", "balanced-review", "dithar-adaptive"]);
    expect(HIFZ_METHOD_IDS.map((id) => hifzMethods.ar[id].name)).toEqual(["الحصون الخمسة", "منهج المراجعة المتوازنة", "خطة دِثار التكيفية"]);
    for (const lang of ["ar", "en"] as const) for (const id of HIFZ_METHOD_IDS) expect(hifzMethods[lang][id].id).toBe(id);
  });

  it("the Five Fortresses keep the author's five, in his order, each with his own words and a page", () => {
    const m = hifzMethods.ar["five-fortresses"];
    expect(m.origin).toBe("scholarly");
    expect(m.byline).toBe("د. سعيد أبو العلا حمزة");
    expect(m.parts.map((p) => p.id)).toEqual(["continuous-reading", "preparation", "far-review", "near-review", "new-memorization"]);
    expect(m.parts.map((p) => p.name)).toEqual(["القراءة المستمرة والاستماع المنهجي", "التحضير", "مراجعة البعيد", "مراجعة القريب", "الحفظ الجديد"]);
    for (const p of m.parts) {
      expect(p.quotes?.length, p.id).toBeGreaterThan(0);
      for (const q of p.quotes!) {
        expect(q.page).toBeGreaterThanOrEqual(1);
        expect(q.page).toBeLessThanOrEqual(10);
      }
    }
    expect(m.source?.url).toBe("https://files.quranpedia.net/attachments/documents/BOOK_21057_1.pdf");
    // The quotes are the author's — the same in the English interface, never translated.
    expect(hifzMethods.en["five-fortresses"].parts.map((p) => p.quotes)).toEqual(m.parts.map((p) => p.quotes));
  });

  it("DITHAR's own methods say so, and name no scholar or institution", () => {
    for (const lang of ["ar", "en"] as const) {
      for (const id of ["balanced-review", "dithar-adaptive"] as const) {
        const m = hifzMethods[lang][id];
        expect(m.origin).toBe("dithar");
        expect(m.originNote).toBeTruthy();
        expect(m.source).toBeUndefined();
        expect(m.parts.every((p) => !p.quotes)).toBe(true);
      }
    }
    expect(hifzMethods.ar["balanced-review"].byline).toBe("من تصميم دِثار");
  });

  it("nothing is attributed to Kuwait's Ministry of Awqaf", () => {
    expect(JSON.stringify(hifzMethods)).not.toMatch(/الأوقاف|أوقاف|Awqaf|Kuwait|الكويت/u);
  });
});

describe("the saved choice", () => {
  it("starts with none; a choice is saved at once and survives a reload", () => {
    expect(loadHifzMethod()).toEqual({ current: null, history: [] });
    chooseHifzMethod(loadHifzMethod(), "five-fortresses", 1000);
    expect(loadHifzMethod()).toEqual({ current: "five-fortresses", history: [{ method: "five-fortresses", at: 1000 }] });
  });

  it("changing keeps every earlier choice, and never touches the Phase 1 answers", () => {
    answerHifzQuestion(loadHifzOnboarding(), "situation", "whole", 10);
    const before = localStorage.getItem(HIFZ_ONBOARDING_KEY);
    let s = chooseHifzMethod(loadHifzMethod(), "five-fortresses", 1000);
    s = chooseHifzMethod(s, "dithar-adaptive", 2000);
    s = chooseHifzMethod(s, "dithar-adaptive", 3000); // the same again: no new entry
    expect(s.current).toBe("dithar-adaptive");
    expect(loadHifzMethod().history.map((c) => c.method)).toEqual(["five-fortresses", "dithar-adaptive"]);
    expect(localStorage.getItem(HIFZ_ONBOARDING_KEY)).toBe(before);
  });

  it("damaged or unknown data: no crash, unknown methods dropped", () => {
    localStorage.setItem(HIFZ_METHOD_KEY, "{oops");
    expect(loadHifzMethod().current).toBeNull();
    localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: "kuwait", history: [{ method: "kuwait", at: 1 }, { method: "balanced-review", at: 2 }] }));
    expect(loadHifzMethod()).toEqual({ current: "balanced-review", history: [{ method: "balanced-review", at: 2 }] });
  });
});
