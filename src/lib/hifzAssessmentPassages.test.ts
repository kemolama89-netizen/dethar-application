// The adaptive first estimate (2026-12-07): passages only from the six long surahs, from quarter-hizb
// starts spread through them, never registered or already offered; difficulty grows with comfortable
// recall; strength comes from self-assessment, apart from coverage.
import { describe, expect, it } from "vitest";
import {
  ASSESSMENT_SURAHS,
  ASSESSMENT_TIERS,
  MAX_ASSESSMENT_PASSAGES,
  assessmentCandidates,
  comfortableAmount,
  memorizationStrength,
  nextAssessmentTier,
  pickAssessmentPassage,
} from "./hifzAssessmentPassages";
import { QUARTER_STARTS, SURAH_META, juzOf } from "./quranMeta";
import { segmentsWeight } from "./hifzPlanModel";
import type { MemorizedRange, Segment } from "./hifzMemorized";

const range = (surah: number, from: number, to: number, status: MemorizedRange["status"] = "good"): MemorizedRange => ({
  id: `${surah}:${from}`,
  surah,
  from,
  to,
  status,
  statusHistory: [{ status, at: 0 }],
  memorizedAt: { kind: "unknown" },
  lastReviewedAt: { kind: "unknown" },
  addedAs: { kind: "ayahs" },
  createdAt: 0,
  updatedAt: 0,
} as unknown as MemorizedRange);
const overlaps = (a: Segment, b: Segment) => a.surah === b.surah && a.from <= b.to && b.from <= a.to;
const all = () => ASSESSMENT_TIERS.flatMap((_, t) => assessmentCandidates(t, []));

describe("which passages can be offered", () => {
  it("only Al-Baqarah, Aal-Imran, An-Nisa, Al-Ma'idah, Al-An'am and Al-A'raf — never Juz Amma", () => {
    expect(ASSESSMENT_SURAHS).toEqual([2, 3, 4, 5, 6, 7]);
    for (const p of all()) {
      expect(ASSESSMENT_SURAHS, `${p.surah}`).toContain(p.surah);
      expect(juzOf(p.surah, p.from)).not.toBe(30);
    }
  });

  it("each begins at a quarter-hizb start, never past the next quarter or the surah, and is a real verse range", () => {
    const starts = new Set(QUARTER_STARTS.map(([s, a]) => `${s}:${a}`));
    for (const p of all()) {
      expect(starts.has(`${p.surah}:${p.from}`), `${p.surah}:${p.from}`).toBe(true);
      expect(p.to).toBeGreaterThanOrEqual(p.from);
      expect(p.to).toBeLessThanOrEqual(SURAH_META[p.surah - 1].ayahCount);
      const i = QUARTER_STARTS.findIndex(([s, a]) => s === p.surah && a === p.from);
      const next = QUARTER_STARTS[i + 1];
      if (next && next[0] === p.surah) expect(p.to).toBeLessThan(next[1]);
    }
  });

  it("spread through each surah, not only its beginning, at every step", () => {
    for (let t = 0; t < ASSESSMENT_TIERS.length; t++) {
      const c = assessmentCandidates(t, []);
      for (const s of ASSESSMENT_SURAHS) {
        const here = c.filter((p) => p.surah === s);
        expect(here.length, `tier ${t} surah ${s}`).toBeGreaterThanOrEqual(3);
        // Some begin in the surah's second half.
        expect(here.some((p) => p.from > SURAH_META[s - 1].ayahCount / 2), `tier ${t} surah ${s}`).toBe(true);
      }
    }
  });

  it("lengths grow with the step: the fewest whole verses that reach about ¼, ½, ¾ and one page", () => {
    ASSESSMENT_TIERS.forEach((pages, t) => {
      for (const p of assessmentCandidates(t, [])) {
        const w = segmentsWeight([p]);
        expect(w).toBeGreaterThanOrEqual(pages - 1e-9);
        if (p.to > p.from) expect(segmentsWeight([{ ...p, to: p.to - 1 }])).toBeLessThan(pages);
      }
    });
  });

  it("never a passage touching what the user registered in «محفوظي»", () => {
    // Al-Baqarah registered whole, and part of Aal-Imran.
    const ranges = [range(2, 1, 286), range(3, 1, 120)];
    for (let t = 0; t < ASSESSMENT_TIERS.length; t++) {
      const c = assessmentCandidates(t, ranges);
      expect(c.length).toBeGreaterThan(0);
      for (const p of c) for (const r of ranges) expect(overlaps(p, r), `${p.surah}:${p.from}-${p.to}`).toBe(false);
    }
  });

  it("all six surahs registered: nothing is offered (never a registered passage as a fallback)", () => {
    const ranges = ASSESSMENT_SURAHS.map((s) => range(s, 1, SURAH_META[s - 1].ayahCount));
    for (let t = 0; t < ASSESSMENT_TIERS.length; t++) expect(assessmentCandidates(t, ranges)).toEqual([]);
    expect(pickAssessmentPassage(0, ranges, [])).toBeNull();
  });

  it("never the same place twice, and the next one from another surah where possible", () => {
    const avoid: Segment[] = [];
    for (let i = 0; i < 12; i++) {
      const p = pickAssessmentPassage(i % ASSESSMENT_TIERS.length, [], avoid, () => 0.37)!;
      for (const a of avoid) expect(overlaps(p, a), `${p.surah}:${p.from}`).toBe(false);
      if (avoid.length) expect(p.surah).not.toBe(avoid[avoid.length - 1].surah);
      avoid.push(p);
    }
  });
});

describe("the adaptive steps", () => {
  it("starts at the shortest step and moves up while recall is comfortable", () => {
    expect(nextAssessmentTier([])).toBe(0);
    expect(nextAssessmentTier([{ tier: 0, outcome: "easy" }])).toBe(1);
    expect(nextAssessmentTier([{ tier: 0, outcome: "easy" }, { tier: 1, outcome: "ok" }])).toBe(2);
  });

  it("a first hesitation tries the same step again; a second ends it", () => {
    expect(nextAssessmentTier([{ tier: 0, outcome: "easy" }, { tier: 1, outcome: "hesitated" }])).toBe(1);
    expect(nextAssessmentTier([{ tier: 0, outcome: "easy" }, { tier: 1, outcome: "hesitated" }, { tier: 1, outcome: "hesitated" }])).toBe("done");
  });

  it("needing to look, or not managing it, ends it", () => {
    expect(nextAssessmentTier([{ tier: 0, outcome: "looked" }])).toBe("done");
    expect(nextAssessmentTier([{ tier: 0, outcome: "easy" }, { tier: 1, outcome: "failed" }])).toBe("done");
  });

  it("ends after the longest step, and never runs past the maximum", () => {
    expect(nextAssessmentTier(ASSESSMENT_TIERS.map((_, tier) => ({ tier, outcome: "easy" as const })))).toBe("done");
    const many = Array.from({ length: MAX_ASSESSMENT_PASSAGES }, () => ({ tier: 0, outcome: "ok" as const }));
    expect(nextAssessmentTier(many)).toBe("done");
  });

  it("the comfortable amount is the longest step recalled easily or with time", () => {
    expect(comfortableAmount([])).toBeNull();
    expect(comfortableAmount([{ tier: 0, outcome: "looked" }])).toBeNull();
    expect(comfortableAmount([{ tier: 0, outcome: "easy" }, { tier: 1, outcome: "ok" }, { tier: 2, outcome: "hesitated" }])).toBe(0.5);
  });
});

describe("strength apart from coverage (self-assessment)", () => {
  it("nothing registered: no strength", () => {
    expect(memorizationStrength({ look: "rarely", lastRevision: "week" }, [])).toBeNull();
  });

  it("a large memorization can still need revision — the amount never decides it", () => {
    const whole = SURAH_META.map((s) => range(s.number, 1, s.ayahCount));
    expect(memorizationStrength({ look: "often", lastRevision: "longer" }, whole)).toBe("needs-much-review");
    expect(memorizationStrength({ look: "sometimes", lastRevision: "month" }, whole)).toBe("needs-review");
    const small = [range(1, 1, 7)];
    expect(memorizationStrength({ look: "rarely", lastRevision: "week" }, small)).toBe("steady");
    expect(memorizationStrength({ look: "rarely", lastRevision: "week" }, whole)).toBe("steady");
  });

  it("the user's own «يحتاج مراجعة» statuses count", () => {
    const marked = [range(2, 1, 100, "needs-review"), range(3, 1, 50)];
    expect(memorizationStrength({ look: "rarely", lastRevision: "month" }, marked)).toBe("needs-review");
    expect(memorizationStrength({ look: "rarely", lastRevision: "month" }, [range(2, 1, 100)])).toBe("steady");
  });
});
