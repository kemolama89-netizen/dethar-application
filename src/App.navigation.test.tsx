// @vitest-environment jsdom
//
// Bottom-tab navigation through the real AppRouter (useScreenNavigation):
// the Adhkar tab opens the Adhkar screen from EVERY screen that shows the
// bottom navigation, its two cards open Audio Adhkar and Written Adhkar, and
// Back still walks the stack.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import App from "./App";
import { MISC_DUAS } from "./data/misc-library";
import { findReminderItem } from "./lib/reminderContent";
import { QUESTIONS as HIFZ_QUESTIONS, answerHifzQuestion, currentQuestion, loadHifzOnboarding } from "./lib/hifzOnboarding";
import { chooseHifzMethod, loadHifzMethod } from "./lib/hifzMethod";
import { addMemorized, loadHifzMemorized } from "./lib/hifzMemorized";
import { withQuranBrackets } from "./lib/quranBrackets";
import { writtenAdhkarCategoryLabels, writtenAdhkarLabels } from "./data/written-adhkar";
import { resetQuranReadingCacheForTesting, saveQuranPosition } from "./lib/quranReading";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TAB = { home: "الرئيسية", settings: "الإعدادات", adhkar: "الأذكار", tasbih: "السبحة", quran: "المصحف" };
/** The Adhkar screen's two cards, and the screens they open (titled as before). */
const AUDIO = "الأذكار المسموعة";
const WRITTEN = "الأذكار المكتوبة";

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  // jsdom has no layout; the Reader scrolls its cards into view.
  Element.prototype.scrollIntoView ??= () => {};
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<App />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const tab = (label: string) => Array.from(container.querySelectorAll<HTMLButtonElement>("nav button")).find((b) => b.textContent === label)!;
/** The highlighted bottom tab (each screen marks its own section). */
const activeTab = () => container.querySelector('nav button[aria-current="page"]')?.textContent ?? "";
const heading = () => container.querySelector("h1")?.textContent?.trim() ?? "";

/** Waits (screens load lazily, some open after a short card transition) until `ok()`; fails after 5 s. */
async function waitFor(ok: () => boolean, what: string) {
  for (let waited = 0; !ok(); waited += 20) {
    if (waited > 5000) throw new Error(`Timed out waiting for ${what} (tab "${activeTab()}", heading "${heading()}")`);
    await act(async () => new Promise((r) => setTimeout(r, 20)));
  }
}
const expectScreen = (label: string) => waitFor(() => activeTab().includes(label), `the "${label}" tab`);
const expectHeading = (text: string) => waitFor(() => heading() === text, `heading "${text}"`);

async function click(el: Element | null | undefined, what: string) {
  if (!el) throw new Error(`No ${what}`);
  await act(async () => (el as HTMLElement).click());
}
const tap = (label: string) => click(tab(label), `"${label}" tab`);
const button = (text: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

/** The Audio Adhkar MAIN screen (not one of its lists) — under the Adhkar tab. */
const expectAudioAdhkar = async () => {
  await expectScreen(TAB.adhkar);
  await expectHeading(AUDIO);
};

/** The Adhkar tab, then the Adhkar screen's card for Audio or Written Adhkar. */
async function openAdhkarCard(card: "audio" | "written") {
  await tap(TAB.adhkar);
  await expectHeading(TAB.adhkar);
  await click(container.querySelector(`[data-adhkar-card="${card}"]`), `${card} card`);
}

/** The browser Back button: consumes the history guard entry (see useScreenNavigation). */
async function browserBack() {
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
}

async function openWritten() {
  await expectScreen(TAB.home);
  await openAdhkarCard("written");
  await expectHeading(WRITTEN);
}

// How to reach each screen that shows the bottom navigation.
const SCREENS: { name: string; open: () => Promise<void> }[] = [
  {
    name: "Settings",
    open: async () => {
      await expectScreen(TAB.home);
      await tap(TAB.settings);
      await expectScreen(TAB.settings);
    },
  },
  // Tasbeeh is no longer here: since 2026-12-04 the «السبحة» tab opens the full-screen counter
  // (or the floating one on Android), which has no bottom navigation — see the Tasbeeh tests below.
  { name: "Written Adhkar", open: openWritten },
  {
    name: "Reader (Written Adhkar category)",
    open: async () => {
      await openWritten();
      await click(button(writtenAdhkarCategoryLabels.morning.ar), "Morning card");
      await expectHeading(writtenAdhkarCategoryLabels.morning.ar);
    },
  },
  {
    name: "Search",
    open: async () => {
      await openWritten();
      await click(container.querySelector(`button[aria-label="${writtenAdhkarLabels.ar.searchAria}"]`), "search button");
      await expectHeading(writtenAdhkarLabels.ar.searchTitle);
    },
  },
  {
    name: "Audio Adhkar list",
    open: async () => {
      await expectScreen(TAB.home);
      await openAdhkarCard("audio");
      await expectAudioAdhkar();
      await click(button(writtenAdhkarCategoryLabels.morning.ar), "Morning card");
      await expectHeading(writtenAdhkarCategoryLabels.morning.ar);
    },
  },
];

describe("the Adhkar tab opens the Adhkar screen, whose cards open Audio and Written Adhkar", () => {
  it.each(SCREENS)("from $name", async ({ open }) => {
    await open();
    await openAdhkarCard("audio");
    await expectAudioAdhkar();
  });

  it("the Written Adhkar card opens Written Adhkar, and Back returns to the Adhkar screen, then Home", async () => {
    await openWritten();
    expect(activeTab()).toBe(TAB.adhkar);
    await browserBack();
    await expectHeading(TAB.adhkar);
    await browserBack();
    await expectScreen(TAB.home);
  });

  it("the bar has exactly five tabs, Home in the centre", async () => {
    await expectScreen(TAB.home);
    // Left to right on screen; i.e. right to left: Tasbeeh, Adhkar, Home, Mushaf, Settings.
    expect(Array.from(container.querySelectorAll("nav button")).map((b) => b.textContent)).toEqual([TAB.settings, TAB.quran, TAB.home, TAB.adhkar, TAB.tasbih]);
  });
});

describe("the back arrows", () => {
  const backArrow = () => container.querySelector<HTMLElement>("[data-back-arrow]");

  it("the Adhkar screen's arrow returns to the previous screen (Home, or Settings)", async () => {
    await expectScreen(TAB.home);
    await tap(TAB.adhkar);
    await expectHeading(TAB.adhkar);
    await click(backArrow(), "Adhkar back arrow");
    await expectScreen(TAB.home);
    await tap(TAB.settings);
    await expectScreen(TAB.settings);
    await tap(TAB.adhkar);
    await expectHeading(TAB.adhkar);
    await click(backArrow(), "Adhkar back arrow");
    await expectScreen(TAB.settings);
  });

  it("Audio Adhkar's and Written Adhkar's arrows return to the Adhkar screen", async () => {
    await expectScreen(TAB.home);
    await openAdhkarCard("audio");
    await expectAudioAdhkar();
    await click(backArrow(), "Audio Adhkar back arrow");
    await expectHeading(TAB.adhkar);
    await click(container.querySelector('[data-adhkar-card="written"]'), "written card");
    await expectHeading(WRITTEN);
    await click(backArrow(), "Written Adhkar back arrow");
    await expectHeading(TAB.adhkar);
    // …and from there, back to Home.
    await click(backArrow(), "Adhkar back arrow");
    await expectScreen(TAB.home);
  }, 20_000);

  it("the Written Adhkar card shows an open book with a bookmark — no star ornament", async () => {
    await expectScreen(TAB.home);
    await tap(TAB.adhkar);
    await expectHeading(TAB.adhkar);
    const card = container.querySelector('[data-adhkar-card="written"]')!;
    expect(card.querySelectorAll("svg rect")).toHaveLength(0);
    expect(card.innerHTML).not.toContain("rotate(45)");
  });
});

describe("Back behavior is unchanged", () => {
  it("Settings → Adhkar → Audio Adhkar, then Back → Adhkar → Settings → Home", async () => {
    await SCREENS[0].open();
    await openAdhkarCard("audio");
    await expectAudioAdhkar();
    await browserBack();
    await expectHeading(TAB.adhkar);
    await browserBack();
    await expectScreen(TAB.settings);
    await browserBack();
    await expectScreen(TAB.home);
  });

  it("Search → Adhkar → Audio Adhkar, then Back → Adhkar → Home (the Adhkar screen was already on the way to Search: the stack rewinds to it)", async () => {
    await SCREENS.find((s) => s.name === "Search")!.open();
    await openAdhkarCard("audio");
    await expectAudioAdhkar();
    await browserBack();
    await expectHeading(TAB.adhkar);
    await browserBack();
    await expectScreen(TAB.home);
  }, 20_000);
});

describe("the Mushaf tab", () => {
  // localStorage is cleared before each test; the reading position's in-memory copy too.
  beforeEach(() => resetQuranReadingCacheForTesting());
  const reader = () => container.querySelector("[data-quran-reader]");
  const current = () => container.querySelector("[data-quran-current]")?.getAttribute("data-quran-current");
  // «المصحف» opens the gateway screen (Phase 2, 2026-12-04); «قراءة القرآن» opens the reader.
  const openReader = async () => {
    await tap(TAB.quran);
    await waitFor(() => container.querySelector("[data-quran-gateway-read]") !== null, "the Mushaf gateway");
    await click(container.querySelector("[data-quran-gateway-read]"), "«قراءة القرآن»");
  };

  it("from Home, opens the Mushaf at its beginning before any reading", async () => {
    await expectScreen(TAB.home);
    await openReader();
    await waitFor(() => reader() !== null, "the Qur'an reader");
    expect(current()).toBe("1:1");
    expect(container.querySelector("[data-quran-mushaf-page]")!.getAttribute("data-quran-mushaf-page")).toBe("1");
  });

  it.each(SCREENS)("from $name, continues at the saved reading position", async ({ open }) => {
    saveQuranPosition(18, 10);
    await open();
    await openReader();
    await waitFor(() => reader() !== null, "the Qur'an reader");
    expect(current()).toBe("18:10");
  });

  it("its surah index keeps the navigation (the Mushaf active); Back returns to the reader where it was left, then Home", async () => {
    await expectScreen(TAB.home);
    await openReader();
    await waitFor(() => reader() !== null, "the Qur'an reader");
    await click(container.querySelector("[data-quran-next-page]"), "next page");
    await waitFor(() => current() === "2:1", "page 2");
    await click(container.querySelector("[data-quran-open-settings]"), "reading settings");
    await click(container.querySelector("[data-quran-open-index]"), "surah index button");
    await expectScreen(TAB.quran);
    await tap(TAB.tasbih);
    await waitFor(() => container.querySelector("[data-tasbeeh-counter]") !== null, "the Tasbeeh counter");
    await browserBack();
    await waitFor(() => reader() !== null, "the Qur'an reader again");
    expect(current()).toBe("2:1");
    // The reader was opened from the gateway: Back returns there, then Home.
    await browserBack();
    await waitFor(() => container.querySelector("[data-quran-gateway]") !== null, "the gateway");
    await browserBack();
    await expectScreen(TAB.home);
  }, 20_000);
});

describe("Written Adhkar categories", () => {
  it("offers Morning, Evening and Prayer only — no Misc Duas card", async () => {
    await openWritten();
    for (const key of ["morning", "evening", "prayer"] as const) expect(button(writtenAdhkarCategoryLabels[key].ar), key).toBeDefined();
    expect(button(writtenAdhkarCategoryLabels.misc.ar)).toBeUndefined();
  });
});

describe("the Morning and Evening lamps on Home", () => {
  for (const [section, title] of [["morning", "أذكار الصباح"], ["evening", "أذكار المساء"]] as const) {
    it(`the ${section} lamp opens that session in Written Adhkar`, async () => {
      await expectScreen(TAB.home);
      const lamp = container.querySelector<HTMLElement>(`[data-home-wird="${section}"]`);
      expect(lamp!.textContent).toContain(title);
      await click(lamp, `${section} lamp`);
      await waitFor(() => container.querySelector("[data-home-wird]") === null, "Home to give way to the reader");
      await waitFor(() => (container.textContent ?? "").includes(title), "the session's reader");
      await browserBack();
      await expectScreen(TAB.home);
    });
  }
});

describe("«مختارات اليوم» on Home", () => {
  it("opens like a tapped notification: the same full-screen view, on the very dua the card shows — never settings — and Back returns to Home", async () => {
    await expectScreen(TAB.home);
    const card = () => container.querySelector<HTMLElement>("[data-home-daily-picks]");
    await waitFor(() => !!card()?.getAttribute("data-home-daily-picks"), "today's pick on the card");
    // No widget in the browser: today's dua, under the id the reminder view opens it by.
    const id = card()!.getAttribute("data-home-daily-picks")!.replace(/^dua:/, "");
    const dua = MISC_DUAS.find((d) => d.id === id)!;
    // Home shows its whole text when it is as short as a widget item — never part of it.
    const excerpt = card()!.querySelector("[data-home-daily-pick-excerpt]");
    if (dua.text_ar.length <= 190) expect(excerpt!.textContent).toBe(dua.text_ar);
    else expect(excerpt).toBeNull();
    await click(card(), "Daily Picks card");
    await waitFor(() => container.querySelector("[data-spiritual-reminder]") !== null, "the reminder view");
    expect(container.querySelector("[data-spiritual-reminder]")!.getAttribute("data-spiritual-reminder")).toBe(`dua:${id}`);
    // As the view displays it: the app's own item, with a Qur'anic dua in ﴿ … ﴾ (the pick changes daily).
    const item = findReminderItem(`dua:${id}`)!;
    expect(container.querySelector("[data-reminder-text]")!.textContent).toBe(withQuranBrackets(item, item.textAr));
    expect(container.querySelector("[data-reminder-source]")!.textContent).toContain(dua.source_ar!);
    expect(container.querySelector("[data-widget-info]")).toBeNull();
    await browserBack();
    await waitFor(() => container.querySelector("[data-spiritual-reminder]") === null, "the reminder view to close");
    await expectScreen(TAB.home);
  });
});

describe("the Tasbeeh tab (2026-12-04: the floating counter is the Tasbeeh)", () => {
  it("off Android it opens the full-screen counter, with no bottom bar; إغلاق returns where the user was", async () => {
    await expectScreen(TAB.home);
    await tap(TAB.tasbih);
    await waitFor(() => container.querySelector("[data-tasbeeh-counter]") !== null, "the Tasbeeh counter");
    expect(container.querySelector("nav")).toBeNull();
    await click(container.querySelector('[data-tasbeeh-counter] button[aria-label="إغلاق السبحة"]'), "إغلاق");
    await expectScreen(TAB.home);
  }, 20_000);

  it("system Back from the counter returns where the user was", async () => {
    await expectScreen(TAB.home);
    await tap(TAB.tasbih);
    await waitFor(() => container.querySelector("[data-tasbeeh-counter]") !== null, "the Tasbeeh counter");
    await browserBack();
    await expectScreen(TAB.home);
  }, 20_000);

  it("the counter's Adhkar sheet «الإعدادات» opens Settings → السبحة", async () => {
    await expectScreen(TAB.home);
    await tap(TAB.tasbih);
    await waitFor(() => container.querySelector("[data-tasbeeh-counter]") !== null, "the Tasbeeh counter");
    await click(container.querySelector('[data-tour="tasbeeh-dhikr"]'), "الأذكار");
    await click(Array.from(container.querySelectorAll("[data-adhkar-sheet] button")).find((b) => b.textContent === "الإعدادات"), "الإعدادات");
    await waitFor(() => container.querySelector("[data-tasbeeh-settings]") !== null, "Settings → السبحة");
    expect(activeTab()).toBe(TAB.settings);
  }, 20_000);
});

describe("the «المصحف» gateway screen (Phase 2, 2026-12-04)", () => {
  beforeEach(() => resetQuranReadingCacheForTesting());
  const gateway = () => container.querySelector("[data-quran-gateway]");
  const reader = () => container.querySelector("[data-quran-reader]");
  const openGateway = async () => {
    await tap(TAB.quran);
    await waitFor(() => gateway() !== null, "the gateway");
  };

  it("«المصحف» opens a full screen with the two doors, «المصحف» current — not the reader, no overlay over Home", async () => {
    await expectScreen(TAB.home);
    await openGateway();
    expect(reader()).toBeNull();
    expect(container.querySelector("[data-prayer-times]")).toBeNull();
    expect(container.querySelector("[data-quran-gateway-read]")?.textContent).toContain("قراءة القرآن");
    expect(container.querySelector("[data-quran-gateway-hifz]")?.textContent).toContain("الحفظ والمراجعة");
    expect(activeTab()).toBe(TAB.quran);
    // «المصحف» again on the gateway: nothing changes.
    await tap(TAB.quran);
    expect(gateway()).not.toBeNull();
  });

  it("shows where reading continues — or the beginning — and «قراءة القرآن» opens the reader there", async () => {
    await openGateway();
    expect(container.querySelector("[data-quran-gateway-where]")?.textContent).toBe("من أول المصحف");
    await click(container.querySelector("[data-quran-gateway-back]"), "back");
    await expectScreen(TAB.home);
    saveQuranPosition(18, 10);
    await openGateway();
    expect(container.querySelector("[data-quran-gateway-where]")?.textContent).toContain("الكهف");
    await click(container.querySelector("[data-quran-gateway-read]"), "«قراءة القرآن»");
    await waitFor(() => reader() !== null, "the Qur'an reader");
    expect(container.querySelector("[data-quran-current]")?.getAttribute("data-quran-current")).toBe("18:10");
  });

  it("Back: reader → gateway → Home, and the gateway's own back button goes Home", async () => {
    await openGateway();
    await click(container.querySelector("[data-quran-gateway-read]"), "«قراءة القرآن»");
    await waitFor(() => reader() !== null, "the Qur'an reader");
    await browserBack();
    await waitFor(() => gateway() !== null, "the gateway again");
    await browserBack();
    await expectScreen(TAB.home);
    await openGateway();
    await click(container.querySelector("[data-quran-gateway-back]"), "the gateway's back button");
    await expectScreen(TAB.home);
  }, 20_000);

  it("another tab from the gateway opens that screen", async () => {
    await openGateway();
    await tap(TAB.settings);
    await expectScreen(TAB.settings);
    expect(gateway()).toBeNull();
  });

  it("«الحفظ والمراجعة»: the questions, kept on leaving; once answered → the methods; once chosen → shown on the door", async () => {
    await openGateway();
    await click(container.querySelector("[data-quran-gateway-hifz]"), "«الحفظ والمراجعة»");
    await waitFor(() => container.querySelector('[data-hifz-question="situation"]') !== null, "the first question");
    await click(container.querySelector('[data-hifz-option="whole"]'), "«أحفظ القرآن كاملًا»");
    await waitFor(() => container.querySelector('[data-hifz-question="wholeState"]') !== null, "the next question");
    await browserBack();
    await waitFor(() => container.querySelector('[data-quran-gateway-hifz="in-progress"]') !== null, "«نكمل من حيث توقفنا»");
    await click(container.querySelector("[data-quran-gateway-hifz]"), "«الحفظ والمراجعة»");
    await waitFor(() => container.querySelector('[data-hifz-question="wholeState"]') !== null, "resumed at the same question");
    await click(container.querySelector('[data-hifz-option="solid"]'), "«متقن»");
    await click(container.querySelector('[data-hifz-option="regular"]'), "«نعم، بانتظام»");
    await waitFor(() => container.querySelector('[data-hifz-finish="choose-method"]') !== null, "«اختر طريقتك»");
    await click(container.querySelector('[data-hifz-finish="choose-method"]'), "«اختر طريقتك»");
    await waitFor(() => container.querySelector('[data-hifz-methods="list"]') !== null, "the three methods");
    // Leaving without choosing: the door now leads straight to the methods.
    await browserBack();
    await browserBack();
    await waitFor(() => gateway() !== null, "the gateway");
    expect(container.querySelector("[data-quran-gateway-stage]")?.textContent).toBe("بقي أن تختار طريقتك");
    await click(container.querySelector("[data-quran-gateway-hifz]"), "«الحفظ والمراجعة»");
    await waitFor(() => container.querySelector('[data-hifz-methods="list"]') !== null, "the three methods");
    await click(container.querySelector('[data-hifz-method="balanced-review"]'), "«منهج المراجعة المتوازنة»");
    await click(container.querySelector("[data-hifz-method-choose]"), "«أختار هذه الطريقة»");
    await click(container.querySelector("[data-hifz-method-confirm-yes]"), "«تأكيد»");
    await waitFor(() => container.querySelector('[data-hifz-method-chosen="balanced-review"]') !== null, "the choice confirmed");
    await browserBack();
    await waitFor(() => gateway() !== null, "the gateway");
    expect(container.querySelector("[data-quran-gateway-stage]")?.textContent).toBe("طريقتك: منهج المراجعة المتوازنة");
    await click(container.querySelector("[data-quran-gateway-hifz]"), "«الحفظ والمراجعة»");
    await waitFor(() => container.querySelector('[data-hifz-your-method="balanced-review"]') !== null, "the journey with the method");
    // Phase 3: «محفوظي» from the journey, and Back returns to it.
    await click(container.querySelector("[data-hifz-memorized-entry]"), "«محفوظي»");
    await waitFor(() => container.querySelector("[data-hifz-memorized-overview]") !== null, "«محفوظي»");
    await click(container.querySelector('[data-hifz-map-juz="30"]'), "Juz' 30");
    await waitFor(() => container.querySelector('[data-hifz-juz="30"]') !== null, "Juz' 30");
    await browserBack();
    await waitFor(() => container.querySelector("[data-hifz-memorized-overview]") !== null, "back on the map");
    await browserBack();
    await waitFor(() => container.querySelector("[data-hifz-your-method]") !== null, "back on the journey");
    // Phase 4: «خطتي اليوم» from the journey, and Back returns to it.
    await click(container.querySelector("[data-hifz-plan-entry]"), "«خطتي اليوم»");
    await waitFor(() => container.querySelector("[data-hifz-plan='setup']") !== null, "the plan's setup");
    await browserBack();
    await waitFor(() => container.querySelector("[data-hifz-your-method]") !== null, "back on the journey");
  }, 30_000);

  it("«محفوظي» → a page → the Mushaf at that page, without moving «متابعة القراءة»; Back returns to the same page panel", async () => {
    // Someone who reads al-Baqarah 255 and has registered an-Naba 1–16, with a method chosen.
    await act(async () => root.unmount());
    let hifz = loadHifzOnboarding();
    for (let q = currentQuestion(hifz.answers); q; q = currentQuestion(hifz.answers)) {
      const kind = HIFZ_QUESTIONS[q].kind;
      hifz = answerHifzQuestion(hifz, q, q === "situation" ? "scattered" : kind === "choice" ? HIFZ_QUESTIONS[q].options![0] : kind === "reach" ? "unsure" : "later");
    }
    chooseHifzMethod(loadHifzMethod(), "balanced-review");
    addMemorized(loadHifzMemorized(), [{ surah: 78, from: 1, to: 16 }], { status: "good", addedAs: { kind: "ayahs" } });
    saveQuranPosition(2, 255, 1);
    const position = localStorage.getItem("dithar:quran:position:v1");
    root = createRoot(container);
    await act(async () => root.render(<App />));

    await openGateway();
    await click(container.querySelector("[data-quran-gateway-hifz]"), "«الحفظ والمراجعة»");
    await waitFor(() => container.querySelector("[data-hifz-memorized-entry]") !== null, "the journey");
    await click(container.querySelector("[data-hifz-memorized-entry]"), "«محفوظي»");
    await waitFor(() => container.querySelector('[data-hifz-map-juz="30"]') !== null, "«محفوظي»");
    await click(container.querySelector('[data-hifz-map-juz="30"]'), "Juz' 30");
    expect(container.querySelector('[data-hifz-page="582"]')?.getAttribute("data-state")).toBe("partial");
    await click(container.querySelector('[data-hifz-page="582"]'), "page 582");
    await click(container.querySelector("[data-hifz-open-page]"), "«افتح الصفحة في المصحف»");
    await waitFor(() => reader() !== null, "the Mushaf");
    expect(reader()?.getAttribute("data-quran-reader")).toBe("78");
    await waitFor(() => container.querySelector('[data-quran-page="582"]') !== null, "page 582");
    expect(localStorage.getItem("dithar:quran:position:v1")).toBe(position);
    await browserBack();
    await waitFor(() => container.querySelector('[data-hifz-page-view="582"]') !== null, "back on page 582's panel");
    expect(localStorage.getItem("dithar:quran:position:v1")).toBe(position);
    // An ordinary opening of the reader afterwards still saves as before.
    await browserBack();
    await waitFor(() => container.querySelector('[data-hifz-juz="30"]') !== null, "Juz' 30");
    await browserBack();
    await browserBack();
    await browserBack();
    await waitFor(() => gateway() !== null, "the gateway");
    await click(container.querySelector("[data-quran-gateway-read]"), "«قراءة القرآن»");
    await waitFor(() => reader()?.getAttribute("data-quran-reader") === "2", "the reader at the saved position");
  }, 30_000);
});
