// @vitest-environment jsdom
// Settings → «تواصل معنا»: required fields are checked with clear messages; «إرسال» sends from inside the
// app; «وصلت رسالتك» shows only after delivery is confirmed; a failed send says why and keeps the text.
// Arabic and English. Reached from a Settings row. No mailto: link, no email app.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LanguageProvider } from "../theme/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "../lib/appearancePreferences";
import { ContactView } from "./ContactView";
import { SettingsScreen } from "./SettingsScreen";
import { contactLabels } from "../data/contactLabels";
import type { SendResult } from "../lib/contactMessage";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const realHref = Object.getOwnPropertyDescriptor(window, "location");
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  if (realHref) Object.defineProperty(window, "location", realHref);
});
const $ = (s: string) => container.querySelector(s) as HTMLElement | null;
const click = (s: string) => act(async () => void $(s)!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
function type(sel: string, value: string) {
  const el = $(sel) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}
function mount(language: "ar" | "en", send: (...a: unknown[]) => Promise<SendResult>) {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  act(() => root.render(<LanguageProvider><ContactView onBack={() => {}} send={send as never} /></LanguageProvider>));
}
function fill(language: "ar" | "en") {
  type("[data-contact-field='type']", "suggestion");
  type("[data-contact-field='subject']", language === "ar" ? "اقتراح للسبحة" : "Tasbeeh idea");
  type("[data-contact-field='message']", language === "ar" ? "إضافة ذكر جديد." : "Add a new dhikr.");
  type("[data-contact-field='replyEmail']", "user@example.com");
}

describe("Contact us", () => {
  const ar = contactLabels.ar;
  const en = contactLabels.en;

  it("checks the required fields in Arabic and sends nothing until they are filled", async () => {
    const send = vi.fn(async (): Promise<SendResult> => ({ ok: true }));
    mount("ar", send);
    await click("[data-contact-send]");
    expect(send).not.toHaveBeenCalled();
    expect($("[data-contact-errors]")!.textContent).toBe(ar.fieldErrorsTitle);
    for (const f of ["type", "subject", "message"]) expect($(`[data-contact-error='${f}']`)!.textContent).toBe(ar.errors.required);
    type("[data-contact-field='type']", "problem");
    type("[data-contact-field='subject']", "مشكلة");
    type("[data-contact-field='message']", "نص");
    type("[data-contact-field='replyEmail']", "خطأ");
    await click("[data-contact-send]");
    expect(send).not.toHaveBeenCalled();
    expect($("[data-contact-error='replyEmail']")!.textContent).toBe(ar.errors.invalidEmail);
  });

  it("sends inside the app and says it arrived only once delivery is confirmed — no email app is opened", async () => {
    const hrefSet = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, set href(v: string) { hrefSet(v); } } });
    let confirm!: (r: SendResult) => void;
    const send = vi.fn(() => new Promise<SendResult>((r) => (confirm = r)));
    mount("ar", send);
    fill("ar");
    await click("[data-contact-send]");
    expect(send).toHaveBeenCalledTimes(1);
    const [draft, words] = send.mock.calls[0] as unknown as [Record<string, string>, Record<string, string>];
    expect(draft).toEqual({ type: "suggestion", subject: "اقتراح للسبحة", message: "إضافة ذكر جديد.", replyEmail: "user@example.com" });
    expect(words.typeName).toBe(ar.types.suggestion);
    // While sending: not yet a success, the form can't be sent twice.
    expect($("[data-contact-sent]")).toBeNull();
    expect($("[data-contact-send]")!.textContent).toBe(ar.sending);
    expect(($("[data-contact-form] fieldset") as HTMLFieldSetElement).disabled).toBe(true);
    await click("[data-contact-send]");
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => confirm({ ok: true }));
    expect($("[data-contact-sent]")!.textContent).toContain(ar.sent);
    expect(hrefSet).not.toHaveBeenCalled();
    expect(container.innerHTML).not.toContain("mailto:");
    await click("[data-contact-new]");
    expect(($("[data-contact-field='subject']") as HTMLInputElement).value).toBe("");
  });

  it.each(["rejected", "offline", "timeout", "notConfigured"] as const)("a failed send (%s) says so in Arabic and keeps the message to try again", async (reason) => {
    const send = vi.fn(async (): Promise<SendResult> => ({ ok: false, reason }));
    mount("ar", send);
    fill("ar");
    await click("[data-contact-send]");
    expect($("[data-contact-sent]")).toBeNull();
    expect($(`[data-contact-failed='${reason}']`)!.textContent).toContain(ar.failed[reason]);
    expect(($("[data-contact-field='message']") as HTMLTextAreaElement).value).toBe("إضافة ذكر جديد.");
    expect(($("[data-contact-form] fieldset") as HTMLFieldSetElement).disabled).toBe(false);
    expect($("[data-contact-send]")!.textContent).toBe(ar.send);
  });

  it("is in English, left to right, with English success and failure messages", async () => {
    const send = vi.fn().mockResolvedValueOnce({ ok: false, reason: "offline" }).mockResolvedValueOnce({ ok: true });
    mount("en", send);
    expect(container.textContent).toContain(en.pageTitle);
    expect([...container.querySelectorAll("option")].map((o) => o.textContent)).toEqual([en.typePlaceholder, ...Object.values(en.types)]);
    fill("en");
    await click("[data-contact-send]");
    expect($("[data-contact-failed='offline']")!.textContent).toContain(en.failed.offline);
    // Trying again succeeds.
    await click("[data-contact-send]");
    expect($("[data-contact-sent]")!.textContent).toContain(en.sent);
  });

  it("opens from its Settings row", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
    act(() => root.render(<LanguageProvider><SettingsScreen onNavigateHome={() => {}} onNavigateToTasbeeh={() => {}} onNavigateToWritten={() => {}} onNavigateToAudio={() => {}} /></LanguageProvider>));
    expect($("[data-settings-row='contact']")!.textContent).toContain(ar.row);
    await click("[data-settings-row='contact']");
    expect($("[data-contact-form]")).not.toBeNull();
  });
});
