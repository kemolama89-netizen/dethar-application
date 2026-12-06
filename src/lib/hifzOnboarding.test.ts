// @vitest-environment jsdom
// «الحفظ والمراجعة» Phase 1: the questions asked for each situation, editing,
// and saving / resuming (lib/hifzOnboarding.ts).
import { beforeEach, describe, expect, it } from "vitest";
import { HIFZ_ONBOARDING_KEY, QUESTIONS, answerHifzQuestion, currentQuestion, hifzOnboardingStage, isValidAnswer, loadHifzOnboarding, pruneToPath, questionPath } from "./hifzOnboarding";
import type { Answers, HifzOnboardingState, QuestionId } from "./hifzOnboarding";
import { hifzLabels } from "../data/hifzLabels";

beforeEach(() => localStorage.clear());

/** Answers questions in turn, always taking `pick(question)`, and returns the questions asked. */
function walk(pick: (id: QuestionId) => Answers[QuestionId]): QuestionId[] {
  let answers: Answers = {};
  const asked: QuestionId[] = [];
  for (let q = currentQuestion(answers); q; q = currentQuestion(answers)) {
    asked.push(q);
    answers = { ...answers, [q]: pick(q) };
    if (asked.length > 20) throw new Error("no end");
  }
  return asked;
}

describe("each situation opens its own short branch", () => {
  it("the opening question and its five answers, in the user's words", () => {
    expect(hifzLabels.ar.questions.situation.title).toBe("أين أنت الآن في رحلة حفظ القرآن؟");
    expect(QUESTIONS.situation.options!.map((o) => hifzLabels.ar.questions.situation.options![o])).toEqual([
      "أبدأ من الصفر.",
      "حفظت سورًا أو أجزاء متفرقة.",
      "أحفظ عدة أجزاء.",
      "أحفظ القرآن كاملًا.",
      "كنت أحفظ وتوقفت عن المراجعة.",
    ]);
  });

  it.each([
    ["new", {}, ["situation", "reading", "startFrom", "listener"]],
    ["scattered", {}, ["situation", "holdings", "strength", "wish"]],
    ["several", { connected: "from-start" }, ["situation", "connected", "reach", "strength", "wish"]],
    ["several", { connected: "from-end" }, ["situation", "connected", "reach", "strength", "wish"]],
    ["several", { connected: "scattered" }, ["situation", "connected", "holdings", "strength", "wish"]],
    ["whole", { wholeState: "solid" }, ["situation", "wholeState", "reviewNow"]],
    ["whole", { wholeState: "some-slipped" }, ["situation", "wholeState", "reviewNow", "weakParts"]],
    ["returning", { before: "surahs" }, ["situation", "before", "lastReview", "returnWish"]],
    ["returning", { before: "some-juz" }, ["situation", "before", "lastReview", "holdings", "returnWish"]],
    ["returning", { before: "all" }, ["situation", "before", "lastReview", "returnWish"]],
  ] as const)("%s %j", (situation, choices, expected) => {
    const asked = walk((q) => {
      if (q === "situation") return situation;
      if (q in choices) return (choices as Record<string, string>)[q];
      const kind = QUESTIONS[q].kind;
      return kind === "choice" ? QUESTIONS[q].options![0] : kind === "reach" ? "unsure" : "later";
    });
    expect(asked).toEqual(expected);
  });

  it("every question has its words in Arabic and English, and every option too", () => {
    for (const lang of ["ar", "en"] as const) {
      for (const q of Object.values(QUESTIONS)) {
        expect(hifzLabels[lang].questions[q.id].title.length, `${lang} ${q.id}`).toBeGreaterThan(0);
        for (const o of q.options ?? []) expect(hifzLabels[lang].questions[q.id].options?.[o], `${lang} ${q.id}.${o}`).toBeTruthy();
      }
    }
  });

  it("never asks for an ayah: what someone holds is juz' or surahs, and «لا أذكر» / «لاحقًا» are always answers", () => {
    for (const q of Object.values(QUESTIONS)) expect(["choice", "holdings", "reach"]).toContain(q.kind);
    expect(isValidAnswer("reach", "unsure")).toBe(true);
    expect(isValidAnswer("holdings", "later")).toBe(true);
    expect(isValidAnswer("weakParts", "later")).toBe(true);
    expect(isValidAnswer("lastReview", "unsure")).toBe(true);
  });

  it("records continuous and scattered memorization apart", () => {
    expect(QUESTIONS.connected.options).toEqual(["from-start", "from-end", "scattered"]);
    expect(isValidAnswer("holdings", { juz: [1, 30], surahs: [18, 67] })).toBe(true);
    expect(isValidAnswer("holdings", { juz: [], surahs: [] })).toBe(false);
    expect(isValidAnswer("holdings", { juz: [31], surahs: [] })).toBe(false);
    expect(isValidAnswer("holdings", { juz: [], surahs: [115] })).toBe(false);
    expect(isValidAnswer("reach", 0)).toBe(false);
    expect(isValidAnswer("reach", 30)).toBe(true);
    expect(isValidAnswer("strength", "excellent")).toBe(false);
  });
});

describe("changing an answer", () => {
  it("keeps every later answer that still applies; only what depended on it is asked again", () => {
    const answers: Answers = { situation: "several", connected: "from-start", reach: 7, strength: "mixed", wish: "both" };
    expect(currentQuestion(answers)).toBeNull();
    const changed = pruneToPath({ ...answers, connected: "scattered" });
    expect(changed).toEqual({ situation: "several", connected: "scattered", strength: "mixed", wish: "both" });
    expect(currentQuestion(changed)).toBe("holdings");
  });

  it("a new situation drops the old branch", () => {
    const answers: Answers = { situation: "whole", wholeState: "some-slipped", reviewNow: "sometimes", weakParts: "later" };
    expect(pruneToPath({ ...answers, situation: "new" })).toEqual({ situation: "new" });
  });

  it("a branch question that no longer applies goes (weakParts after «متقن»)", () => {
    const answers: Answers = { situation: "whole", wholeState: "some-slipped", reviewNow: "sometimes", weakParts: { juz: [2], surahs: [] } };
    expect(pruneToPath({ ...answers, wholeState: "solid" })).toEqual({ situation: "whole", wholeState: "solid", reviewNow: "sometimes" });
  });
});

describe("saving and resuming", () => {
  it("saves each answer at once; a reload resumes at the same question", () => {
    let s = loadHifzOnboarding();
    expect(hifzOnboardingStage(s)).toBe("not-started");
    s = answerHifzQuestion(s, "situation", "returning", 1000);
    s = answerHifzQuestion(s, "before", "most", 2000);
    expect(JSON.parse(localStorage.getItem(HIFZ_ONBOARDING_KEY)!).answers).toEqual({ situation: "returning", before: "most" });
    const resumed = loadHifzOnboarding();
    expect(resumed.answers).toEqual({ situation: "returning", before: "most" });
    expect(currentQuestion(resumed.answers)).toBe("lastReview");
    expect(hifzOnboardingStage(resumed)).toBe("in-progress");
  });

  it("is complete after the last answer; an edit that opens a new question makes it in-progress again", () => {
    let s: HifzOnboardingState = loadHifzOnboarding();
    for (const [q, v] of [["situation", "whole"], ["wholeState", "solid"], ["reviewNow", "regular"]] as const) s = answerHifzQuestion(s, q, v, 5000);
    expect(s.completedAt).toBe(5000);
    expect(hifzOnboardingStage(loadHifzOnboarding())).toBe("complete");
    s = answerHifzQuestion(s, "wholeState", "some-slipped", 6000);
    expect(s.completedAt).toBeNull();
    expect(currentQuestion(s.answers)).toBe("weakParts");
    s = answerHifzQuestion(s, "weakParts", { juz: [3, 4], surahs: [] }, 7000);
    expect(s.completedAt).toBe(7000);
  });

  it("an invalid answer is ignored, never saved", () => {
    const s = answerHifzQuestion(loadHifzOnboarding(), "situation", "expert");
    expect(s.answers).toEqual({});
    expect(localStorage.getItem(HIFZ_ONBOARDING_KEY)).toBeNull();
  });

  it("damaged or unknown stored data: kept only where valid, never a crash", () => {
    localStorage.setItem(HIFZ_ONBOARDING_KEY, "{not json");
    expect(loadHifzOnboarding().answers).toEqual({});
    localStorage.setItem(HIFZ_ONBOARDING_KEY, JSON.stringify({ answers: { situation: "scattered", holdings: { juz: [99], surahs: [] }, strength: "firm", reach: 5 }, completedAt: null, updatedAt: 1 }));
    // An invalid holdings answer is dropped, and «reach» does not belong to this branch.
    expect(loadHifzOnboarding().answers).toEqual({ situation: "scattered", strength: "firm" });
    expect(currentQuestion(loadHifzOnboarding().answers)).toBe("holdings");
  });

  it("keeps no Qur'an text — only option ids and juz'/surah numbers", () => {
    let s = loadHifzOnboarding();
    s = answerHifzQuestion(s, "situation", "scattered");
    s = answerHifzQuestion(s, "holdings", { juz: [30], surahs: [1, 36] });
    const raw = localStorage.getItem(HIFZ_ONBOARDING_KEY)!;
    expect(raw).not.toMatch(/[؀-ۿ]/u);
    expect(questionPath(s.answers)).toContain("holdings");
  });
});
