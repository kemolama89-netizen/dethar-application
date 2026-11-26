// @vitest-environment jsdom
// Settings → عن دِثار: only verified content — the app's own approved words, the real support address,
// no version on the web, and no privacy, terms or copyright line (none exists).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { ThemeProvider } from "../theme/ThemeContext";
import { AboutView } from "./AboutView";
import { introFilmLabels } from "../data/introFilmLabels";
import { ABOUT_FEATURES } from "../data/aboutLabels";
import { CONTACT_EMAIL } from "../lib/contactMessage";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let opened: string[];

async function mount(lang: "ar" | "en" = "ar") {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  opened = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <LanguageProvider>
        <ThemeProvider>
          <AboutView onBack={() => {}} onOpen={(v) => opened.push(v)} />
        </ThemeProvider>
      </LanguageProvider>,
    );
  });
}

beforeEach(() => localStorage.clear());
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("About DITHAR", () => {
  it.each(["ar", "en"] as const)("shows the owner's tagline and every feature in the intro film's own words (%s)", async (lang) => {
    await mount(lang);
    const film = introFilmLabels[lang];
    expect(container.querySelector("[data-about-tagline]")!.textContent).toBe(film.tagline);
    const features = [...container.querySelectorAll("[data-about-feature]")];
    expect(features.map((f) => f.getAttribute("data-about-feature"))).toEqual([...ABOUT_FEATURES]);
    for (const f of features) expect(f.textContent).toContain(film.captions[f.getAttribute("data-about-feature") as keyof typeof film.captions]);
  });

  it("shows no version on the web, where the app has none of its own", async () => {
    await mount();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(container.querySelector("[data-about-version]")).toBeNull();
  });

  it("names the support address the Contact page sends to, and opens Contact and the Feature guide", async () => {
    await mount();
    const contact = container.querySelector<HTMLElement>("[data-about-link='contact']")!;
    expect(contact.textContent).toContain(CONTACT_EMAIL);
    await act(async () => contact.click());
    await act(async () => container.querySelector<HTMLElement>("[data-about-link='guide']")!.click());
    expect(opened).toEqual(["contact", "guide"]);
  });

  it.each(["ar", "en"] as const)("publishes no privacy policy, terms, developer or copyright line — none exists to verify (%s)", async (lang) => {
    await mount(lang);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/privacy|terms of|copyright|©|all rights reserved|developer|الخصوصية|الشروط والأحكام|جميع الحقوق|حقوق النشر|المطوّر|المطور/i);
    expect(container.querySelectorAll("a[href]")).toHaveLength(0);
  });

  it.each(["ar", "en"] as const)("has the disclaimer with the support address, claiming no guarantee or legal immunity (%s)", async (lang) => {
    await mount(lang);
    const section = container.querySelector("[data-about-disclaimer]")!;
    expect(section.querySelector("[data-about-email]")!.textContent).toBe(CONTACT_EMAIL);
    expect(CONTACT_EMAIL).toBe("dithar.support@gmail.com");
    const text = section.textContent ?? "";
    expect(text).toMatch(lang === "ar" ? /لا يضمن/ : /does not guarantee/);
    expect(text).toMatch(lang === "ar" ? /ليس بديلًا عن أي إذن أو ترخيص/ : /not a substitute for any permission or licence/);
    expect(text).not.toMatch(/immun|indemn|liable for nothing|حصانة|إعفاء/i);
  });
});
