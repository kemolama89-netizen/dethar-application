// Voice search for Global Search (components/GlobalSearchScreen.tsx): one
// spoken query, turned into text, which the screen puts in its search field.
//
// Independent of Voice Tasbeeh (lib/useVoiceTasbeeh.ts): nothing here imports
// or touches its hook, matcher, adapter or settings. Both only share the
// platform's speech recognizer — the browser's Web Speech API, or, on Android
// (whose WebView can't run it), the app's generic VoiceRecognition plugin
// (lib/voiceRecognitionNative.ts) — and never at the same time: each screen
// stops its own session when it closes. This module's sessions are named
// "search-…", so an event from any other session is ignored, and they always
// leave the system's listening sounds as they are (Voice Tasbeeh's
// «Recognition Sounds» switch is its own and is not read here).
import type { PluginListenerHandle } from "@capacitor/core";
import { VoiceRecognitionNative, isNativeVoiceRecognitionAvailable } from "./voiceRecognitionNative";

export type VoiceSearchLang = "ar" | "en";
export const VOICE_SEARCH_LOCALE: Record<VoiceSearchLang, string> = { ar: "ar-SA", en: "en-US" };

export type VoiceSearchError = "denied" | "no-speech" | "network" | "no-mic" | "failed";

export interface VoiceSearchHandlers {
  /** The microphone is open: speak now. */
  onListening: () => void;
  /** The speaker stopped: the words are being recognised. */
  onProcessing: () => void;
  /** The words so far (`final` once recognition is done). */
  onText: (text: string, final: boolean) => void;
  onError: (error: VoiceSearchError) => void;
  /** The session is over (after its result or error), however it ended. */
  onEnd: () => void;
}

export interface VoiceSearchSession {
  /** Stop listening, keeping what was said (it is still recognised). */
  stop: () => void;
  /** Stop at once and drop what was said. */
  cancel: () => void;
}

function browserRecognizer(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

/** Whether this device can do voice search at all (Android app, or a browser with speech recognition). */
export function voiceSearchSupported(): boolean {
  return isNativeVoiceRecognitionAvailable() || browserRecognizer() !== null;
}

/** The Web Speech API's error codes (and the Android plugin's, which reuse them), as the screen explains them. */
export function voiceSearchError(code: string): VoiceSearchError {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return code === "not-allowed" ? "denied" : "failed";
    case "no-speech":
    case "no-match":
    case "aborted":
      return "no-speech";
    case "network":
      return "network";
    case "audio-capture":
      return "no-mic";
    default:
      return "failed";
  }
}

let counter = 0;

/** A recognizer that hasn't opened the microphone by then never will (some browsers just hang): it ends with an error. */
export const VOICE_START_TIMEOUT_MS = 8000;
/** One query is short: listening stops (keeping what was said) after this long. */
export const VOICE_MAX_LISTEN_MS = 15000;

export function startVoiceSearch(lang: VoiceSearchLang, h: VoiceSearchHandlers): VoiceSearchSession {
  // Watchdogs around whichever recognizer runs: no start → error; too long → stop.
  let started = false;
  let ended = false;
  let startTimer = 0;
  let listenTimer = 0;
  const clear = () => {
    window.clearTimeout(startTimer);
    window.clearTimeout(listenTimer);
  };
  const guarded: VoiceSearchHandlers = {
    onListening: () => {
      if (ended || started) return;
      started = true;
      window.clearTimeout(startTimer);
      listenTimer = window.setTimeout(() => session.stop(), VOICE_MAX_LISTEN_MS);
      h.onListening();
    },
    onProcessing: () => !ended && h.onProcessing(),
    onText: (text, final) => !ended && h.onText(text, final),
    onError: (error) => !ended && h.onError(error),
    onEnd: () => {
      if (ended) return;
      ended = true;
      clear();
      h.onEnd();
    },
  };
  const session = isNativeVoiceRecognitionAvailable() ? startNative(lang, guarded) : startBrowser(lang, guarded);
  startTimer = window.setTimeout(() => {
    if (started || ended) return;
    guarded.onError("failed");
    session.cancel(); // ends the session (onEnd)
  }, VOICE_START_TIMEOUT_MS);
  return session;
}

function startNative(lang: VoiceSearchLang, h: VoiceSearchHandlers): VoiceSearchSession {
  const sessionId = `search-${Date.now()}-${++counter}`;
  const handles: PluginListenerHandle[] = [];
  let live = true;
  const finish = () => {
    if (!live) return;
    live = false;
    for (const handle of handles) void handle.remove();
    h.onEnd();
  };
  const listen = <E extends { sessionId: string }>(name: string, fn: (e: E) => void) => {
    const add = VoiceRecognitionNative.addListener as unknown as (n: string, f: (e: E) => void) => Promise<PluginListenerHandle>;
    void add(name, (e) => {
      if (live && e.sessionId === sessionId) fn(e);
    }).then((handle) => (live ? handles.push(handle) : void handle.remove()));
  };
  listen("sessionStart", () => h.onListening());
  listen("speechEnd", () => h.onProcessing());
  listen<{ sessionId: string; text: string; isFinal: boolean }>("result", (e) => h.onText(e.text, e.isFinal));
  listen<{ sessionId: string; code: string }>("error", (e) => h.onError(voiceSearchError(e.code)));
  listen("sessionEnd", () => finish());
  // Asks for the microphone permission first when needed (VoiceRecognitionPlugin.kt startSession).
  VoiceRecognitionNative.startSession({ sessionId, language: VOICE_SEARCH_LOCALE[lang], recognitionSounds: true }).catch((e: unknown) => {
    if (!live) return;
    h.onError(/permission/i.test(String((e as { message?: string })?.message ?? e)) ? "denied" : "failed");
    finish();
  });
  return {
    stop: () => {
      if (live) void VoiceRecognitionNative.stopSession().catch(() => {});
    },
    cancel: () => {
      if (!live) return;
      void VoiceRecognitionNative.abortSession().catch(() => {});
      finish();
    },
  };
}

function startBrowser(lang: VoiceSearchLang, h: VoiceSearchHandlers): VoiceSearchSession {
  const Ctor = browserRecognizer();
  let live = true;
  const finish = () => {
    if (!live) return;
    live = false;
    h.onEnd();
  };
  if (!Ctor) {
    queueMicrotask(() => {
      h.onError("failed");
      finish();
    });
    return { stop: () => {}, cancel: () => {} };
  }
  const r = new Ctor();
  r.lang = VOICE_SEARCH_LOCALE[lang];
  r.continuous = false;
  r.interimResults = true;
  r.maxAlternatives = 1;
  r.onstart = () => live && h.onListening();
  r.onspeechend = () => live && h.onProcessing();
  r.onresult = (ev) => {
    if (!live) return;
    let text = "";
    let final = false;
    for (let i = 0; i < ev.results.length; i++) {
      text += ev.results[i][0]?.transcript ?? "";
      final = ev.results[i].isFinal;
    }
    h.onText(text.trim(), final);
  };
  r.onerror = (ev) => live && h.onError(voiceSearchError(ev.error));
  r.onend = () => finish();
  try {
    r.start();
  } catch {
    queueMicrotask(() => {
      h.onError("failed");
      finish();
    });
  }
  return {
    stop: () => {
      if (live) r.stop();
    },
    cancel: () => {
      if (!live) return;
      r.onresult = null;
      r.onerror = null;
      try {
        r.abort();
      } catch {
        // Already stopped.
      }
      finish();
    },
  };
}
