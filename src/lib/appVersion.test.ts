// The About page's version: the installed Android app's own, never a number in the web code.
import { describe, expect, it, vi, beforeEach } from "vitest";

const env = vi.hoisted(() => ({ native: false, info: { version: "1.0", build: "1" } as { version: string; build: string } | null }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => env.native } }));
vi.mock("@capacitor/app", () => ({ App: { getInfo: async () => { if (!env.info) throw new Error("unavailable"); return { name: "DITHAR", id: "com.dithar.app", ...env.info }; } } }));

import { loadAppVersion } from "./appVersion";

beforeEach(() => {
  env.native = false;
  env.info = { version: "1.0", build: "1" };
});

describe("app version", () => {
  it("is none on the web", async () => {
    expect(await loadAppVersion()).toBeNull();
  });
  it("is Android's versionName with its build", async () => {
    env.native = true;
    expect(await loadAppVersion()).toBe("1.0 (1)");
  });
  it("is none when Android can't tell", async () => {
    env.native = true;
    env.info = null;
    expect(await loadAppVersion()).toBeNull();
  });
});
