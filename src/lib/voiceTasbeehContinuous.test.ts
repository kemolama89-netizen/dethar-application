// @vitest-environment jsdom
//
// Voice Tasbeeh's continuous native listening (Android 13+ on-device, VoiceRecognitionPlugin.kt +
// ContinuousRecognition.kt): one native session hears phrase after phrase, each phrase with its own
// `segment` number. Driven through the REAL useVoiceTasbeeh hook, the REAL native adapter and the
// REAL matcher, with only the Capacitor plugin replaced — and the fallback (the default one-phrase
// recognizer, which sends no `segment`) through the very same path.
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";

type Listener = (data: Record<string, unknown>) => void;
const native = vi.hoisted(() => ({
  listeners: new Map<string, Set<(data: Record<string, unknown>) => void>>(),
  sessions: [] as { sessionId: string; language: string; recognitionSounds?: boolean; continuous?: boolean }[],
  stops: 0,
  aborts: 0,
}));

vi.mock("./voiceRecognitionNative", () => ({
  isNativeVoiceRecognitionAvailable: () => true,
  VoiceRecognitionNative: {
    isAvailable: vi.fn().mockResolvedValue({ available: true }),
    startSession: vi.fn(async (options: { sessionId: string; language: string; recognitionSounds?: boolean; continuous?: boolean }) => {
      native.sessions.push(options);
    }),
    stopSession: vi.fn(async () => {
      native.stops += 1;
    }),
    abortSession: vi.fn(async () => {
      native.aborts += 1;
    }),
    addListener: vi.fn(async (event: string, fn: Listener) => {
      if (!native.listeners.has(event)) native.listeners.set(event, new Set());
      native.listeners.get(event)!.add(fn);
      return { remove: async () => void native.listeners.get(event)?.delete(fn) };
    }),
  },
}));

import {
  useVoiceTasbeeh,
  type VoiceTasbeehStatus,
  RESTART_BACKOFF_MS,
  MAX_CONSECUTIVE_GENERIC_ERRORS,
  RECOGNIZER_STALL_THRESHOLD_MS,
} from "./useVoiceTasbeeh";
import { voiceSearchError } from "./voiceSearch";
import { tokenize } from "./voiceTasbeehNormalize";
import tasbeehLibraryJson from "../data/tasbeeh-library.json";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SUBHAN = "سبحان الله وبحمده";

let matches: number[] = [];
let status: VoiceTasbeehStatus = "idle";

function Harness({ targetPhrase }: { targetPhrase: string }) {
  const r = useVoiceTasbeeh({ enabled: true, targetPhrase, onMatch: (times) => void matches.push(times), onIdleTimeout: () => {} });
  useEffect(() => {
    status = r.status;
  });
  return null;
}

function emit(event: string, data: Record<string, unknown>) {
  for (const fn of [...(native.listeners.get(event) ?? [])]) fn(data);
}

const total = () => matches.reduce((a, b) => a + b, 0);
const current = () => native.sessions[native.sessions.length - 1].sessionId;

async function mount(targetPhrase = SUBHAN) {
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => root.render(React.createElement(Harness, { targetPhrase })));
  await act(async () => {});
  return { unmount: () => act(async () => root.unmount()) };
}

/** A native event for the current session, inside act. */
async function send(event: string, data: Record<string, unknown> = {}) {
  await act(async () => emit(event, { sessionId: current(), ...data }));
}

const partial = (text: string, segment?: number) => send("result", { text, isFinal: false, ...(segment === undefined ? {} : { segment }) });
const final = (text: string, segment?: number) => send("result", { text, isFinal: true, ...(segment === undefined ? {} : { segment }) });

beforeEach(() => {
  localStorage.clear();
  native.listeners.clear();
  native.sessions.length = 0;
  native.stops = 0;
  native.aborts = 0;
  matches = [];
  status = "idle";
});

describe("continuous native session (one session, many phrases)", () => {
  it("asks the plugin for continuous listening, with the language and the sounds preference", async () => {
    const h = await mount();
    expect(native.sessions).toHaveLength(1);
    expect(native.sessions[0]).toMatchObject({ language: "ar-SA", recognitionSounds: false, continuous: true });
    await h.unmount();
  });

  it("counts every phrase of one session exactly once, even when the words are identical, with no restart", async () => {
    const h = await mount();
    await send("sessionStart");
    expect(status).toBe("listening");
    for (let segment = 0; segment < 5; segment++) {
      await partial("سبحان", segment);
      await partial("سبحان الله", segment);
      await partial(SUBHAN, segment);
      await final(SUBHAN, segment);
    }
    expect(total()).toBe(5);
    expect(native.sessions).toHaveLength(1); // still the first session: no restart, no new tones
    await h.unmount();
  });

  it("a phrase counted from its partial result is not counted again by its final result", async () => {
    const h = await mount();
    await send("sessionStart");
    await partial(SUBHAN, 0);
    expect(total()).toBe(1);
    await final(SUBHAN, 0);
    await final(SUBHAN, 0); // a repeated delivery of the same final
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("two repetitions in one phrase count twice, once", async () => {
    const h = await mount();
    await send("sessionStart");
    await partial(`${SUBHAN} سبحان`, 0);
    await partial(`${SUBHAN} ${SUBHAN}`, 0);
    await final(`${SUBHAN} ${SUBHAN}`, 0);
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("a natural pause that splits one recitation into two phrases still counts it once", async () => {
    const h = await mount();
    await send("sessionStart");
    await partial("سبحان الله", 0);
    await final("سبحان الله", 0);
    expect(total()).toBe(0);
    await partial("وبحمده", 1);
    await final("وبحمده", 1);
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("keeps the matcher's pronunciation tolerance (the و split off, a dropped trailing letter)", async () => {
    const h = await mount();
    await send("sessionStart");
    await final("سبحان الله و بحمده", 0);
    await final("سبحان الله وبحمد", 1);
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("an event for a phrase already moved past is ignored", async () => {
    const h = await mount();
    await send("sessionStart");
    await final(SUBHAN, 0);
    await partial("سبحان", 1);
    await final(SUBHAN, 0); // late, out of order
    await partial(SUBHAN, 0);
    expect(total()).toBe(1);
    await final(SUBHAN, 1);
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("off-target speech in one phrase never counts and never blocks the next phrase", async () => {
    const h = await mount();
    await send("sessionStart");
    await final("الحمد لله", 0);
    await final(SUBHAN, 1);
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("when the continuous session ends, one new session starts and counting goes on from its phrase 0", async () => {
    const h = await mount();
    await send("sessionStart");
    await final(SUBHAN, 0);
    await final(SUBHAN, 1);
    await send("sessionEnd");
    expect(native.sessions).toHaveLength(2);
    await send("sessionStart");
    await final(SUBHAN, 0);
    expect(total()).toBe(3);
    await h.unmount();
  });

  it("events from an ended session never count", async () => {
    const h = await mount();
    await send("sessionStart");
    const first = current();
    await send("sessionEnd");
    await act(async () => emit("result", { sessionId: first, text: SUBHAN, isFinal: true, segment: 3 }));
    expect(total()).toBe(0);
    await h.unmount();
  });

  it("a target switch stops the continuous session gracefully, and its trailing phrase still counts", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => root.render(React.createElement(Harness, { targetPhrase: SUBHAN })));
    await send("sessionStart");
    await final(SUBHAN, 0);
    await act(async () => root.render(React.createElement(Harness, { targetPhrase: "الحمد لله" })));
    expect(native.stops).toBe(1);
    await final(SUBHAN, 1); // the old session's last phrase, delivered while it stops
    await send("sessionEnd");
    expect(native.sessions).toHaveLength(2);
    await send("sessionStart");
    await final("الحمد لله", 0);
    expect(matches).toEqual([1, 1, 1]);
    await act(async () => root.unmount());
  });
});

describe("fallback: the default one-phrase recognizer (no segment numbers)", () => {
  it("each pass counts its phrase once and the next pass starts after it, as before", async () => {
    const h = await mount();
    for (let i = 0; i < 3; i++) {
      await send("sessionStart");
      await partial(SUBHAN);
      await final(SUBHAN);
      await send("sessionEnd");
    }
    expect(total()).toBe(3);
    expect(native.sessions).toHaveLength(4);
    await h.unmount();
  });

  it("a pass that delivers its final twice still counts once", async () => {
    const h = await mount();
    await send("sessionStart");
    await final(SUBHAN);
    await final(SUBHAN);
    await send("sessionEnd");
    expect(total()).toBe(1);
    await h.unmount();
  });
});

describe("recognition errors", () => {
  it("no speech ends the session and listening resumes, keeping the count", async () => {
    const h = await mount();
    await send("sessionStart");
    await final(SUBHAN, 0);
    await send("error", { code: "no-speech", message: "android:7:ERROR_NO_MATCH continuous=true" });
    await send("sessionEnd");
    expect(native.sessions).toHaveLength(2);
    await send("sessionStart");
    expect(status).toBe("listening");
    await final(SUBHAN, 0);
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("a permission denial stops listening and does not restart", async () => {
    const h = await mount();
    await send("error", { code: "not-allowed" });
    await send("sessionEnd");
    expect(status).toBe("denied");
    expect(native.sessions).toHaveLength(1);
    await h.unmount();
  });

  it("a generic error mid-session restarts (after a short pause), and the phrases before it are not counted again", async () => {
    const h = await mount();
    await send("sessionStart");
    await final(SUBHAN, 0);
    await final(SUBHAN, 1);
    await send("error", { code: "error", message: "android:13:ERROR_LANGUAGE_UNAVAILABLE continuous=true" });
    await send("sessionEnd");
    expect(status).toBe("listening"); // recoverable: no warning
    await act(async () => void (await new Promise((r) => setTimeout(r, RESTART_BACKOFF_MS[0] + 20))));
    expect(native.sessions).toHaveLength(2);
    await send("sessionStart");
    expect(total()).toBe(2);
    await final(SUBHAN);
    expect(total()).toBe(3);
    await h.unmount();
  });
});

// ---------------------------------------------------------------------------
// Voice Tasbeeh deep improvement (2026-12-04): regression tests for the root
// causes found in the audit, and the acceptance scenarios, all through the
// REAL hook, adapter and matcher with only the Capacitor plugin replaced.
// Dhikr text comes from the library data itself, never retyped.
// ---------------------------------------------------------------------------

const library = (tasbeehLibraryJson as { items: { id: number; dhikr_ar: string }[] }).items;
const LONGEST = library.reduce((a, b) => (tokenize(b.dhikr_ar).length > tokenize(a.dhikr_ar).length ? b : a)).dhikr_ar;

function MutableHarness({ enabled, targetPhrase }: { enabled: boolean; targetPhrase: string }) {
  const r = useVoiceTasbeeh({ enabled, targetPhrase, onMatch: (times) => void matches.push(times), onIdleTimeout: () => {} });
  useEffect(() => {
    status = r.status;
  });
  return null;
}

async function mountMutable(props: { enabled: boolean; targetPhrase: string }) {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(React.createElement(MutableHarness, props)));
  await act(async () => {});
  return {
    rerender: (next: { enabled: boolean; targetPhrase: string }) => act(async () => root.render(React.createElement(MutableHarness, next))),
    unmount: () => act(async () => root.unmount()),
  };
}

const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe("root cause: a busy recognition service was reported as a permission denial and stopped Voice Tasbeeh", () => {
  it("'busy' (native RECOGNIZER_BUSY / SERVER / TOO_MANY_REQUESTS) is retried silently and counting goes on", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      await send("sessionStart");
      await final(SUBHAN, 0);
      await send("error", { code: "busy", message: "android:8:ERROR_RECOGNIZER_BUSY continuous=true" });
      await send("sessionEnd");
      expect(status).toBe("listening");
      await advance(RESTART_BACKOFF_MS[0]);
      expect(native.sessions).toHaveLength(2);
      await send("sessionStart");
      await final(SUBHAN, 0);
      expect(total()).toBe(2);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("Voice Search still shows 'busy' as a failed search, exactly as before", () => {
    expect(voiceSearchError("busy")).toBe("failed");
  });
});

describe("root cause: muted streams (where the Adhan and Audio Adhkar play) stayed muted after an error stop", () => {
  it("a permission denial releases the native side (restores the muted streams)", async () => {
    const h = await mount();
    await send("sessionStart");
    await send("error", { code: "not-allowed" });
    await send("sessionEnd");
    expect(status).toBe("denied");
    expect(native.aborts).toBe(1);
    expect(native.sessions).toHaveLength(1);
    await h.unmount();
  });

  it("a lost microphone releases the native side", async () => {
    const h = await mount();
    await send("sessionStart");
    await send("error", { code: "audio-capture" });
    await send("sessionEnd");
    expect(status).toBe("no-mic");
    expect(native.aborts).toBe(1);
    await h.unmount();
  });

  it("stopping after too many transient errors releases the native side", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      for (let n = 1; n <= MAX_CONSECUTIVE_GENERIC_ERRORS; n++) {
        await send("sessionStart");
        await send("error", { code: "network" });
        await send("sessionEnd");
        if (n < MAX_CONSECUTIVE_GENERIC_ERRORS) {
          expect(native.aborts).toBe(0); // retrying: nothing released yet
          await advance(RESTART_BACKOFF_MS[RESTART_BACKOFF_MS.length - 1]);
        }
      }
      expect(status).toBe("error");
      expect(native.aborts).toBe(1);
      expect(native.sessions).toHaveLength(MAX_CONSECUTIVE_GENERIC_ERRORS);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("turning Voice Tasbeeh off during a retry pause releases the native side and starts nothing", async () => {
    vi.useFakeTimers();
    try {
      const h = await mountMutable({ enabled: true, targetPhrase: SUBHAN });
      await send("sessionStart");
      await send("error", { code: "busy" });
      await send("sessionEnd");
      await h.rerender({ enabled: false, targetPhrase: SUBHAN });
      expect(native.aborts).toBe(1);
      await advance(10_000);
      expect(native.sessions).toHaveLength(1);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("root cause: silence in a continuous session was taken for a recognizer stall", () => {
  it("with the native keep-alive, 50 s of silence keeps the one session — no restart, nothing released", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      await send("sessionStart");
      await final(SUBHAN, 0);
      for (let t = 0; t < 50_000; t += 5_000) {
        await advance(5_000);
        await send("alive");
      }
      expect(native.aborts).toBe(0);
      expect(native.sessions).toHaveLength(1);
      expect(status).toBe("listening");
      await final(SUBHAN, 1); // the user resumes: counted in the same session
      expect(total()).toBe(2);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("the start of speech also counts as a sign of life", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      await send("sessionStart");
      await advance(RECOGNIZER_STALL_THRESHOLD_MS - 2_000);
      await send("speechStart");
      await advance(RECOGNIZER_STALL_THRESHOLD_MS - 2_000);
      expect(native.aborts).toBe(0);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a session that really goes quiet (no keep-alive at all) is still recovered by the stall check", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      await send("sessionStart");
      await advance(RECOGNIZER_STALL_THRESHOLD_MS + 1_000);
      expect(native.aborts).toBe(1);
      expect(native.sessions).toHaveLength(2);
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("a keep-alive from an ended session is ignored", async () => {
    vi.useFakeTimers();
    try {
      const h = await mount();
      await send("sessionStart");
      const first = current();
      await send("sessionEnd");
      await send("sessionStart");
      await act(async () => emit("alive", { sessionId: first }));
      await advance(RECOGNIZER_STALL_THRESHOLD_MS + 1_000);
      expect(native.aborts).toBe(1); // only the new session's own silence counted
      await h.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("acceptance scenarios: each clearly spoken repetition counts exactly once", () => {
  it("slow speech: word-by-word partials, each resent several times, count once per phrase", async () => {
    const h = await mount();
    await send("sessionStart");
    const words = tokenize(SUBHAN);
    for (let segment = 0; segment < 3; segment++) {
      for (let k = 1; k <= words.length; k++) {
        for (let resend = 0; resend < 4; resend++) await partial(words.slice(0, k).join(" "), segment);
      }
      await final(SUBHAN, segment);
      await final(SUBHAN, segment);
    }
    expect(total()).toBe(3);
    await h.unmount();
  });

  it("the count lands on the partial that completes the phrase — no waiting for the final", async () => {
    const h = await mount();
    await send("sessionStart");
    await partial("سبحان الله", 0);
    expect(total()).toBe(0);
    await partial(SUBHAN, 0);
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("normal speed: several repetitions run together in one phrase each count once", async () => {
    const h = await mount();
    await send("sessionStart");
    const run = Array.from({ length: 4 }, () => SUBHAN);
    for (let k = 1; k <= run.length; k++) {
      await partial(run.slice(0, k).join(" "), 0);
      await partial(run.slice(0, k).join(" "), 0); // resent interim
    }
    await final(run.join(" "), 0);
    expect(total()).toBe(4);
    await h.unmount();
  });

  it("the longest library dhikr, word by word with resends, counts once", async () => {
    const h = await mount(LONGEST);
    await send("sessionStart");
    const words = tokenize(LONGEST);
    expect(words.length).toBeGreaterThan(15);
    for (let k = 1; k <= words.length; k++) {
      await partial(words.slice(0, k).join(" "), 0);
      await partial(words.slice(0, k).join(" "), 0);
    }
    expect(total()).toBe(1);
    await final(LONGEST, 0);
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("the longest dhikr split into three phrases by breathing pauses counts once, twice when said twice", async () => {
    const h = await mount(LONGEST);
    await send("sessionStart");
    const words = tokenize(LONGEST);
    const a = Math.floor(words.length / 3);
    const b = Math.floor((2 * words.length) / 3);
    let segment = 0;
    for (let rep = 0; rep < 2; rep++) {
      for (const part of [words.slice(0, a), words.slice(a, b), words.slice(b)]) {
        await partial(part.join(" "), segment);
        await final(part.join(" "), segment);
        segment++;
      }
    }
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("an incomplete recitation never counts", async () => {
    const h = await mount(LONGEST);
    await send("sessionStart");
    const words = tokenize(LONGEST);
    await partial(words.slice(0, words.length - 2).join(" "), 0);
    await final(words.slice(0, words.length - 2).join(" "), 0);
    await final("الحمد لله", 1); // something else said next
    expect(total()).toBe(0);
    await h.unmount();
  });

  it("background chatter between repetitions never counts and never breaks the next one", async () => {
    const h = await mount();
    await send("sessionStart");
    await final("نعم تفضل", 0);
    await final(SUBHAN, 1);
    await final("اين المفتاح", 2);
    await final(SUBHAN, 3);
    expect(total()).toBe(2);
    await h.unmount();
  });

  it("a short filler sound inside a repetition is tolerated", async () => {
    const h = await mount();
    await send("sessionStart");
    const [w1, w2, w3] = tokenize(SUBHAN);
    await final(`${w1} ${w2} اه ${w3}`, 0);
    expect(total()).toBe(1);
    await h.unmount();
  });

  it("every library dhikr is counted once per clean recitation, across consecutive identical phrases", async () => {
    for (const item of library) {
      matches = [];
      native.sessions.length = 0;
      const h = await mount(item.dhikr_ar);
      await send("sessionStart");
      for (let segment = 0; segment < 3; segment++) {
        await partial(item.dhikr_ar, segment);
        await final(item.dhikr_ar, segment);
      }
      expect({ id: item.id, total: total() }).toEqual({ id: item.id, total: 3 });
      await h.unmount();
    }
  });

  it("switching dhikr between phrases credits each repetition to the dhikr it was said for", async () => {
    // A dhikr sharing no word with SUBHAN (one that does — «سبحان الله» — is legitimately
    // completed by saying SUBHAN, which contains it).
    const subhanWords = new Set(tokenize(SUBHAN));
    const other = library.find((d) => tokenize(d.dhikr_ar).every((w) => !subhanWords.has(w)))!.dhikr_ar;
    const credited: string[] = [];
    function Crediting({ targetPhrase }: { targetPhrase: string }) {
      useVoiceTasbeeh({ enabled: true, targetPhrase, onMatch: (times, phrase) => void credited.push(...Array(times).fill(phrase)), onIdleTimeout: () => {} });
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(React.createElement(Crediting, { targetPhrase: SUBHAN })));
    await send("sessionStart");
    await final(SUBHAN, 0);
    await act(async () => root.render(React.createElement(Crediting, { targetPhrase: other })));
    await final(SUBHAN, 1); // the stopping session's last phrase: still SUBHAN's
    await send("sessionEnd");
    await send("sessionStart");
    await final(other, 0);
    await final(SUBHAN, 1); // said after the switch: never counted for the new dhikr
    await final(other, 2);
    expect(credited).toEqual([SUBHAN, SUBHAN, other, other]);
    await act(async () => root.unmount());
  });
});
