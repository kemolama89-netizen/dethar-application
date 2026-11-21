// Settings → «تواصل معنا» (components/ContactView.tsx): the message a user writes, checked, and delivered
// from inside the app to DITHAR's support address through Web3Forms (web3forms.com), a form-to-email
// service: the app posts the message to it, and it emails the message to the address the access key was
// created for (dithar.support@gmail.com). Success is reported only when Web3Forms answers that it accepted
// the message; anything else is a failure the user is told about.
//
// The access key comes from the build's environment (VITE_WEB3FORMS_ACCESS_KEY, in a git-ignored .env file
// — never in the code). It is not a password: it only lets a form send to that one address, and Web3Forms
// designs it to be used from the browser, so it is part of the built app like any web form's key.

export const CONTACT_EMAIL = "dithar.support@gmail.com";
export const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
/** How long a send may take before it counts as failed (a slow or dropped connection). */
export const SEND_TIMEOUT_MS = 20_000;

export const CONTACT_TYPES = ["suggestion", "inquiry", "problem", "other"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export const SUBJECT_MAX = 120;
export const MESSAGE_MAX = 2000;

export interface ContactDraft {
  type: ContactType | "";
  subject: string;
  message: string;
  /** Optional: where the user would like a reply. */
  replyEmail: string;
}

export type ContactField = "type" | "subject" | "message" | "replyEmail";
export type ContactError = "required" | "tooLong" | "invalidEmail";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What is wrong with each field (none: ready to send). */
export function validateContact(draft: ContactDraft): Partial<Record<ContactField, ContactError>> {
  const errors: Partial<Record<ContactField, ContactError>> = {};
  if (!draft.type) errors.type = "required";
  const subject = draft.subject.trim();
  if (!subject) errors.subject = "required";
  else if (subject.length > SUBJECT_MAX) errors.subject = "tooLong";
  const message = draft.message.trim();
  if (!message) errors.message = "required";
  else if (message.length > MESSAGE_MAX) errors.message = "tooLong";
  const reply = draft.replyEmail.trim();
  if (reply && !EMAIL_PATTERN.test(reply)) errors.replyEmail = "invalidEmail";
  return errors;
}

/** The build's Web3Forms access key, or null when this build has none. */
export function web3formsAccessKey(): string | null {
  const key = (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined)?.trim();
  return key ? key : null;
}

/** Why a message wasn't delivered. */
export type SendFailure = "notConfigured" | "offline" | "timeout" | "rejected";
export type SendResult = { ok: true } | { ok: false; reason: SendFailure };

/** The words the email carries, in the interface's language (so it reads like the form the user filled). */
export interface ContactWords {
  typeName: string;
  replyLabel: string;
  appLabel: string;
  platform: string;
  language: string;
}

/** What Web3Forms receives: its fields (access_key, subject, from_name, replyto) and the message. */
export function contactPayload(draft: ContactDraft, words: ContactWords, accessKey: string): Record<string, string> {
  const reply = draft.replyEmail.trim();
  const lines = [draft.message.trim(), "", "—"];
  if (reply) lines.push(`${words.replyLabel}: ${reply}`);
  lines.push(`${words.appLabel}: ${words.platform} · ${words.language}`);
  const payload: Record<string, string> = {
    access_key: accessKey,
    subject: `[DITHAR] ${words.typeName}: ${draft.subject.trim()}`,
    from_name: "DITHAR",
    message: lines.join("\n"),
  };
  // Replying to the email goes to the user's address, when they gave one.
  if (reply) payload.replyto = reply;
  return payload;
}

/**
 * Delivers the message through Web3Forms. Resolves { ok: true } only when Web3Forms answers success;
 * never throws.
 */
export async function sendContactMessage(draft: ContactDraft, words: ContactWords, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  const accessKey = web3formsAccessKey();
  if (!accessKey) return { ok: false, reason: "notConfigured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    const response = await fetchImpl(WEB3FORMS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(contactPayload(draft, words, accessKey)),
      signal: controller.signal,
    });
    const result: unknown = await response.json().catch(() => null);
    const accepted = response.ok && !!result && typeof result === "object" && (result as { success?: unknown }).success === true;
    return accepted ? { ok: true } : { ok: false, reason: "rejected" };
  } catch {
    return { ok: false, reason: controller.signal.aborted ? "timeout" : "offline" };
  } finally {
    clearTimeout(timer);
  }
}
