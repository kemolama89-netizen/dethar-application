// @vitest-environment jsdom
// Phase 5: memorization tests. The scenarios the user listed (1–15), on the engine.
import { beforeEach, describe, expect, it } from "vitest";
import { addMemorized, juzSegments, loadHifzMemorized, HIFZ_MEMORIZED_KEY } from "./hifzMemorized";
import type { MemorizedRange, Segment } from "./hifzMemorized";
import { emptyPlan, loadHifzPlan, saveHifzPlan, verseOnPage, HIFZ_PLAN_KEY } from "./hifzPlanModel";
import type { HifzPlanState } from "./hifzPlanModel";
import { ensureDay, startPlan, syncUnits, weakReason } from "./hifzPlanEngine";
import { QURAN_VERSES, verseForSharing } from "./quranText";
import {
  HIFZ_TESTS_KEY,
  TEST_KINDS,
  TEST_RESPONSES,
  afterNewPassages,
  allPassages,
  answerItem,
  applyTestResults,
  drawAnother,
  editObservation,
  emptyTests,
  endSession,
  isRegistered,
  loadHifzTests,
  placeKey,
  progress,
  recordObservation,
  removeObservation,
  revealItem,
  saveHifzTests,
  selectPassages,
  setPrefs,
  skipItem,
  startSession,
  suggestion,
  testSignalsForPlan,
} from "./hifzTests";
import type { HifzTestsState, TestKind, TestResponse } from "./hifzTests";

const TODAY = 20_000;
let now = 1_700_000_000_000;
const tick = () => (now += 60_000);

function register(...segs: Segment[]): MemorizedRange[] {
  let s = loadHifzMemorized();
  s = addMemorized(s, segs, { status: "good", addedAs: { kind: "ayahs" } }).state;
  return s.ranges;
}
const registerJuz = (...js: number[]) => {
  let s = loadHifzMemorized();
  for (const j of js) s = addMemorized(s, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }).state;
  return s.ranges;
};
function planFor(ranges: readonly MemorizedRange[], method: "balanced-review" | "dithar-adaptive" | "five-fortresses" = "balanced-review"): HifzPlanState {
  const p = startPlan(emptyPlan(now), { dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" } }, method, { situation: "scattered", wish: "both" }, null, now, ranges);
  return ensureDay(p, ranges, method, TODAY, now);
}
/** Runs a whole test: reveal and answer each passage with `respond` (or skip when it returns null). */
function runTest(tests: HifzTestsState, kind: TestKind, ranges: readonly MemorizedRange[], plan: HifzPlanState | null, respond: (i: number) => TestResponse | null, day = TODAY) {
  const r = startSession(tests, kind, { ranges, plan, today: day }, tick());
  if (!r.session) return { tests, session: null };
  let t = r.tests;
  r.session.items.forEach((it, i) => {
    const resp = respond(i);
    if (resp === null) t = skipItem(t, r.session!.id, it.id, tick());
    else t = answerItem(revealItem(t, r.session!.id, it.id), r.session!.id, it.id, resp, tick());
  });
  t = endSession(t, r.session.id, tick());
  return { tests: t, session: t.sessions.find((s) => s.id === r.session!.id)! };
}
const everyRegistered = (ranges: readonly MemorizedRange[], tests: HifzTestsState) => tests.sessions.every((s) => s.items.every((i) => isRegistered(ranges, i)));

beforeEach(() => {
  localStorage.clear();
});

describe("1. no memorized content", () => {
  it("offers no passage, starts no session and suggests nothing", () => {
    const ranges: MemorizedRange[] = [];
    expect(allPassages(ranges)).toEqual([]);
    for (const k of TEST_KINDS) expect(startSession(emptyTests(), k, { ranges, plan: null, today: TODAY }, now).session).toBeNull();
    expect(suggestion(emptyTests(), ranges, null, TODAY)).toBeNull();
  });
});

describe("2. one completely memorized surah", () => {
  it("covers exactly al-Mulk 1–30, page by page, nothing else", () => {
    const ranges = register({ surah: 67, from: 1, to: 30 });
    const ps = allPassages(ranges);
    expect(ps.every((p) => p.surah === 67)).toBe(true);
    const verses = ps.flatMap((p) => Array.from({ length: p.to - p.from + 1 }, (_, k) => p.from + k)).sort((a, b) => a - b);
    expect(verses).toEqual(Array.from({ length: 30 }, (_, k) => k + 1));
    for (const p of ps) for (let a = p.from; a <= p.to; a++) expect(verseOnPage(67, a)).toBe(p.page);
    const { tests } = runTest(emptyTests(), "weekly", ranges, null, () => "recalled");
    expect(tests.sessions[0].items.length).toBe(ps.length); // fewer passages than the weekly five: all of them, once
  });
});

describe("3. a partially memorized surah", () => {
  it("al-Kahf 1–10: never verse 11, though page 294 goes on", () => {
    const ranges = register({ surah: 18, from: 1, to: 10 });
    const ps = allPassages(ranges);
    expect(Math.max(...ps.map((p) => p.to))).toBe(10);
    expect(verseOnPage(18, 11)).toBe(ps[ps.length - 1].page); // the page continues past the registered verses
    for (const k of ["periodic", "weekly", "monthly", "random"] as const) {
      const { tests } = runTest(emptyTests(), k, ranges, null, () => "recalled");
      expect(everyRegistered(ranges, tests)).toBe(true);
    }
  });
});

describe("4. scattered passages", () => {
  it("each passage stays inside one registered stretch", () => {
    const ranges = register({ surah: 1, from: 1, to: 7 }, { surah: 36, from: 1, to: 12 }, { surah: 103, from: 1, to: 3 }, { surah: 2, from: 255, to: 257 });
    const { tests } = runTest(emptyTests(), "monthly", ranges, null, () => "hesitated");
    expect(tests.sessions[0].items.length).toBeGreaterThanOrEqual(4);
    expect(everyRegistered(ranges, tests)).toBe(true);
    // Āyat al-Kursī and the two verses after it are all tested (split at the page break), and nothing beyond them.
    const baqarah = tests.sessions[0].items.filter((i) => i.surah === 2).flatMap((i) => Array.from({ length: i.to - i.from + 1 }, (_, k) => i.from + k));
    expect(baqarah.sort((a, b) => a - b)).toEqual([255, 256, 257]);
  });
});

describe("5. several memorized juz'", () => {
  it("weekly takes 5 and monthly 10 passages spread across both juz', never the whole Qur'an", () => {
    const ranges = registerJuz(29, 30);
    const w = selectPassages("weekly", { ranges, tests: emptyTests(), plan: null, today: TODAY });
    const m = selectPassages("monthly", { ranges, tests: emptyTests(), plan: null, today: TODAY });
    expect(w.length).toBe(5);
    expect(m.length).toBe(10);
    const pages = m.map((x) => x.passage.page);
    expect(Math.min(...pages)).toBeLessThan(582); // juz' 29 begins on page 562
    expect(Math.max(...pages)).toBeGreaterThanOrEqual(582); // juz' 30 begins on page 582
  });
  it("periodic mixes what needs revision with at least one steady passage", () => {
    const ranges = registerJuz(29, 30);
    let tests = emptyTests();
    // Earlier: some passages needed help, others went well.
    tests = runTest(tests, "monthly", ranges, null, (i) => (i < 4 ? "looked" : "recalled"), TODAY - 20).tests;
    const sel = selectPassages("periodic", { ranges, tests, plan: null, today: TODAY });
    expect(sel.length).toBe(4);
    expect(sel.some((x) => x.reason === "needed-help")).toBe(true);
    const hist = new Map(tests.sessions[0].items.map((i) => [placeKey(i), i.response]));
    expect(sel.some((x) => hist.get(placeKey(x.passage)) !== "looked")).toBe(true);
  });
});

describe("6. newly memorized content", () => {
  it("after-new tests the plan's recent new sessions, clipped to registered verses", () => {
    const ranges = register({ surah: 78, from: 1, to: 40 });
    const plan: HifzPlanState = { ...emptyPlan(now), newSessions: [{ day: TODAY, segments: [{ surah: 78, from: 31, to: 40 }, { surah: 77, from: 1, to: 50 }], amount: 0.5, outcome: "ok" }] };
    const ps = afterNewPassages({ ranges, tests: emptyTests(), plan, today: TODAY });
    expect(ps.length).toBeGreaterThan(0);
    expect(ps.every((p) => p.surah === 78 && p.from >= 31 && p.to <= 40)).toBe(true); // 77 isn't registered
    expect(suggestion(emptyTests(), ranges, plan, TODAY)).toBe("after-new");
    const old: HifzPlanState = { ...plan, newSessions: [{ ...plan.newSessions[0], day: TODAY - 9 }] };
    expect(afterNewPassages({ ranges, tests: emptyTests(), plan: old, today: TODAY })).toEqual([]);
  });
});

describe("7. older memorized content", () => {
  it("periodic prefers pages the plan has due", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    const due = Object.values(plan.units).filter((u) => u.due <= TODAY).map((u) => u.page);
    const sel = selectPassages("periodic", { ranges, tests: emptyTests(), plan, today: TODAY });
    expect(sel.filter((x) => due.includes(x.passage.page)).length).toBeGreaterThanOrEqual(Math.min(3, due.length));
  });
});

describe("8. skipping", () => {
  it("a skip records no response, counts as no result, and the place isn't repeated at once", () => {
    const ranges = registerJuz(30);
    const { tests } = runTest(emptyTests(), "periodic", ranges, null, () => null);
    expect(tests.sessions[0].items.every((i) => i.status === "skipped" && i.response === undefined)).toBe(true);
    expect(progress(tests).completedCount).toBe(0);
    const skipped = new Set(tests.sessions[0].items.map(placeKey));
    const next = selectPassages("periodic", { ranges, tests, plan: null, today: TODAY });
    expect(next.some((x) => skipped.has(placeKey(x.passage)))).toBe(false);
  });
  it("random: «مقطع آخر» draws a different passage", () => {
    const ranges = registerJuz(30);
    const r = startSession(emptyTests(), "random", { ranges, plan: null, today: TODAY, rng: () => 0.5 }, tick());
    const first = r.session!.items[0];
    let t = skipItem(r.tests, r.session!.id, first.id, tick());
    t = drawAnother(t, r.session!.id, { ranges, plan: null, today: TODAY, rng: () => 0.5 }, tick());
    const items = t.sessions[0].items;
    expect(items.length).toBe(2);
    expect(placeKey(items[1])).not.toBe(placeKey(first));
  });
});

describe("9. ending a test before completion", () => {
  it("keeps what was rated and marks the session as ended early, with nothing counted as missed", () => {
    const ranges = registerJuz(30);
    const r = startSession(emptyTests(), "weekly", { ranges, plan: null, today: TODAY }, tick());
    const [a] = r.session!.items;
    let t = answerItem(revealItem(r.tests, r.session!.id, a.id), r.session!.id, a.id, "recalled", tick());
    t = endSession(t, r.session!.id, tick());
    const s = t.sessions[0];
    expect(s.endedEarly).toBe(true);
    expect(s.items.filter((i) => i.status === "completed").length).toBe(1);
    expect(s.items.filter((i) => i.status === "pending").length).toBe(4);
    expect(progress(t).completedCount).toBe(1);
  });
});

describe("10. the five self-assessment responses", () => {
  it("each is stored as given, only after the text is revealed", () => {
    const ranges = registerJuz(30);
    let t = emptyTests();
    for (const resp of TEST_RESPONSES) {
      const r = startSession(t, "random", { ranges, plan: null, today: TODAY }, tick());
      const it0 = r.session!.items[0];
      expect(answerItem(r.tests, r.session!.id, it0.id, resp, tick()).sessions.at(-1)!.items[0].response).toBeUndefined(); // not revealed: refused
      t = answerItem(revealItem(r.tests, r.session!.id, it0.id), r.session!.id, it0.id, resp, tick());
      const saved = t.sessions.at(-1)!.items[0];
      expect(saved.response).toBe(resp);
      expect(saved.revealed).toBe(true);
      // Answered once: a second answer doesn't overwrite it.
      expect(answerItem(t, r.session!.id, it0.id, "recalled", tick()).sessions.at(-1)!.items[0].response).toBe(resp);
    }
    expect(progress(t).completedCount).toBe(5);
  });
  it("«confident» needs two results without help; one is not enough", () => {
    const ranges = register({ surah: 112, from: 1, to: 4 });
    let t = runTest(emptyTests(), "random", ranges, null, () => "recalled", TODAY - 10).tests;
    expect(progress(t).confident.length).toBe(0);
    t = runTest(t, "random", ranges, null, () => "recalled", TODAY).tests;
    expect(progress(t).confident.length).toBe(1);
    t = runTest(t, "random", ranges, null, () => "not-recalled", TODAY + 5).tests;
    expect(progress(t).confident.length).toBe(0);
    expect(progress(t).attention.length).toBe(1);
    expect(progress(t).places[0].first).toBe("recalled");
    expect(progress(t).places[0].latest).toBe("not-recalled");
  });
});

describe("11. weak-passage observations", () => {
  it("are recorded on the passage's own verses, corrected, and withdrawn without loss", () => {
    const ranges = register({ surah: 67, from: 1, to: 30 });
    const r = startSession(emptyTests(), "random", { ranges, plan: null, today: TODAY, rng: () => 0 }, tick());
    const it0 = r.session!.items[0];
    let t = answerItem(revealItem(r.tests, r.session!.id, it0.id), r.session!.id, it0.id, "minor-mistakes", tick());
    // A range reaching outside the passage is clamped to it (never the whole surah).
    t = recordObservation(t, r.session!.id, it0.id, { from: it0.from + 1, to: 99, spots: ["transition", "similar"], note: "  بين الآيتين " }, tick());
    const o = t.observations[0];
    expect([o.surah, o.from, o.to]).toEqual([67, it0.from + 1, it0.to]);
    expect(o.note).toBe("بين الآيتين");
    expect(t.sessions[0].items[0].observationId).toBe(o.id);
    t = editObservation(t, o.id, { from: it0.from, to: it0.from, spots: ["start"], note: "" }, tick());
    expect(t.observations[0]).toMatchObject({ from: it0.from, to: it0.from, spots: ["start"] });
    expect(t.observations[0].note).toBeUndefined();
    t = removeObservation(t, o.id, tick());
    expect(t.observations.length).toBe(1);
    expect(t.observations[0].removedAt).toBeDefined();
    expect(progress(t).attention.length).toBe(1); // still listed: the user reported «أخطاء بسيطة»
    // Nothing can be recorded on a skipped or unanswered item, and an empty observation is ignored.
    const r2 = startSession(t, "random", { ranges, plan: null, today: TODAY }, tick());
    expect(recordObservation(r2.tests, r2.session!.id, r2.session!.items[0].id, { from: 1, to: 2, spots: ["start"] }, tick())).toBe(r2.tests);
  });
});

describe("12. no unmemorized verses", () => {
  it("across many random selections of every kind", () => {
    const ranges = register({ surah: 2, from: 1, to: 20 }, { surah: 2, from: 140, to: 150 }, { surah: 18, from: 1, to: 10 }, { surah: 18, from: 101, to: 110 }, { surah: 36, from: 1, to: 83 }, { surah: 112, from: 1, to: 4 });
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let t = emptyTests();
    for (let d = 0; d < 40; d++) for (const k of ["periodic", "weekly", "monthly", "random"] as const) t = runTest(t, k, ranges, null, (i) => TEST_RESPONSES[(i + d) % 5], TODAY + d * 3).tests;
    void rng;
    expect(t.sessions.length).toBe(160);
    expect(everyRegistered(ranges, t)).toBe(true);
  });
});

describe("13. Qur'an text and verse references", () => {
  it("each passage maps to real verses of the Tanzil text, on the stated page", () => {
    const ranges = registerJuz(30);
    for (const p of allPassages(ranges)) {
      for (let a = p.from; a <= p.to; a++) {
        const raw = QURAN_VERSES[p.surah - 1][a - 1];
        const shown = verseForSharing(p.surah, a);
        expect(raw && shown).toBeTruthy();
        expect(raw.endsWith(shown!)).toBe(true); // shown exactly as stored (only a leading basmala is set apart)
        expect(verseOnPage(p.surah, a)).toBe(p.page);
      }
    }
    // The test store keeps references only, never the text.
    const { tests } = runTest(emptyTests(), "monthly", ranges, null, () => "recalled");
    saveHifzTests(tests);
    expect(localStorage.getItem(HIFZ_TESTS_KEY)!).not.toMatch(/[ء-ي]/);
  });
});

describe("14. integration with the Phase 4 plan", () => {
  it("help needed, once: a signal only — the page moves up, its date stays (decision 8); today's plan and the revision history stay", () => {
    const ranges = registerJuz(30);
    const plan = planFor(ranges);
    const todayPlan = JSON.stringify(plan.days[String(TODAY)]);
    const r = startSession(emptyTests(), "random", { ranges, plan, today: TODAY, rng: () => 0.99 }, tick());
    const it0 = r.session!.items[0];
    const u0 = plan.units[`p${it0.page}`];
    const t = answerItem(revealItem(r.tests, r.session!.id, it0.id), r.session!.id, it0.id, "not-recalled", tick());
    const p2 = applyTestResults(plan, t, TODAY, tick());
    const u = p2.units[`p${it0.page}`];
    expect(u.due).toBe(u0.due); // no schedule change from one assessment
    expect(u.interval).toBe(u0.interval);
    expect(u.difficulty).toBe(u0.difficulty + 1.5);
    expect(u.recallDifficulties).toEqual([{ day: TODAY, source: "test" }]);
    expect(u.history).toEqual(u0.history); // a test is not a revision
    expect(u.phase).toBe(u0.phase);
    expect(JSON.stringify(p2.days[String(TODAY)])).toBe(todayPlan);
    expect(p2.testEffects?.at(-1)).toMatchObject({ page: it0.page, reason: "needed-help", dueFrom: u0.due, dueTo: u0.due });
    expect(p2.reschedules).toEqual(plan.reschedules);
    // One difficult result does not bring the page into the weak queue.
    expect(weakReason(u, "good", TODAY)).toBeNull();
    // Applied once: the same results change nothing more.
    expect(applyTestResults(p2, t, TODAY, tick()).units[`p${it0.page}`]).toEqual(u);
  });
  it("two difficult results within 14 days bring the page into the weak queue; two later successful revisions take it out", () => {
    const ranges = register({ surah: 112, from: 1, to: 4 });
    const page = verseOnPage(112, 1);
    let plan = planFor(ranges);
    const u0 = plan.units[`p${page}`];
    let t = runTest(emptyTests(), "random", ranges, null, () => "looked", TODAY).tests;
    plan = applyTestResults(plan, t, TODAY, tick());
    expect(weakReason(plan.units[`p${page}`], "good", TODAY)).toBeNull();
    t = runTest(t, "random", ranges, null, () => "not-recalled", TODAY + 5).tests;
    plan = applyTestResults(plan, t, TODAY + 5, tick());
    const u = plan.units[`p${page}`];
    expect(u.due).toBe(u0.due); // still no date change: the weak queue is the gradual route
    expect(weakReason(u, "good", TODAY + 5)).toBe("weak-results");
    // Results older than 14 days no longer count.
    expect(weakReason(u, "good", TODAY + 5 + 14)).toBeNull();
    // Two successful revisions after the latest signal take it out; earlier successes don't.
    const earlier = { ...u, streak: 2, history: [...u.history, { day: TODAY + 1, outcome: "ok" as const, track: "old" as const }, { day: TODAY + 2, outcome: "ok" as const, track: "old" as const }] };
    expect(weakReason(earlier, "good", TODAY + 6)).toBe("weak-results");
    const after = { ...u, streak: 2, history: [...u.history, { day: TODAY + 6, outcome: "ok" as const, track: "weak" as const }, { day: TODAY + 7, outcome: "easy" as const, track: "weak" as const }] };
    expect(weakReason(after, "good", TODAY + 7)).toBeNull();
  });
  it("one confident result changes nothing; three across days ease priority, never «mastered»", () => {
    const ranges = register({ surah: 112, from: 1, to: 4 });
    let plan = planFor(ranges);
    const page = verseOnPage(112, 1);
    plan = { ...plan, units: { ...plan.units, [`p${page}`]: { ...plan.units[`p${page}`], difficulty: 2 } } };
    let t = runTest(emptyTests(), "random", ranges, null, () => "recalled", TODAY).tests;
    plan = applyTestResults(plan, t, TODAY, tick());
    expect(plan.units[`p${page}`].difficulty).toBe(2);
    t = runTest(t, "random", ranges, null, () => "recalled", TODAY + 4).tests;
    t = runTest(t, "random", ranges, null, () => "recalled", TODAY + 8).tests;
    const before = plan.units[`p${page}`];
    plan = applyTestResults(plan, t, TODAY + 8, tick());
    expect(plan.units[`p${page}`].difficulty).toBe(1.5);
    expect(plan.units[`p${page}`].phase).toBe(before.phase);
    expect(plan.units[`p${page}`].interval).toBe(before.interval);
    expect(plan.units[`p${page}`].due).toBe(before.due);
  });
  it("repeated hesitation raises priority; a single hesitation doesn't", () => {
    const ranges = register({ surah: 112, from: 1, to: 4 });
    const page = verseOnPage(112, 1);
    let t = runTest(emptyTests(), "random", ranges, null, () => "hesitated", TODAY).tests;
    expect(testSignalsForPlan(t, TODAY, 0)).toEqual([]);
    t = runTest(t, "random", ranges, null, () => "hesitated", TODAY + 4).tests;
    expect(testSignalsForPlan(t, TODAY + 4, 0)).toEqual([{ page, effect: "priority-up", difficulty: 0.5, reason: "repeated-hesitation" }]);
  });
  it("repeated difficulty after new memorization OFFERS a lighter amount; the amount stays the user's", () => {
    const ranges = register({ surah: 78, from: 1, to: 40 });
    let plan: HifzPlanState = { ...planFor(ranges), newSessions: [{ day: TODAY, segments: [{ surah: 78, from: 1, to: 40 }], amount: 1, outcome: "ok" }] };
    const amount = plan.newAmount;
    let t = emptyTests();
    t = runTest(t, "after-new", ranges, plan, (i) => (i === 0 ? "looked" : "recalled")).tests;
    plan = applyTestResults(plan, t, TODAY, tick());
    expect(plan.decreaseOffered).toBe(false);
    t = runTest(t, "after-new", ranges, plan, () => "not-recalled", TODAY + 1).tests;
    plan = applyTestResults(plan, t, TODAY + 1, tick());
    expect(plan.decreaseOffered).toBe(true);
    expect(plan.newAmount).toBe(amount);
    // «ليس الآن»: not offered again by the same results.
    plan = { ...plan, decreaseOffered: false, decreaseDeclinedAt: now };
    expect(applyTestResults(plan, t, TODAY + 1, tick()).decreaseOffered).toBe(false);
  });
  it("every method's units are adjusted the same bounded way (Five Fortresses and Adaptive too)", () => {
    for (const m of ["dithar-adaptive", "five-fortresses"] as const) {
      localStorage.clear();
      const ranges = registerJuz(30);
      const plan = planFor(ranges, m);
      const r = startSession(emptyTests(), "random", { ranges, plan, today: TODAY, rng: () => 0.3 }, tick());
      const it0 = r.session!.items[0];
      const t = answerItem(revealItem(r.tests, r.session!.id, it0.id), r.session!.id, it0.id, "looked", tick());
      const p2 = applyTestResults(plan, t, TODAY, tick());
      expect(p2.units[`p${it0.page}`].due).toBeLessThanOrEqual(Math.max(TODAY + 1, plan.units[`p${it0.page}`].due));
      expect(p2.units[`p${it0.page}`].difficulty).toBe(plan.units[`p${it0.page}`].difficulty + 1);
    }
  });
});

describe("15. saving and restoring after a restart", () => {
  it("round-trips sessions, observations and preferences; the other phases' keys are untouched", () => {
    const ranges = registerJuz(30);
    const plan = saveHifzPlan(planFor(ranges));
    localStorage.setItem("dithar:hifz:onboarding:v1", JSON.stringify({ answers: { situation: "scattered" }, completedAt: 1, updatedAt: 1 }));
    localStorage.setItem("dithar:hifz:method:v1", JSON.stringify({ current: "balanced-review", history: [] }));
    const before = ["dithar:hifz:onboarding:v1", "dithar:hifz:method:v1", HIFZ_MEMORIZED_KEY, HIFZ_PLAN_KEY].map((k) => localStorage.getItem(k));
    let t = runTest(emptyTests(), "weekly", ranges, plan, (i) => TEST_RESPONSES[i % 5]).tests;
    const s = t.sessions[0];
    t = recordObservation(t, s.id, s.items[1].id, { from: s.items[1].from, to: s.items[1].from, spots: ["start"], note: "ملاحظة" }, tick());
    t = setPrefs(t, { monthly: false }, tick());
    saveHifzTests(t);
    const back = loadHifzTests();
    expect(back).toEqual(t);
    expect(["dithar:hifz:onboarding:v1", "dithar:hifz:method:v1", HIFZ_MEMORIZED_KEY, HIFZ_PLAN_KEY].map((k) => localStorage.getItem(k))).toEqual(before);
    expect(loadHifzPlan().settings).not.toBeNull();
  });
  it("drops invalid entries instead of guessing", () => {
    localStorage.setItem(HIFZ_TESTS_KEY, JSON.stringify({ sessions: [{ id: "x", kind: "nope", day: 1, items: [] }, { id: "y", kind: "random", day: 1, items: [{ id: "i", surah: 1, from: 3, to: 2 }] }], observations: [{ id: 3 }], prefs: { weekly: false } }));
    const t = loadHifzTests();
    expect(t.sessions.length).toBe(1);
    expect(t.sessions[0].items).toEqual([]);
    expect(t.observations).toEqual([]);
    expect(t.prefs).toEqual({ suggestions: true, weekly: false, monthly: true });
    localStorage.setItem(HIFZ_TESTS_KEY, "{not json");
    expect(loadHifzTests()).toEqual(emptyTests());
  });
});

describe("a page registered after the plan began keeps its test result (fixed 2026-12-04)", () => {
  it("results apply once the page has its record; without it they were skipped and marked as applied", () => {
    const juz30 = registerJuz(30);
    const plan = planFor(juz30);
    // Later, al-Mulk 1–30 is registered in «محفوظي» — the plan has no record for its pages yet.
    const all = register({ surah: 67, from: 1, to: 30 });
    const mulk = all.filter((r) => r.surah === 67);
    const { tests, session } = runTest(emptyTests(), "random", mulk, plan, () => "looked");
    const page = session!.items[0].page;
    expect(plan.units[`p${page}`]).toBeUndefined();

    // The old order (apply, then create records): the result is lost for good.
    const lost = applyTestResults(plan, tests, TODAY, tick());
    expect(lost.testEffects ?? []).toEqual([]);
    expect(lost.testsAppliedAt).toBeGreaterThan(0);
    const later = applyTestResults(syncUnits(lost, all, TODAY), tests, TODAY, tick());
    expect(later.testEffects ?? []).toEqual([]);

    // The order now used by «خطتي» and «اختبر محفوظك»: create records, then apply.
    const kept = applyTestResults(syncUnits(plan, all, TODAY), tests, TODAY, tick());
    expect(kept.testEffects?.map((e) => [e.page, e.reason])).toEqual([[page, "needed-help"]]);
    expect(kept.units[`p${page}`].difficulty).toBeGreaterThanOrEqual(1);
    // Kept as a signal (decision 8): no date change, but it counts toward the weak queue.
    expect(kept.units[`p${page}`].due).toBe(syncUnits(plan, all, TODAY).units[`p${page}`].due);
    expect(kept.units[`p${page}`].recallDifficulties).toEqual([{ day: TODAY, source: "test" }]);
    // Applied once: a second pass changes nothing.
    expect(applyTestResults(kept, tests, TODAY, tick()).testEffects).toEqual(kept.testEffects);
    // Juz 30's records are untouched.
    for (const [k, u] of Object.entries(plan.units)) expect(kept.units[k]).toEqual(u);
  });
});
