// @vitest-environment jsdom
// Encouragement & Dhikr reminders: the approved messages (Arabic and English) exactly as approved, in the interface's language, the times by period,
// the quiet hours and interval, today's Adhkar progress (reading, listening, partial) and the reading
// session. What is posted at each time is decided natively (EncouragementPlanTest.kt).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import approvedFile from "../../docs/DITHAR-Encouragement-Messages-v1.md?raw";
import { ENCOURAGEMENT_MESSAGES } from "../data/encouragementMessages";
import type { PrayerLocation } from "./prayerTimes";
import { KUWAIT_CITY_COORDINATES } from "./prayerTimes";
import { buildEncouragementPayload, buildEncouragementSlots, dayPeriods, DEFAULT_ENCOURAGEMENT_SETTINGS, loadEncouragementSettings, saveEncouragementSettings } from "./encouragementReminders";
import type { EncouragementSettings } from "./encouragementReminders";
import { clearAllStats, getWirdProgress, recordAudioListening, recordListenedSessions, recordWirdComplete, recordWrittenRepetition, todayLocalDate } from "./stats";
import { localDateIn } from "./locationTime";

const kuwait: PrayerLocation = { coordinates: KUWAIT_CITY_COORDINATES, timezone: "Asia/Kuwait", country: "KW" };
const on: EncouragementSettings = { ...DEFAULT_ENCOURAGEMENT_SETTINGS, enabled: true };
// 2026-11-27 00:30 in Kuwait (UTC+3).
const now = new Date(Date.UTC(2026, 10, 26, 21, 30));

/** The approved file's messages, read independently of the generator: language → number → text and section. */
function approved(): Record<"ar" | "en", Map<number, { text: string; section: number }>> {
  const out = { ar: new Map<number, { text: string; section: number }>(), en: new Map<number, { text: string; section: number }>() };
  let lang: "ar" | "en" | null = null;
  let section = 0;
  for (const line of approvedFile.split("\n")) {
    if (line === "# Arabic") lang = "ar";
    else if (line === "# English") lang = "en";
    else if (line.startsWith("------")) lang = null;
    const h = /^## (\d)\. /.exec(line);
    if (h && lang) section = Number(h[1]);
    const m = /^(\d+)\.\s+(.*)$/.exec(line);
    if (lang && section && m) out[lang].set(Number(m[1]), { text: m[2].trim(), section });
  }
  return out;
}

const SECTIONS = ["morning", "daytime", "evening", "night", "hereafter", "hope"];
const REMOVED_44 = "لا تنسَ أذكار النوم؛ فهي من هدي النبي ﷺ الذي نحرص على اتباعه.";
const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

describe("the approved messages", () => {
  it("are the file's 59, in Arabic and in English, word for word, in its six categories", () => {
    const file = approved();
    expect(file.ar.size).toBe(59);
    expect(file.en.size).toBe(59);
    expect(ENCOURAGEMENT_MESSAGES).toHaveLength(59);
    expect(ENCOURAGEMENT_MESSAGES.map((m) => m.id)).toEqual(Array.from({ length: 59 }, (_, i) => i + 1));
    for (const m of ENCOURAGEMENT_MESSAGES) {
      expect(m.ar, `#${m.id} ar`).toBe(file.ar.get(m.id)!.text);
      expect(m.en, `#${m.id} en`).toBe(file.en.get(m.id)!.text);
      expect(m.category, `#${m.id}`).toBe(SECTIONS[file.ar.get(m.id)!.section - 1]);
      // The English version sits in the same category as its Arabic.
      expect(file.en.get(m.id)!.section, `#${m.id}`).toBe(file.ar.get(m.id)!.section);
    }
    const count = (c: string) => ENCOURAGEMENT_MESSAGES.filter((m) => m.category === c).length;
    expect(SECTIONS.map(count)).toEqual([12, 12, 12, 7, 10, 6]);
  });

  it("each language is itself: Arabic text in Arabic, English text with no Arabic in it", () => {
    for (const m of ENCOURAGEMENT_MESSAGES) {
      expect(hasArabic(m.ar), `#${m.id}`).toBe(true);
      expect(hasArabic(m.en), `#${m.id}: ${m.en}`).toBe(false);
      expect(m.en.trim().length, `#${m.id}`).toBeGreaterThan(20);
    }
  });

  it("message 44 is gone from both libraries and from the approved file — not replaced", () => {
    expect(approvedFile).not.toContain(REMOVED_44);
    expect(approvedFile).not.toContain("هدي النبي");
    expect(ENCOURAGEMENT_MESSAGES.some((m) => m.ar === REMOVED_44 || m.ar.includes("أذكار النوم"))).toBe(false);
    expect(ENCOURAGEMENT_MESSAGES.some((m) => /sleep adhkar|guidance of the Prophet/i.test(m.en))).toBe(false);
    // Nothing in either language attributes anything to the Prophet ﷺ.
    for (const m of ENCOURAGEMENT_MESSAGES) {
      expect(m.ar, `#${m.id}`).not.toMatch(/النبي|ﷺ|رسول الله/);
      expect(m.en, `#${m.id}`).not.toMatch(/Prophet|ﷺ|Messenger/);
    }
    // The night category is the one that shrank: 8 → 7.
    expect(ENCOURAGEMENT_MESSAGES.filter((m) => m.category === "night").map((m) => m.id)).toEqual([37, 38, 39, 40, 41, 42, 43]);
  });

  it("only message 56 («ربما فاتك ورد اليوم») waits for a day without a completed wird", () => {
    expect(ENCOURAGEMENT_MESSAGES.filter((m) => m.onlyWithoutWirdToday).map((m) => m.id)).toEqual([56]);
    expect(ENCOURAGEMENT_MESSAGES.find((m) => m.id === 56)!.ar.startsWith("ربما فاتك ورد اليوم")).toBe(true);
  });

  it("the Arabic interface gets Arabic reminders under Arabic titles; the English interface English ones under English titles", () => {
    const ar = buildEncouragementPayload(now, "ar", on, kuwait);
    const en = buildEncouragementPayload(now, "en", on, kuwait);
    expect(ar.messages).toHaveLength(59);
    expect(en.messages).toHaveLength(59);
    for (const m of ar.messages) expect(m.text, `#${m.id}`).toBe(ENCOURAGEMENT_MESSAGES.find((x) => x.id === m.id)!.ar);
    for (const m of en.messages) expect(m.text, `#${m.id}`).toBe(ENCOURAGEMENT_MESSAGES.find((x) => x.id === m.id)!.en);
    expect(ar.messages.every((m) => hasArabic(m.text))).toBe(true);
    expect(en.messages.some((m) => hasArabic(m.text))).toBe(false);
    expect(Object.values(ar.titles).every(hasArabic)).toBe(true);
    expect(Object.values(en.titles).some(hasArabic)).toBe(false);
    expect(ar.language).toBe("ar");
    expect(en.language).toBe("en");
    // Same messages, same categories and flags in both: only the text's language differs.
    expect(en.messages.map(({ id, category, onlyWithoutWirdToday }) => ({ id, category, onlyWithoutWirdToday }))).toEqual(
      ar.messages.map(({ id, category, onlyWithoutWirdToday }) => ({ id, category, onlyWithoutWirdToday })),
    );
    // And the same times: scheduling doesn't depend on the language.
    expect(en.slots).toEqual(ar.slots);
  });

  it("go out with no source or attribution: only an interface title and the message", () => {
    const p = buildEncouragementPayload(now, "ar", on, kuwait);
    for (const m of p.messages) expect(Object.keys(m).sort()).toEqual(["category", "id", "onlyWithoutWirdToday", "text"]);
    expect(p.titles).toEqual({ morning: "أذكار الصباح", evening: "أذكار المساء", general: "تذكير بذكر الله" });
    expect(buildEncouragementPayload(now, "en", on, kuwait).titles).toEqual({ morning: "Morning Adhkar", evening: "Evening Adhkar", general: "Remember Allah" });
  });
});

describe("the times", () => {
  it("none when off or without a known location", () => {
    expect(buildEncouragementSlots(now, DEFAULT_ENCOURAGEMENT_SETTINGS, kuwait)).toEqual([]);
    expect(buildEncouragementSlots(now, on, null)).toEqual([]);
  });

  it("every 2 or 3 hours, only inside the permitted period (quiet hours outside it)", () => {
    for (const interval of [120, 180] as const) {
      const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: interval, startTime: "07:00", endTime: "22:00" }, kuwait, 2);
      expect(slots.length).toBeGreaterThan(0);
      for (const s of slots) {
        const local = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(s.at));
        const [h, m] = local.split(":").map(Number);
        const minutes = h * 60 + m;
        expect(minutes, local).toBeGreaterThanOrEqual(7 * 60);
        expect(minutes, local).toBeLessThanOrEqual(22 * 60);
        expect((minutes - 7 * 60) % interval, local).toBe(0);
      }
      const keys = slots.map((s) => s.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(buildEncouragementSlots(now, { ...on, startTime: "22:00", endTime: "07:00" }, kuwait)).toEqual([]);
  });

  it("each in its period by the day's prayer times — morning Fajr→Dhuhr, evening Asr→Isha — and valid only until its period ends or the next time", () => {
    const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: 120, startTime: "05:00", endTime: "23:00" }, kuwait, 1);
    const periods = dayPeriods({ year: 2026, month: 11, day: 27 }, kuwait)!;
    const today = slots.filter((s) => s.key.startsWith("enc:2026-11-27:"));
    expect(new Set(today.map((s) => s.period))).toEqual(new Set(["late", "morning", "daytime", "evening", "night"]));
    for (const s of slots) {
      const range = periods.find((p) => p.period === s.period)!;
      if (s.key.startsWith("enc:2026-11-27:")) {
        expect(s.at, s.key).toBeGreaterThanOrEqual(range.start);
        expect(s.at, s.key).toBeLessThan(range.end);
        expect(s.until, s.key).toBeLessThanOrEqual(range.end);
      }
      expect(s.until, s.key).toBeGreaterThan(s.at);
    }
    for (let i = 0; i + 1 < today.length; i++) expect(today[i].until).toBeLessThanOrEqual(today[i + 1].at);
    // Kuwait, late November: 05:00 is before Fajr+30 min (late), 07:00 is morning, 13:00 daytime, 17:00 evening, 21:00 night.
    const at = (hhmm: string) => today.find((s) => s.key.endsWith(":" + hhmm))?.period;
    expect([at("0500"), at("0700"), at("1300"), at("1700"), at("2100")]).toEqual(["late", "morning", "daytime", "evening", "night"]);
  });

  it("follow the location's time zone and the coming days", () => {
    const slots = buildEncouragementSlots(now, on, kuwait);
    const days = new Set(slots.map((s) => s.key.slice(4, 14)));
    expect(days.size).toBeGreaterThanOrEqual(10);
    expect(slots.every((s) => s.at > now.getTime())).toBe(true);
  });
});

describe("the quiet lock-screen card (the default display)", () => {
  beforeEach(() => localStorage.clear());

  it("is the default — for a new install and for settings saved before it existed — and the alert stays a choice", () => {
    expect(DEFAULT_ENCOURAGEMENT_SETTINGS.display).toBe("card");
    expect(loadEncouragementSettings().display).toBe("card");
    localStorage.setItem("dithar:encouragement:v1", JSON.stringify({ enabled: true, intervalMinutes: 120, startTime: "07:00", endTime: "22:00" }));
    expect(loadEncouragementSettings()).toMatchObject({ enabled: true, intervalMinutes: 120, display: "card" });
    saveEncouragementSettings({ ...on, display: "alert" });
    expect(loadEncouragementSettings().display).toBe("alert");
    localStorage.setItem("dithar:encouragement:v1", JSON.stringify({ ...on, display: "banner" }));
    expect(loadEncouragementSettings().display).toBe("card");
  });

  it("tells native the display, with the same messages and times either way", () => {
    const card = buildEncouragementPayload(now, "ar", { ...on, display: "card" }, kuwait);
    const alert = buildEncouragementPayload(now, "ar", { ...on, display: "alert" }, kuwait);
    expect(card.display).toBe("card");
    expect(alert.display).toBe("alert");
    expect(card.messages).toEqual(alert.messages);
    expect(card.slots).toEqual(alert.slots);
    expect(card.messages).toHaveLength(59);
  });

  it("every time carries the end of that day's permitted hours, so the card is gone outside them", () => {
    const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: 180, startTime: "07:00", endTime: "22:00" }, kuwait, 2);
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit", hour12: false });
    for (const s of slots) {
      expect(s.quietAt, s.key).toBeDefined();
      expect(fmt.format(new Date(s.quietAt!)), s.key).toBe("22:00");
      expect(s.quietAt!, s.key).toBeGreaterThanOrEqual(s.at);
      // The same local day as the time itself.
      expect(s.quietAt! - s.at, s.key).toBeLessThan(24 * 3_600_000);
    }
  });

  it("every time carries its period's end, so the card can stay until then if a later alarm is held back", () => {
    const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: 120, startTime: "07:00", endTime: "22:00" }, kuwait, 2);
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      expect(s.periodEnd, s.key).toBeDefined();
      const period = dayPeriodsFor(s.at).find((p) => p.period === s.period)!;
      expect(s.periodEnd, s.key).toBe(period.end);
      // The alert's validity is unchanged: the next time or the period's end, whichever is first.
      expect(s.until, s.key).toBeLessThanOrEqual(s.periodEnd!);
    }
  });

  it("the day's last morning time stays until the end of the permitted hours (09:00–12:00, every 2 hours)", () => {
    const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: 120, startTime: "09:00", endTime: "12:00" }, kuwait, 2);
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuwait", hour: "2-digit", minute: "2-digit", hour12: false });
    const days = new Set(slots.map((s) => s.key.slice(4, 14)));
    expect(days.size).toBeGreaterThanOrEqual(2);
    for (const day of days) {
      const [nine, eleven] = slots.filter((s) => s.key.slice(4, 14) === day);
      if (!nine || !eleven) continue; // today's 09:00 may already be past
      const morningEnd = dayPeriodsFor(nine.at).find((p) => p.period === "morning")!.end;
      // Kuwait, late November: the morning period ends before 12:00 (Dhuhr − 30 min).
      expect(morningEnd).toBeLessThan(nine.quietAt!);
      expect([nine.period, eleven.period]).toEqual(["morning", "morning"]);
      // 09:00 is unchanged: until 11:00, its period's end as before.
      expect(fmt.format(new Date(nine.until))).toBe("11:00");
      expect(nine.periodEnd).toBe(morningEnd);
      // 11:00, the last: until 12:00, not the morning period's end.
      expect(fmt.format(new Date(eleven.until))).toBe("12:00");
      expect(fmt.format(new Date(eleven.periodEnd!))).toBe("12:00");
    }
  });

  it("a last time outside the morning keeps its period's end", () => {
    const slots = buildEncouragementSlots(now, { ...on, intervalMinutes: 120, startTime: "13:00", endTime: "16:00" }, kuwait, 1);
    for (const s of slots) {
      const period = dayPeriodsFor(s.at).find((p) => p.period === s.period)!;
      expect(s.period, s.key).not.toBe("morning");
      expect(s.periodEnd, s.key).toBe(period.end);
      expect(s.until, s.key).toBeLessThanOrEqual(period.end);
    }
  });
});

function dayPeriodsFor(at: number) {
  const date = localDateIn(new Date(at), kuwait.timezone);
  return dayPeriods(date, kuwait)!;
}

describe("settings", () => {
  beforeEach(() => localStorage.clear());
  it("off by default; only 2 or 3 hours", () => {
    expect(loadEncouragementSettings().enabled).toBe(false);
    saveEncouragementSettings({ ...on, intervalMinutes: 60 as unknown as 120 });
    expect(loadEncouragementSettings().intervalMinutes).toBe(180);
    saveEncouragementSettings({ ...on, intervalMinutes: 120 });
    expect(loadEncouragementSettings()).toMatchObject({ enabled: true, intervalMinutes: 120 });
  });
});

describe("today's Adhkar progress (the app's own records)", () => {
  beforeEach(() => {
    localStorage.clear();
    clearAllStats();
  });
  const today = () => getWirdProgress(todayLocalDate());

  it("nothing recorded — opening a screen records nothing — is none", () => {
    expect(today()).toEqual({ morning: "none", evening: "none" });
  });

  it("Morning Adhkar read to the end is done", () => {
    recordWrittenRepetition("morning", "1");
    recordWirdComplete("morning");
    expect(today()).toEqual({ morning: "done", evening: "none" });
  });

  it("Morning Adhkar heard to the end (a whole session) is done", () => {
    recordListenedSessions([{ category: "morning", eventId: "native-session-complete:morning:x" }]);
    expect(today().morning).toBe("done");
  });

  it("Evening Adhkar by reading, and by listening, are done", () => {
    recordWirdComplete("evening");
    expect(today().evening).toBe("done");
    clearAllStats();
    recordListenedSessions([{ category: "evening", eventId: "native-session-complete:evening:y" }]);
    expect(today().evening).toBe("done");
  });

  it("begun but not completed — some repetitions read, or a recording heard in part — is partial, never done", () => {
    recordWrittenRepetition("morning", "3");
    expect(today().morning).toBe("partial");
    const at = new Date();
    const stamp = { ts: at.getTime(), localDate: todayLocalDate(), localTime: at.toTimeString().slice(0, 8), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    recordAudioListening([{ category: "evening", dhikrId: "e1", eventId: "listen:1", part: 0, listenedMs: 4_000, occurredAt: stamp }]);
    expect(today().evening).toBe("partial");
    // Other categories don't count.
    clearAllStats();
    recordWrittenRepetition("prayer", "1");
    expect(today()).toEqual({ morning: "none", evening: "none" });
  });

  it("is pushed with the times", () => {
    recordWirdComplete("morning");
    const p = buildEncouragementPayload(now, "ar", on, kuwait);
    expect(p.progress).toEqual({ date: todayLocalDate(), morning: "done", evening: "none" });
  });
});

describe("the reading session", () => {
  const calls: { readingUntil: number }[] = [];
  beforeEach(() => {
    calls.length = 0;
    vi.resetModules();
    vi.useFakeTimers();
    vi.doMock("./remindersNative", () => ({
      isRemindersNativeAvailable: () => true,
      RemindersNative: { setEncouragementActivity: (o: { readingUntil: number }) => (calls.push(o), Promise.resolve()) },
    }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.doUnmock("./remindersNative");
  });

  it("open: native is told it lasts a few minutes more, every minute; closed: at once", async () => {
    const { reportReadingSession, READING_HOLD_MS } = await import("./encouragementActivity");
    let t = 1_000_000;
    reportReadingSession(true, () => t);
    expect(calls.at(-1)).toEqual({ readingUntil: 1_000_000 + READING_HOLD_MS });
    t += 60_000;
    vi.advanceTimersByTime(60_000);
    expect(calls.at(-1)).toEqual({ readingUntil: 1_060_000 + READING_HOLD_MS });
    reportReadingSession(false);
    expect(calls.at(-1)).toEqual({ readingUntil: 0 });
    const n = calls.length;
    vi.advanceTimersByTime(5 * 60_000);
    expect(calls.length).toBe(n);
  });
});

describe("a language change", () => {
  const pushed: { language: string; messages: { text: string }[]; titles: Record<string, string> }[] = [];
  beforeEach(() => {
    pushed.length = 0;
    localStorage.clear();
    vi.resetModules();
    vi.doMock("./remindersNative", async (importOriginal) => ({
      ...(await importOriginal<typeof import("./remindersNative")>()),
      isRemindersNativeAvailable: () => true,
      RemindersNative: { setEncouragement: (p: (typeof pushed)[number]) => (pushed.push(p), Promise.resolve({ nextAt: null })) },
    }));
  });
  afterEach(() => vi.doUnmock("./remindersNative"));

  it("re-sends the reminders in the newly chosen language (what App.tsx calls when the language changes)", async () => {
    const { syncEncouragementReminders } = await import("./remindersSync");
    localStorage.setItem("dithar:appearance:language:v1", "ar");
    await syncEncouragementReminders();
    localStorage.setItem("dithar:appearance:language:v1", "en");
    await syncEncouragementReminders();
    expect(pushed.map((p) => p.language)).toEqual(["ar", "en"]);
    expect(pushed[0].messages.every((m) => /[؀-ۿ]/.test(m.text))).toBe(true);
    expect(pushed[1].messages.some((m) => /[؀-ۿ]/.test(m.text))).toBe(false);
    expect(pushed[1].titles.general).toBe("Remember Allah");
  });
});
