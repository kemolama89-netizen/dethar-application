// @vitest-environment jsdom
// What the «السبحة» tab opens (2026-12-04): the floating counter where it can run, the in-app one otherwise.
import { beforeEach, describe, expect, it, vi } from "vitest";

const available = vi.hoisted(() => ({ value: true }));
vi.mock("./floatingTasbeehBridge", () => ({
  isFloatingTasbeehAvailable: () => available.value,
  FloatingTasbeeh: {
    isOverlayPermissionGranted: vi.fn().mockResolvedValue({ granted: true }),
    requestOverlayPermission: vi.fn().mockResolvedValue({ granted: true }),
    activate: vi.fn().mockResolvedValue({ shown: true }),
  },
}));
import { FloatingTasbeeh } from "./floatingTasbeehBridge";
import { markFloatingHintSeen, overlayPermissionDeclined, saveFloatingPreferred, saveOverlayPermissionDeclined, saveVoicePreferred, showFloatingTasbeeh, tasbeehLaunchTarget } from "./tasbeehLaunch";

beforeEach(() => {
  localStorage.clear();
  available.value = true;
  vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockClear().mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockClear().mockResolvedValue({ granted: true });
  vi.mocked(FloatingTasbeeh.activate).mockClear().mockResolvedValue({ shown: true });
});

describe("tasbeehLaunchTarget", () => {
  it("web, iOS: always the in-app counter", () => {
    available.value = false;
    expect(tasbeehLaunchTarget()).toBe("in-app");
  });

  it("Android: the one-time hint first, then the floating counter", () => {
    expect(tasbeehLaunchTarget()).toBe("hint");
    markFloatingHintSeen();
    expect(tasbeehLaunchTarget()).toBe("floating");
  });

  it("Android with «فوق التطبيقات» off, or Voice Tasbeeh on: the in-app counter", () => {
    markFloatingHintSeen();
    saveFloatingPreferred(false);
    expect(tasbeehLaunchTarget()).toBe("in-app");
    saveFloatingPreferred(true);
    saveVoicePreferred(true);
    expect(tasbeehLaunchTarget()).toBe("in-app");
  });
});

describe("showFloatingTasbeeh", () => {
  it("activates the floating counter (native reuses a running one)", async () => {
    expect(await showFloatingTasbeeh()).toBe("floating");
    expect(FloatingTasbeeh.activate).toHaveBeenCalledTimes(1);
    expect(FloatingTasbeeh.requestOverlayPermission).not.toHaveBeenCalled();
  });

  it("the floating counter can't appear though permitted (native refused it): in-app", async () => {
    vi.mocked(FloatingTasbeeh.activate).mockResolvedValue({ shown: false });
    expect(await showFloatingTasbeeh()).toBe("in-app");
    expect(FloatingTasbeeh.requestOverlayPermission).not.toHaveBeenCalled();
  });

  // 2026-12-07: the permission is requested when needed, instead of falling back to the in-app counter for good.
  it("without the permission, the tab asks Android for it; granted → the floating counter", async () => {
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    expect(await showFloatingTasbeeh()).toBe("floating");
    expect(FloatingTasbeeh.requestOverlayPermission).toHaveBeenCalledTimes(1);
    expect(FloatingTasbeeh.activate).toHaveBeenCalledTimes(1);
    expect(overlayPermissionDeclined()).toBe(false);
  });

  it("refused → in-app now, and later taps go straight to the in-app counter without asking again", async () => {
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockResolvedValue({ granted: false });
    vi.mocked(FloatingTasbeeh.activate).mockResolvedValue({ shown: false });
    expect(await showFloatingTasbeeh()).toBe("in-app");
    expect(FloatingTasbeeh.activate).not.toHaveBeenCalled();
    expect(overlayPermissionDeclined()).toBe(true);
    vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockClear();
    expect(await showFloatingTasbeeh()).toBe("in-app");
    expect(FloatingTasbeeh.requestOverlayPermission).not.toHaveBeenCalled();
  });

  it("granted later outside the tab (Android's settings): floats again despite the earlier refusal", async () => {
    saveOverlayPermissionDeclined(true);
    // Native checks the permission itself on activate.
    expect(await showFloatingTasbeeh()).toBe("floating");
    expect(FloatingTasbeeh.requestOverlayPermission).not.toHaveBeenCalled();
  });

  it("the hint's «متابعة» asks even after an earlier refusal, and a grant clears it", async () => {
    saveOverlayPermissionDeclined(true);
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    expect(await showFloatingTasbeeh(true)).toBe("floating");
    expect(FloatingTasbeeh.requestOverlayPermission).toHaveBeenCalledTimes(1);
    expect(overlayPermissionDeclined()).toBe(false);
  });

  it("from the hint's «متابعة»: asks for the permission first; refused → in-app, and nothing is activated", async () => {
    vi.mocked(FloatingTasbeeh.isOverlayPermissionGranted).mockResolvedValue({ granted: false });
    vi.mocked(FloatingTasbeeh.requestOverlayPermission).mockResolvedValue({ granted: false });
    expect(await showFloatingTasbeeh(true)).toBe("in-app");
    expect(FloatingTasbeeh.activate).not.toHaveBeenCalled();
  });

  it("a bridge failure still ends on a counter: in-app", async () => {
    vi.mocked(FloatingTasbeeh.activate).mockRejectedValue(new Error("boom"));
    expect(await showFloatingTasbeeh()).toBe("in-app");
  });
});
