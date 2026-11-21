import { afterEach, describe, expect, it, vi } from "vitest";
import { MESSAGE_MAX, WEB3FORMS_ENDPOINT, contactPayload, sendContactMessage, validateContact } from "./contactMessage";
import type { ContactDraft } from "./contactMessage";

const words = { typeName: "اقتراح", replyLabel: "للرد", appLabel: "التطبيق", platform: "دِثار على الويب", language: "العربية" };
const draft: ContactDraft = { type: "suggestion", subject: " فكرة ", message: "سطر\nثانٍ", replyEmail: "me@example.com" };
const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("the contact message", () => {
  it("requires a type, a subject and a message; the reply address is optional but must look like one", () => {
    expect(validateContact({ type: "", subject: " ", message: "", replyEmail: "" })).toEqual({ type: "required", subject: "required", message: "required" });
    expect(validateContact({ type: "inquiry", subject: "سؤال", message: "نص", replyEmail: "" })).toEqual({});
    expect(validateContact({ type: "inquiry", subject: "سؤال", message: "نص", replyEmail: "not-an-email" })).toEqual({ replyEmail: "invalidEmail" });
    expect(validateContact({ type: "other", subject: "س", message: "x".repeat(MESSAGE_MAX + 1), replyEmail: "" })).toEqual({ message: "tooLong" });
  });

  it("carries the type, subject, text and reply address in Web3Forms' fields", () => {
    expect(contactPayload(draft, words, "KEY")).toEqual({
      access_key: "KEY",
      subject: "[DITHAR] اقتراح: فكرة",
      from_name: "DITHAR",
      message: "سطر\nثانٍ\n\n—\nللرد: me@example.com\nالتطبيق: دِثار على الويب · العربية",
      replyto: "me@example.com",
    });
    expect(contactPayload({ ...draft, replyEmail: "" }, words, "KEY")).not.toHaveProperty("replyto");
  });
});

describe("delivery through Web3Forms", () => {
  it("posts to Web3Forms with the build's key and succeeds only when it answers success", async () => {
    vi.stubEnv("VITE_WEB3FORMS_ACCESS_KEY", "test-key");
    const fetchImpl = reply(200, { success: true, message: "Email sent successfully!" });
    expect(await sendContactMessage(draft, words, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(WEB3FORMS_ENDPOINT);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string).access_key).toBe("test-key");
  });

  it("is a failure when Web3Forms refuses, errs, or can't be reached — never a success", async () => {
    vi.stubEnv("VITE_WEB3FORMS_ACCESS_KEY", "test-key");
    expect(await sendContactMessage(draft, words, reply(200, { success: false, message: "Invalid access key" }) as unknown as typeof fetch)).toEqual({ ok: false, reason: "rejected" });
    expect(await sendContactMessage(draft, words, reply(500, { success: true }) as unknown as typeof fetch)).toEqual({ ok: false, reason: "rejected" });
    const notJson = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(await sendContactMessage(draft, words, notJson as unknown as typeof fetch)).toEqual({ ok: false, reason: "rejected" });
    const offline = vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await sendContactMessage(draft, words, offline as unknown as typeof fetch)).toEqual({ ok: false, reason: "offline" });
  });

  it("gives up after the timeout", async () => {
    vi.stubEnv("VITE_WEB3FORMS_ACCESS_KEY", "test-key");
    vi.useFakeTimers();
    const hang = vi.fn((_: unknown, init: RequestInit) => new Promise<Response>((_, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))));
    const pending = sendContactMessage(draft, words, hang as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await pending).toEqual({ ok: false, reason: "timeout" });
  });

  it("sends nothing without a key in this build", async () => {
    vi.stubEnv("VITE_WEB3FORMS_ACCESS_KEY", "");
    const fetchImpl = reply(200, { success: true });
    expect(await sendContactMessage(draft, words, fetchImpl as unknown as typeof fetch)).toEqual({ ok: false, reason: "notConfigured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
