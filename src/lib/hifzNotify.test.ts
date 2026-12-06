// @vitest-environment jsdom
// Phase 4B: the Hifz daily reminder — its text for every task type (Arabic and English), the 14 prepared
// days built from the real Phase 4A plan, finished days, refreshing on change, and that building or
// syncing it never completes a task, records a revision or writes any Hifz data.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ calls: [] as { enabled: boolean; minutes: number; language: string; notices: { date: string; title: string; body: string }[] }[], available: true }));
vi.mock("./hifzNotifyNative", () => ({
  isHifzNotifyNativeAvailable: () => native.available,
  HifzNotifyNative: {
    setHifzNotices: async (options: (typeof native.calls)[number]) => {
      native.calls.push(options);
      return { nextAt: null };
    },
  },
}));
vi.mock("@capacitor/app", () => ({ App: { addListener: async () => ({ remove: async () => {} }) } }));

import { addMemorized, juzSegments, surahSegment, HIFZ_MEMORIZED_KEY } from "./hifzMemorized";
import type { HifzMemorizedState } from "./hifzMemorized";
import { HIFZ_METHOD_KEY } from "./hifzMethod";
import { completeTask, ensureDay, skipTask, startPlan } from "./hifzPlanEngine";
import { HIFZ_PLAN_KEY, dayKey, emptyPlan, saveHifzPlan } from "./hifzPlanModel";
import type { HifzPlanState, PlanSettings, Task } from "./hifzPlanModel";
import type { HifzMethodId } from "../data/hifzMethods";
import { DEFAULT_HIFZ_NOTIFY, loadHifzNotifySettings, saveHifzNotifySettings } from "./hifzNotifySettings";
import { MAX_LINES, PREPARE_DAYS, buildHifzNotices, noticeText, passageText, pendingTasks, projectDays, startHifzNotifySync, syncHifzNotices } from "./hifzNotify";
import type { HifzSources } from "./hifzNotify";
import { notifyHifzChanged } from "./hifzChanges";
import { loadHifzTests, saveHifzTests } from "./hifzTests";

const EMPTY: HifzMemorizedState = { ranges: [], startingFromZeroAt: null };
const DAY = 20_000;
const NOW = DAY * 86_400_000;
const settings = (over: Partial<PlanSettings> = {}): PlanSettings => ({ dailyMinutes: 30, newDaysPerWeek: 5, targetMonths: null, order: { kind: "backward" }, ...over });
const withJuz = (...js: number[]) => js.reduce((m, j) => addMemorized(m, juzSegments(j), { status: "good", addedAs: { kind: "juz", juz: j } }, NOW).state, EMPTY);
const task = (track: Task["track"], segments: Task["segments"], over: Partial<Task> = {}): Task => ({ id: `${track}-x`, track, segments, pages: [1], minutes: 2, reason: "old-coverage", status: "pending", ...over });
const sources = (plan: HifzPlanState, mem: HifzMemorizedState, method: HifzMethodId | null): HifzSources => ({ plan, ranges: mem.ranges, method, tests: { sessions: [] } as unknown as HifzSources["tests"] });

/** Stores a plan, a map and a method exactly as the app does, and returns a snapshot of the Hifz keys. */
function store(plan: HifzPlanState, mem: HifzMemorizedState, method: HifzMethodId) {
  localStorage.setItem(HIFZ_PLAN_KEY, JSON.stringify(plan));
  localStorage.setItem(HIFZ_MEMORIZED_KEY, JSON.stringify(mem));
  localStorage.setItem(HIFZ_METHOD_KEY, JSON.stringify({ current: method, history: [{ method, at: NOW }] }));
}
const snapshot = () => [HIFZ_PLAN_KEY, HIFZ_MEMORIZED_KEY, HIFZ_METHOD_KEY, "dithar:hifz:tests:v1"].map((k) => localStorage.getItem(k));

beforeEach(() => {
  localStorage.clear();
  native.calls = [];
  native.available = true;
});
afterEach(() => vi.useRealTimers());

describe("the text: each task type, with the surah and verses", () => {
  it("names every task type in Arabic", () => {
    const seg = [{ surah: 2, from: 142, to: 176 }];
    const lines = (["new", "recent", "old", "near", "far", "weak"] as const).map((tr) => noticeText([task(tr, seg)], "ar")!.body);
    expect(lines).toEqual([
      "حفظ جديد: سورة البقرة، الآيات ١٤٢–١٧٦",
      "تثبيت المحفوظ الجديد: سورة البقرة، الآيات ١٤٢–١٧٦",
      "مراجعة المحفوظ السابق: سورة البقرة، الآيات ١٤٢–١٧٦",
      "مراجعة القريب: سورة البقرة، الآيات ١٤٢–١٧٦",
      "مراجعة البعيد: سورة البقرة، الآيات ١٤٢–١٧٦",
      "مواضع تحتاج عناية: سورة البقرة، الآيات ١٤٢–١٧٦",
    ]);
    expect(noticeText([task("old", seg)], "ar")!.title).toBe("الحفظ والمراجعة اليوم");
  });

  it("names every task type in English", () => {
    const seg = [{ surah: 67, from: 1, to: 30 }];
    const lines = (["new", "recent", "old", "near", "far", "weak"] as const).map((tr) => noticeText([task(tr, seg)], "en")!.body);
    expect(lines[0]).toMatch(/^New memorization: Al-Mulk, verses 1–30$/);
    expect(lines[1]).toMatch(/^Consolidating what's new: Al-Mulk, verses 1–30$/);
    expect(lines[2]).toMatch(/^Reviewing earlier memorization: /);
    expect(lines[3]).toMatch(/^Recent review: /);
    expect(lines[4]).toMatch(/^Distant review: /);
    expect(lines[5]).toMatch(/^Passages needing attention: /);
    expect(noticeText([task("old", seg)], "en")!.title).toBe("Today's memorization and revision");
  });

  it("one verse, two verses, a passage split across pages, and further passages", () => {
    expect(passageText(task("old", [{ surah: 112, from: 3, to: 3 }]), "ar")).toBe("سورة الإخلاص، الآية ٣");
    expect(passageText(task("old", [{ surah: 112, from: 3, to: 4 }]), "ar")).toBe("سورة الإخلاص، الآيتان ٣ و٤");
    // One surah's verses split over two pages read as one passage.
    expect(passageText(task("old", [{ surah: 18, from: 1, to: 10 }, { surah: 18, from: 11, to: 15 }]), "ar")).toBe("سورة الكهف، الآيات ١–١٥");
    expect(passageText(task("old", [{ surah: 66, from: 1, to: 12 }, { surah: 67, from: 1, to: 30 }, { surah: 68, from: 1, to: 52 }]), "ar")).toBe("سورة التحريم، الآيات ١–١٢ ومقطعان آخران");
    expect(passageText(task("old", [{ surah: 66, from: 1, to: 12 }, { surah: 67, from: 1, to: 30 }]), "en")).toBe("At-Tahrim, verses 1–12 and 1 more passage");
  });

  it("shows at most three tasks and says how many more remain", () => {
    const five = [1, 2, 3, 4, 5].map((i) => task("old", [{ surah: 100 + i, from: 1, to: 3 }], { id: `t${i}` }));
    const ar = noticeText(five, "ar")!.body.split("\n");
    expect(ar).toHaveLength(MAX_LINES + 1);
    expect(ar[3]).toBe("ومهمتان أخريان في خطتك");
    expect(noticeText(five.slice(0, 4), "ar")!.body.split("\n")[3]).toBe("ومهمة أخرى في خطتك");
    expect(noticeText([...five, ...five, ...five].map((t, i) => ({ ...t, id: `x${i}` })), "ar")!.body.split("\n")[3]).toBe("و١٢ مهمة أخرى في خطتك");
    expect(noticeText(five, "en")!.body.split("\n")[3]).toBe("and 2 more tasks in your plan");
    expect(noticeText(five.slice(0, 3), "en")!.body.split("\n")).toHaveLength(3);
  });

  it("never names reading, listening or preparation, and holds no Qur'an text", () => {
    const ff = [task("reading", [], { pages: [1, 2] }), task("listening", []), task("prep-nightly", [{ surah: 2, from: 1, to: 5 }])];
    expect(noticeText(ff, "ar")).toBeNull();
    const body = noticeText([task("old", [{ surah: 1, from: 1, to: 7 }])], "ar")!.body;
    // Interface words, the surah's name and verse numbers only (no Arabic diacritics, as in a quoted verse).
    expect(body).toBe("مراجعة المحفوظ السابق: سورة الفاتحة، الآيات ١–٧");
    expect(body).not.toMatch(/[ً-ْ]/);
  });
});

describe("the prepared days, from the real plan", () => {
  it("prepares one notice per day for 14 days, naming the plan's own tasks", () => {
    const mem = withJuz(30);
    const plan = startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0 }), "balanced-review", {}, null, NOW, mem.ranges);
    const src = sources(plan, mem, "balanced-review");
    const notices = buildHifzNotices("ar", src, DAY, NOW);
    expect(notices).toHaveLength(PREPARE_DAYS);
    expect(notices.map((n) => n.date)).toEqual(Array.from({ length: PREPARE_DAYS }, (_, i) => dayKey(DAY + i)));
    // Today's notice is exactly today's plan in «خطتي».
    const shown = ensureDay(plan, mem.ranges, "balanced-review", DAY, NOW).days[String(DAY)];
    expect(notices[0].body).toBe(noticeText(pendingTasks(shown), "ar")!.body);
    expect(notices[0].body).toMatch(/^مراجعة المحفوظ السابق: سورة /);
  });

  it("names Five Fortresses' near and far review", () => {
    const mem = withJuz(29, 30);
    const plan = startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0, dailyMinutes: 90 }), "five-fortresses", {}, null, NOW, mem.ranges);
    const body = buildHifzNotices("ar", sources(plan, mem, "five-fortresses"), DAY, NOW)[0].body;
    expect(body).toMatch(/مراجعة القريب: سورة /);
  });

  it("no plan or no method: nothing is prepared", () => {
    const mem = withJuz(30);
    expect(buildHifzNotices("ar", sources(emptyPlan(NOW), mem, "balanced-review"), DAY, NOW)).toEqual([]);
    const plan = startPlan(emptyPlan(NOW), settings(), "balanced-review", {}, null, NOW, mem.ranges);
    expect(buildHifzNotices("ar", sources(plan, mem, null), DAY, NOW)).toEqual([]);
  });

  it("a day whose tasks are all done or skipped gets no notice; later days still do", () => {
    const mem0 = withJuz(29, 30);
    let plan = ensureDay(startPlan(emptyPlan(NOW), settings({ dailyMinutes: 90 }), "balanced-review", {}, null, NOW, mem0.ranges), mem0.ranges, "balanced-review", DAY, NOW);
    let mem = mem0;
    const tasks = pendingTasks(plan.days[String(DAY)]);
    expect(tasks.length).toBeGreaterThan(0);
    const before = buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY, NOW);
    expect(before[0].date).toBe(dayKey(DAY));
    // One done: today's notice is updated, not dropped.
    let r = completeTask(plan, mem, "balanced-review", DAY, tasks[0].id, "ok", NOW);
    plan = r.plan;
    mem = r.memorized;
    expect(tasks.length).toBeGreaterThan(1);
    const mid = buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY, NOW);
    expect(mid[0].date).toBe(dayKey(DAY));
    expect(mid[0].body).not.toBe(before[0].body);
    // The rest: one skipped, the others done.
    const left = pendingTasks(plan.days[String(DAY)]);
    left.forEach((t, i) => {
      if (i === 0) plan = skipTask(plan, DAY, t.id, NOW);
      else {
        r = completeTask(plan, mem, "balanced-review", DAY, t.id, "easy", NOW);
        plan = r.plan;
        mem = r.memorized;
      }
    });
    const after = buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY, NOW);
    expect(after.map((n) => n.date)).not.toContain(dayKey(DAY));
    expect(after[0].date).toBe(dayKey(DAY + 1));
  });

  it("the window holds 14 days from the day it was prepared, never more", () => {
    const mem = withJuz(30);
    const plan = startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0 }), "balanced-review", {}, null, NOW, mem.ranges);
    const later = buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY + 20, NOW);
    expect(later[0].date).toBe(dayKey(DAY + 20));
    expect(later.at(-1)!.date).toBe(dayKey(DAY + 20 + PREPARE_DAYS - 1));
    expect(projectDays(sources(plan, mem, "balanced-review"), DAY, NOW, 30)).toHaveLength(30);
    expect(buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY, NOW).length).toBeLessThanOrEqual(PREPARE_DAYS);
  });

  it("follows the plan: a different method or newly registered passages change the notices", () => {
    const mem = withJuz(30);
    const plan = startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0, dailyMinutes: 90 }), "balanced-review", {}, null, NOW, mem.ranges);
    const balanced = buildHifzNotices("ar", sources(plan, mem, "balanced-review"), DAY, NOW);
    const ff = buildHifzNotices("ar", sources(plan, mem, "five-fortresses"), DAY, NOW);
    expect(ff[0].body).not.toBe(balanced[0].body);
    const more = addMemorized(mem, surahSegment(18), { status: "new", addedAs: { kind: "surah" } }, NOW).state;
    const withNew = buildHifzNotices("ar", sources(plan, more, "balanced-review"), DAY, NOW);
    expect(withNew[0].body).not.toBe(balanced[0].body);
  });
});

describe("never completes or records anything", () => {
  it("building and syncing leave the plan, the map, the method and the tests exactly as they were", async () => {
    const mem = withJuz(30);
    store(startPlan(emptyPlan(NOW), settings(), "balanced-review", {}, null, NOW, mem.ranges), mem, "balanced-review");
    const before = snapshot();
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    buildHifzNotices("ar");
    buildHifzNotices("en");
    await syncHifzNotices();
    expect(native.calls.at(-1)!.notices.length).toBeGreaterThan(0);
    expect(snapshot()).toEqual(before);
    // And the stored plan has no day recorded, no history, no done task.
    const stored = JSON.parse(localStorage.getItem(HIFZ_PLAN_KEY)!) as HifzPlanState;
    expect(Object.keys(stored.days)).toEqual([]);
    expect(Object.values(stored.units).every((u) => u.history.length === 0)).toBe(true);
  });
});

describe("the setting and the sync to Android", () => {
  it("is off by default, at 07:00", () => {
    expect(loadHifzNotifySettings()).toEqual(DEFAULT_HIFZ_NOTIFY);
    expect(DEFAULT_HIFZ_NOTIFY.enabled).toBe(false);
  });

  it("off: tells native to stop, with no notices", async () => {
    const mem = withJuz(30);
    store(startPlan(emptyPlan(NOW), settings(), "balanced-review", {}, null, NOW, mem.ranges), mem, "balanced-review");
    await syncHifzNotices();
    expect(native.calls).toEqual([{ enabled: false, minutes: 7 * 60, language: "ar", notices: [] }]);
  });

  it("on: sends the chosen time and the prepared days; nothing on the web", async () => {
    const mem = withJuz(30);
    store(startPlan(emptyPlan(NOW), settings(), "balanced-review", {}, null, NOW, mem.ranges), mem, "balanced-review");
    saveHifzNotifySettings({ enabled: true, time: "05:45" });
    await syncHifzNotices();
    expect(native.calls[0]).toMatchObject({ enabled: true, minutes: 5 * 60 + 45 });
    expect(native.calls[0].notices.length).toBeGreaterThan(0);
    native.available = false;
    await syncHifzNotices();
    expect(native.calls).toHaveLength(1);
  });

  it("re-sends after a save of the plan, the map or the method, and after a settings change", async () => {
    vi.useFakeTimers();
    const mem = withJuz(30);
    const plan = startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0 }), "balanced-review", {}, null, NOW, mem.ranges);
    store(plan, mem, "balanced-review");
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    const stop = startHifzNotifySync();
    await vi.runAllTimersAsync();
    const first = native.calls.length;
    expect(first).toBe(1);
    // A burst of saves (as when a task is rated) becomes one sync.
    saveHifzPlan(plan);
    notifyHifzChanged();
    notifyHifzChanged();
    await vi.advanceTimersByTimeAsync(400);
    expect(native.calls.length).toBe(first + 1);
    saveHifzNotifySettings({ enabled: true, time: "08:00" });
    await vi.runAllTimersAsync();
    expect(native.calls.at(-1)!.minutes).toBe(8 * 60);
    stop();
    const count = native.calls.length;
    notifyHifzChanged();
    await vi.runAllTimersAsync();
    expect(native.calls.length).toBe(count);
  });

  it("re-sends after a recall-test result is saved (it can bring a page's due date forward)", async () => {
    vi.useFakeTimers();
    const mem = withJuz(30);
    store(startPlan(emptyPlan(NOW), settings({ newDaysPerWeek: 0 }), "balanced-review", {}, null, NOW, mem.ranges), mem, "balanced-review");
    saveHifzNotifySettings({ enabled: true, time: "07:00" });
    const stop = startHifzNotifySync();
    await vi.runAllTimersAsync();
    const before = native.calls.length;
    saveHifzTests(loadHifzTests());
    await vi.advanceTimersByTimeAsync(400);
    expect(native.calls.length).toBe(before + 1);
    stop();
  });
});
