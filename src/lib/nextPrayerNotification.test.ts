// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  android: true,
  setNextPrayer: vi.fn(async (_o: { enabled: boolean; entries: { prayer: string; at: number; title: string; text: string }[] }) => {}),
  setSchedule: vi.fn(async () => ({ nextAt: null, exact: true, notifications: true })),
}));
vi.mock("@capacitor/core", async (importOriginal) => {
  const real = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...real,
    Capacitor: { ...real.Capacitor, isNativePlatform: () => native.android, getPlatform: () => (native.android ? "android" : "web") },
    registerPlugin: (name: string) =>
      name === "PrayerNotifications"
        ? {
            setSchedule: native.setSchedule,
            setNextPrayer: native.setNextPrayer,
            getStatus: vi.fn(async () => ({ nextAt: null, exact: true, notifications: true, adhanLast: { regular: null, fajr: null } })),
            requestPermissions: vi.fn(async () => ({})),
            stopAdhan: vi.fn(async () => {}),
          }
        : real.registerPlugin(name),
  };
});

import { buildNextPrayerEntries, loadNextPrayerNotification, saveNextPrayerNotification } from "./nextPrayerNotification";
import { syncNextPrayerNotification, syncPrayerNotifications } from "./prayerNotifications";
import { knownPrayerLocation, upcomingAdhanTimes, upcomingPrayerTimes } from "./prayerSchedule";
import { calculatePrayerDay, formatPrayerTime } from "./prayerTimes";
import { getNextPrayer } from "./nextPrayer";
import { addDays, localDateIn } from "./locationTime";
import { saveManualLocation } from "./locationSettings";
import { saveAdhanDayTimes } from "./weeklySchedule";

const KUWAIT = { source: "manual" as const, latitude: 29.3759, longitude: 47.9774, timezone: "Asia/Kuwait", countryCode: "KW", cityNameAr: "الكويت", cityNameEn: "Kuwait" };
const settle = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  native.android = true;
  native.setNextPrayer.mockClear();
  saveManualLocation(KUWAIT);
});

describe("the next-prayer notification's prayers", () => {
  it("is off until switched on, and remembered", () => {
    expect(loadNextPrayerNotification()).toBe(false);
    saveNextPrayerNotification(true);
    expect(loadNextPrayerNotification()).toBe(true);
  });

  it("starts with the same next prayer and time as the Prayer Times card, at every hour of a day", () => {
    const location = knownPrayerLocation()!;
    for (let h = 0; h < 24; h++) {
      const now = new Date(Date.UTC(2026, 9, 10, h, 7));
      const today = localDateIn(now, location.timezone);
      const card = getNextPrayer(calculatePrayerDay(location, today).times, calculatePrayerDay(location, addDays(today, 1)).times.fajr, now);
      const [first] = buildNextPrayerEntries(now, "ar", location);
      expect(first.prayer, `hour ${h}`).toBe(card.key);
      expect(first.at, `hour ${h}`).toBe(card.time.getTime());
    }
  });

  it("is every prayer still ahead, in order, from the one prayer schedule — never Shuruq", () => {
    const location = knownPrayerLocation()!;
    const now = new Date("2026-10-10T08:00:00Z");
    const entries = buildNextPrayerEntries(now, "ar", location, 3);
    const expected = upcomingPrayerTimes(now, location, 3).filter((p) => p.at > now.getTime());
    expect(entries.map((e) => [e.prayer, e.at])).toEqual(expected.map((p) => [p.prayer, p.at]));
    expect(entries.every((e, i) => i === 0 || e.at > entries[i - 1].at)).toBe(true);
  });

  it("names the prayer and its own time (not a weekday's later Adhan time), in the app's language", () => {
    const location = knownPrayerLocation()!;
    const now = new Date("2026-10-10T08:00:00Z");
    // A later Adhan time for Asr on every weekday must not move the prayer's time here.
    saveAdhanDayTimes("asr", Array(7).fill("16:30"));
    const delayed = upcomingAdhanTimes(now, location, 1).find((p) => p.prayer === "asr" && p.at > now.getTime())!;
    expect(delayed.at).toBeGreaterThan(delayed.prayerAt); // the delay is really in effect
    const [ar] = buildNextPrayerEntries(now, "ar", location).filter((e) => e.prayer === "asr");
    const time = formatPrayerTime(new Date(ar.at), location.timezone);
    expect(ar.at).toBe(delayed.prayerAt);
    expect(ar.title).toBe(`العصر · ${time}`);
    expect(ar.text).toBe("يبقى على صلاة العصر");
    const [en] = buildNextPrayerEntries(now, "en", location).filter((e) => e.prayer === "asr");
    expect(en.title).toBe(`Asr · ${time}`);
    expect(en.text).toBe("Time left until Asr");
  });

  it("is nothing while the user's location isn't known", () => {
    expect(buildNextPrayerEntries(new Date(), "ar", null)).toEqual([]);
  });
});

describe("handing it to Android", () => {
  it("sends the prayers when on, and turns it off (with nothing) when off", async () => {
    await syncNextPrayerNotification(new Date("2026-10-10T08:00:00Z"), "ar");
    expect(native.setNextPrayer).toHaveBeenLastCalledWith({ enabled: false, entries: [] });
    saveNextPrayerNotification(true);
    await syncNextPrayerNotification(new Date("2026-10-10T08:00:00Z"), "ar");
    const sent = native.setNextPrayer.mock.calls.at(-1)![0];
    expect(sent.enabled).toBe(true);
    expect(sent.entries[0].prayer).toBe("dhuhr");
  });

  it("follows every prayer-notification sync, even with the prayer alerts' master switch off", async () => {
    saveNextPrayerNotification(true);
    await syncPrayerNotifications(new Date("2026-10-10T08:00:00Z"), "ar");
    await settle();
    expect(native.setNextPrayer).toHaveBeenCalledTimes(1);
    expect(native.setNextPrayer.mock.calls[0][0].enabled).toBe(true);
  });

  it("does nothing off Android", async () => {
    native.android = false;
    saveNextPrayerNotification(true);
    await syncNextPrayerNotification();
    expect(native.setNextPrayer).not.toHaveBeenCalled();
  });
});
