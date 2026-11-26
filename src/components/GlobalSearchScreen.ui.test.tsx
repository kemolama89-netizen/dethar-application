// @vitest-environment jsdom
// Global search screen: results as the query is typed, filters, and each result opening its own place.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { GlobalSearchScreen } from "./GlobalSearchScreen";
import type { SearchTarget } from "../lib/globalSearch";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let opened: SearchTarget[];

async function mount() {
  opened = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageProvider>
        <GlobalSearchScreen onBack={() => {}} onOpen={(t) => opened.push(t)} onNavigate={() => {}} />
      </LanguageProvider>,
    );
  });
}

async function type(text: string) {
  await act(async () => {
    const input = container.querySelector<HTMLInputElement>("[data-global-search-input]")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function click(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
  });
}

const q = (s: string) => container.querySelector(s);

beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await mount();
  // The screen remembers the last query and filter while the app is open: each test starts afresh.
  await type("");
  await click(q("[data-global-search-filter='all']")!);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.useRealTimers();
});

describe("Global search screen", () => {
  it("starts with a hint, then shows grouped results as the query is typed", async () => {
    await type("");
    expect(q("[data-global-search-hint]")).not.toBeNull();
    await type("الكهف");
    expect(q("[data-global-search-hint]")).toBeNull();
    expect(q("[data-global-search-section='quran'] [data-global-search-result='surah:18']")).not.toBeNull();
    // Qur'an verses are shown whole, their matched words marked.
    expect(q("[data-global-search-section='quran'] .dithar-gs-verse mark")).not.toBeNull();
  });

  it("filters by category, and a filter shows its whole list", async () => {
    await type("الموقع");
    await click(q("[data-global-search-filter='settings']")!);
    expect(q("[data-global-search-filter='settings']")!.getAttribute("aria-pressed")).toBe("true");
    const results = [...container.querySelectorAll("[data-global-search-result]")];
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.getAttribute("data-global-search-result")!.startsWith("settings:"))).toBe(true);
  });

  it("opens a result's own place", async () => {
    await type("الكهف");
    await click(q("[data-global-search-result='surah:18']")!);
    expect(opened).toEqual([{ kind: "quran", surah: 18, ayah: 1 }]);
    await type("الموقع");
    await click(q("[data-global-search-result='settings:location']")!);
    expect(opened[1]).toEqual({ kind: "settings", view: "location" });
  });

  it("says when nothing matches, and clears the query", async () => {
    await type("ققققق");
    await vi.advanceTimersByTimeAsync(400);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(q("[data-global-search-section]")).toBeNull();
    await click(q("[data-global-search-clear]")!);
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("");
    expect(q("[data-global-search-hint]")).not.toBeNull();
  });

  it("keeps the last query while the app is open, so Back from a result finds it again", async () => {
    await type("الموقع");
    await act(async () => {
      root.unmount();
    });
    container.remove();
    await mount();
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("الموقع");
    await type("");
  });
});

/** A stand-in for the browser's SpeechRecognition (jsdom has none). */
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  continuous = true;
  interimResults = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onresult: ((ev: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null;
  onerror: ((ev: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  aborted = false;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onend?.();
  }
}
const recognizer = () => FakeRecognition.last!;
const act2 = (fn: () => void) => act(async () => fn());

describe("Global search — voice", () => {
  const remount = async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    await mount();
    await type("");
  };
  beforeEach(async () => {
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    await remount();
  });
  afterEach(() => {
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  });

  it("has no microphone where speech recognition is unsupported; typing works as before", async () => {
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    await remount();
    expect(q("[data-global-search-mic]")).toBeNull();
    await type("الكهف");
    expect(q("[data-global-search-result='surah:18']")).not.toBeNull();
  });

  it("listens, shows the words as they come, then searches them and leaves them to edit", async () => {
    await click(q("[data-global-search-mic]")!);
    expect(q("[data-global-search-voice='listening']")).not.toBeNull();
    expect(q("[data-global-search-mic]")!.getAttribute("aria-pressed")).toBe("true");
    expect(recognizer().lang).toBe("ar-SA"); // the interface language first
    await act2(() => recognizer().onresult!({ results: [{ isFinal: false, 0: { transcript: "سورة" } }] }));
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("سورة");
    await act2(() => recognizer().onspeechend!());
    expect(q("[data-global-search-voice='processing']")).not.toBeNull();
    await act2(() => recognizer().onresult!({ results: [{ isFinal: true, 0: { transcript: "الكهف" } }] }));
    await act2(() => recognizer().onend!());
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("الكهف");
    expect(q("[data-global-search-result='surah:18']")).not.toBeNull();
    expect(q("[data-global-search-voice='done']")).not.toBeNull();
    // Edited by hand, it searches the edit; the voice note goes.
    await type("الكهف ١");
    expect(q("[data-global-search-voice]")).toBeNull();
  });

  it("speaks English on request", async () => {
    await click(q("[data-global-search-mic]")!);
    await click(q("[data-global-search-voice-lang='en']")!);
    expect(recognizer().lang).toBe("en-US");
    await act2(() => recognizer().onresult!({ results: [{ isFinal: true, 0: { transcript: "kahf" } }] }));
    await act2(() => recognizer().onend!());
    expect(q("[data-global-search-result='surah:18']")).not.toBeNull();
  });

  it("explains a refused microphone, offers to try again, and keeps the query that was there", async () => {
    await type("الموقع");
    await click(q("[data-global-search-mic]")!);
    await act2(() => recognizer().onerror!({ error: "not-allowed" }));
    await act2(() => recognizer().onend!());
    expect(q("[data-global-search-voice='error']")!.textContent).toContain("الميكروفون");
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("الموقع");
    await click(q("[data-global-search-voice-retry]")!);
    expect(q("[data-global-search-voice='listening']")).not.toBeNull();
  });

  it("says when nothing was heard", async () => {
    await click(q("[data-global-search-mic]")!);
    await act2(() => recognizer().onend!());
    expect(q("[data-global-search-voice='error']")!.textContent).toContain("لم يُسمع");
  });

  it("cancel stops listening and keeps the earlier query; typing while listening stops it too", async () => {
    await type("الموقع");
    await click(q("[data-global-search-mic]")!);
    await act2(() => recognizer().onresult!({ results: [{ isFinal: false, 0: { transcript: "كلام" } }] }));
    await click(q("[data-global-search-voice-cancel]")!);
    expect(recognizer().aborted).toBe(true);
    expect(q("[data-global-search-voice]")).toBeNull();
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("الموقع");
    await click(q("[data-global-search-mic]")!);
    const listening = recognizer();
    await type("الصلاة");
    expect(listening.aborted).toBe(true);
    expect(container.querySelector<HTMLInputElement>("[data-global-search-input]")!.value).toBe("الصلاة");
    expect(q("[data-global-search-voice]")).toBeNull();
  });
});
