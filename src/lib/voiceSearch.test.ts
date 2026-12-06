// @vitest-environment jsdom
// Voice search (lib/voiceSearch.ts): one spoken query through the browser's
// recognizer or the Android plugin — and nothing shared with Voice Tasbeeh.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import voiceSearchSource from "./voiceSearch.ts?raw";

const native = vi.hoisted(() => ({
  android: false,
  listeners: new Map<string, ((e: unknown) => void)[]>(),
  startSession: vi.fn(async (_o: { sessionId: string; language: string; recognitionSounds?: boolean }) => {}),
  stopSession: vi.fn(async () => {}),
  abortSession: vi.fn(async () => {}),
}));
vi.mock("./voiceRecognitionNative", () => ({
  isNativeVoiceRecognitionAvailable: () => native.android,
  VoiceRecognitionNative: {
    startSession: native.startSession,
    stopSession: native.stopSession,
    abortSession: native.abortSession,
    addListener: async (name: string, fn: (e: unknown) => void) => {
      native.listeners.set(name, [...(native.listeners.get(name) ?? []), fn]);
      return { remove: async () => native.listeners.set(name, (native.listeners.get(name) ?? []).filter((f) => f !== fn)) };
    },
  },
}));

import { startVoiceSearch, voiceSearchError, voiceSearchSupported } from "./voiceSearch";
import type { VoiceSearchHandlers } from "./voiceSearch";

/** A stand-in for the browser's SpeechRecognition. */
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  continuous = true;
  interimResults = false;
  maxAlternatives = 5;
  onstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onresult: ((ev: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null;
  onerror: ((ev: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.started = true;
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.onend?.();
  }
  say(text: string, isFinal: boolean) {
    this.onresult?.({ results: [{ isFinal, 0: { transcript: text } }] });
  }
}

function handlers() {
  const log: string[] = [];
  const h: VoiceSearchHandlers = {
    onListening: () => log.push("listening"),
    onProcessing: () => log.push("processing"),
    onText: (t, f) => log.push(`text:${t}:${f}`),
    onError: (e) => log.push(`error:${e}`),
    onEnd: () => log.push("end"),
  };
  return { h, log };
}

const emit = (name: string, e: unknown) => (native.listeners.get(name) ?? []).forEach((f) => f(e));

beforeEach(() => {
  native.android = false;
  native.listeners.clear();
  vi.clearAllMocks();
  (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
});
afterEach(() => {
  delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
});

describe("support", () => {
  it("is available with a browser recognizer or on Android, and not otherwise", () => {
    expect(voiceSearchSupported()).toBe(true);
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    expect(voiceSearchSupported()).toBe(false);
    native.android = true;
    expect(voiceSearchSupported()).toBe(true);
  });

  it("explains the recognizers' error codes", () => {
    expect(voiceSearchError("not-allowed")).toBe("denied");
    expect(voiceSearchError("no-speech")).toBe("no-speech");
    expect(voiceSearchError("network")).toBe("network");
    expect(voiceSearchError("audio-capture")).toBe("no-mic");
    expect(voiceSearchError("service-not-allowed")).toBe("failed");
  });
});

describe("in a browser", () => {
  it("listens once in the chosen language, passing the words on as they come and when final", () => {
    const { h, log } = handlers();
    startVoiceSearch("ar", h);
    const r = FakeRecognition.last!;
    expect(r).toMatchObject({ lang: "ar-SA", continuous: false, interimResults: true, maxAlternatives: 1, started: true });
    r.say("سورة", false);
    r.onspeechend!();
    r.say("سورة الكهف", true);
    r.onend!();
    expect(log).toEqual(["listening", "text:سورة:false", "processing", "text:سورة الكهف:true", "end"]);
    startVoiceSearch("en", handlers().h);
    expect(FakeRecognition.last!.lang).toBe("en-US");
  });

  it("reports a refused microphone, and cancel drops what was said", () => {
    const { h, log } = handlers();
    startVoiceSearch("ar", h);
    FakeRecognition.last!.onerror!({ error: "not-allowed" });
    FakeRecognition.last!.onend!();
    expect(log).toEqual(["listening", "error:denied", "end"]);
    const b = handlers();
    const s = startVoiceSearch("ar", b.h);
    s.cancel();
    FakeRecognition.last!.say("late", true);
    expect(b.log).toEqual(["listening", "end"]);
  });
});

describe("on Android", () => {
  beforeEach(() => {
    native.android = true;
  });

  it("uses its own named session, leaves the listening sounds alone, and ignores other sessions' events", async () => {
    const { h, log } = handlers();
    startVoiceSearch("en", h);
    await Promise.resolve();
    expect(native.startSession).toHaveBeenCalledTimes(1);
    const options = native.startSession.mock.calls[0][0];
    expect(options.sessionId).toMatch(/^search-/);
    expect(options).toMatchObject({ language: "en-US", recognitionSounds: true });
    // Voice Tasbeeh's continuous listening is never asked for by Global Voice Search.
    expect((options as { continuous?: boolean }).continuous).toBeUndefined();
    emit("result", { sessionId: "native-tasbeeh-1", text: "subhan allah", isFinal: true });
    emit("sessionStart", { sessionId: options.sessionId });
    emit("result", { sessionId: options.sessionId, text: "mercy", isFinal: true });
    emit("sessionEnd", { sessionId: options.sessionId });
    expect(log).toEqual(["listening", "text:mercy:true", "end"]);
  });

  it("a refused permission ends the session with a clear error", async () => {
    native.startSession.mockRejectedValueOnce(new Error("Microphone permission was denied"));
    const { h, log } = handlers();
    startVoiceSearch("ar", h);
    await new Promise((r) => setTimeout(r, 0));
    expect(log).toEqual(["error:denied", "end"]);
  });

  it("stop asks the recognizer to finish; cancel aborts at once", async () => {
    const s = startVoiceSearch("ar", handlers().h);
    s.stop();
    expect(native.stopSession).toHaveBeenCalledTimes(1);
    const { h, log } = handlers();
    startVoiceSearch("ar", h).cancel();
    expect(native.abortSession).toHaveBeenCalledTimes(1);
    expect(log).toEqual(["end"]);
  });
});

describe("independent of Voice Tasbeeh", () => {
  it("imports nothing of Voice Tasbeeh, and never reads or writes its Recognition Sounds setting", () => {
    const source = voiceSearchSource;
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    expect(imports.some((i) => /tasbeeh|nativeSpeechRecognitionAdapter/i.test(i))).toBe(false);
    const get = vi.spyOn(Storage.prototype, "getItem");
    const set = vi.spyOn(Storage.prototype, "setItem");
    const s = startVoiceSearch("ar", handlers().h);
    s.cancel();
    expect([...get.mock.calls, ...set.mock.calls].some(([k]) => String(k).includes("tasbeeh"))).toBe(false);
  });
});

describe("watchdogs", () => {
  it("a recognizer that never opens the microphone ends with an error instead of hanging", async () => {
    vi.useFakeTimers();
    class Silent extends FakeRecognition {
      start() {}
    }
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = Silent;
    const { h, log } = handlers();
    startVoiceSearch("ar", h);
    vi.advanceTimersByTime(8000);
    expect(log).toEqual(["error:failed", "end"]);
    vi.useRealTimers();
  });

  it("listening stops by itself after a while, keeping what was said", () => {
    vi.useFakeTimers();
    const { h, log } = handlers();
    startVoiceSearch("ar", h);
    FakeRecognition.last!.say("الكهف", false);
    vi.advanceTimersByTime(15000);
    expect(log).toEqual(["listening", "text:الكهف:false", "end"]);
    vi.useRealTimers();
  });
});
