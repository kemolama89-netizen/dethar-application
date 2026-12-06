import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ChevronLeft, ChevronRight, Copy, MailCheck, Send } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { contactLabels } from "../data/contactLabels";
import { CONTACT_EMAIL, CONTACT_TYPES, MESSAGE_MAX, SUBJECT_MAX, sendContactMessage, validateContact } from "../lib/contactMessage";
import type { ContactDraft, ContactField, SendFailure } from "../lib/contactMessage";

// Settings → «تواصل معنا»: a short form — type, subject, details and an optional reply address — sent from
// inside the app to DITHAR's support address through Web3Forms (lib/contactMessage.ts). «إرسال» checks the
// fields, then sends; the page says the message arrived only once Web3Forms confirms it, and otherwise
// says why it wasn't sent and keeps what the user wrote, to try again. Styled like the other Settings
// sub-views.

const CARD = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" };
const INPUT_CLASS = "min-h-[44px] w-full rounded-lg border px-3 py-2 text-[13.5px] outline-none";
const INPUT_STYLE = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" };
const INPUT_ERROR_STYLE = { ...INPUT_STYLE, borderColor: "var(--color-primary)" };
const muted = { color: "var(--color-text-muted)" };
const primaryText = { color: "var(--color-text-primary)" };
const errorText = { color: "var(--color-primary)" };

const EMPTY: ContactDraft = { type: "", subject: "", message: "", replyEmail: "" };

export function ContactView({ onBack, send: deliver = sendContactMessage }: { onBack: () => void; send?: typeof sendContactMessage }) {
  const { language, dir } = useLanguage();
  const t = contactLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const [draft, setDraft] = useState<ContactDraft>(EMPTY);
  // Errors show once Send was tried, and follow the fields as they are corrected.
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [failure, setFailure] = useState<SendFailure | null>(null);
  const [copied, setCopied] = useState(false);
  const errors = validateContact(draft);
  const shownErrors = tried ? errors : {};
  const hasErrors = Object.keys(shownErrors).length > 0;

  const set = (field: ContactField, value: string) => setDraft((d) => ({ ...d, [field]: value }));

  async function send() {
    setTried(true);
    if (status === "sending" || Object.keys(errors).length > 0 || !draft.type) return;
    setFailure(null);
    setStatus("sending");
    const result = await deliver(draft, {
      typeName: t.types[draft.type],
      replyLabel: t.replyLabel,
      appLabel: t.appLabel,
      platform: Capacitor.isNativePlatform() ? t.platformAndroid : t.platformWeb,
      language: t.languageName,
    });
    if (result.ok) {
      setStatus("sent");
    } else {
      // What the user wrote stays, to send again.
      setFailure(result.reason);
      setStatus("idle");
    }
  }
  const sending = status === "sending";

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
    } catch {
      // The address stays on screen, selectable.
    }
  }

  const fieldError = (field: ContactField) =>
    shownErrors[field] ? (
      <p id={`contact-${field}-error`} className="text-[11.5px] font-medium" style={errorText} role="alert" data-contact-error={field}>
        {t.errors[shownErrors[field]!]}
      </p>
    ) : null;
  const describedBy = (field: ContactField) => (shownErrors[field] ? `contact-${field}-error` : undefined);

  return (
    <div className="flex flex-1 flex-col pb-4" data-contact-view="">
      <div className="dithar-sticky-header mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", ...primaryText }}
        >
          <BackIcon size={18} strokeWidth={1.8} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={primaryText}>
          {t.pageTitle}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      {status === "sent" ? (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border p-4" style={CARD} role="status" data-contact-sent="">
          <div className="flex items-center gap-2">
            <MailCheck size={20} strokeWidth={1.8} style={{ color: "var(--color-gold)" }} aria-hidden="true" />
            <p className="text-[14px] font-semibold" style={primaryText}>
              {t.sent}
            </p>
          </div>
          <p className="text-[12.5px] leading-[1.7]" style={muted}>
            {t.sentHint}
          </p>
          <button
            type="button"
            onClick={() => {
              setStatus("idle");
              setFailure(null);
              setTried(false);
              setCopied(false);
              setDraft(EMPTY);
            }}
            className="self-start rounded-full border px-4 py-2 text-[13px] font-medium"
            style={{ borderColor: "var(--color-gold)", ...primaryText }}
            data-contact-new=""
          >
            {t.newMessage}
          </button>
        </div>
      ) : (
        <form
          className="mt-4 flex flex-col gap-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          aria-busy={sending || undefined}
          data-contact-form=""
        >
          <fieldset disabled={sending} className="contents">
          <p className="px-1 text-[12.5px] leading-[1.7]" style={muted}>
            {t.intro}
          </p>

          <div className="flex flex-col gap-3 rounded-2xl border p-4" style={CARD}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-type" className="text-[13px] font-semibold" style={primaryText}>
                {t.type}
              </label>
              <select
                id="contact-type"
                value={draft.type}
                onChange={(e) => set("type", e.target.value)}
                className={INPUT_CLASS}
                style={shownErrors.type ? INPUT_ERROR_STYLE : INPUT_STYLE}
                aria-invalid={shownErrors.type ? true : undefined}
                aria-describedby={describedBy("type")}
                data-contact-field="type"
              >
                <option value="" disabled>
                  {t.typePlaceholder}
                </option>
                {CONTACT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t.types[type]}
                  </option>
                ))}
              </select>
              {fieldError("type")}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-subject" className="text-[13px] font-semibold" style={primaryText}>
                {t.subject}
              </label>
              <input
                id="contact-subject"
                type="text"
                value={draft.subject}
                maxLength={SUBJECT_MAX}
                onChange={(e) => set("subject", e.target.value)}
                placeholder={t.subjectPlaceholder}
                className={INPUT_CLASS}
                style={shownErrors.subject ? INPUT_ERROR_STYLE : INPUT_STYLE}
                aria-invalid={shownErrors.subject ? true : undefined}
                aria-describedby={describedBy("subject")}
                data-contact-field="subject"
              />
              {fieldError("subject")}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-message" className="text-[13px] font-semibold" style={primaryText}>
                {t.message}
              </label>
              <textarea
                id="contact-message"
                value={draft.message}
                maxLength={MESSAGE_MAX}
                rows={6}
                onChange={(e) => set("message", e.target.value)}
                placeholder={t.messagePlaceholder}
                className={`${INPUT_CLASS} resize-y leading-[1.7]`}
                style={shownErrors.message ? INPUT_ERROR_STYLE : INPUT_STYLE}
                aria-invalid={shownErrors.message ? true : undefined}
                aria-describedby={describedBy("message")}
                data-contact-field="message"
              />
              <p className="text-end text-[11px] tabular-nums" style={muted} dir="ltr">
                {draft.message.length} / {MESSAGE_MAX}
              </p>
              {fieldError("message")}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="contact-reply" className="text-[13px] font-semibold" style={primaryText}>
                {t.replyEmail}
              </label>
              <input
                id="contact-reply"
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                value={draft.replyEmail}
                onChange={(e) => set("replyEmail", e.target.value)}
                className={INPUT_CLASS}
                style={shownErrors.replyEmail ? INPUT_ERROR_STYLE : INPUT_STYLE}
                aria-invalid={shownErrors.replyEmail ? true : undefined}
                aria-describedby={shownErrors.replyEmail ? "contact-replyEmail-error" : "contact-reply-hint"}
                data-contact-field="replyEmail"
              />
              <p id="contact-reply-hint" className="text-[11.5px]" style={muted}>
                {t.replyEmailHint}
              </p>
              {fieldError("replyEmail")}
            </div>
          </div>

          {hasErrors && (
            <p className="px-1 text-[12.5px] font-medium" style={errorText} role="alert" data-contact-errors="">
              {t.fieldErrorsTitle}
            </p>
          )}

          {failure && !hasErrors && (
            <div className="flex flex-col gap-2 rounded-2xl border p-3" style={{ ...CARD, borderColor: "var(--color-primary)" }} role="alert" data-contact-failed={failure}>
              <p className="text-[12.5px] font-medium leading-[1.7]" style={errorText}>
                {t.failed[failure]}
              </p>
              <AddressBlock t={t} copied={copied} onCopy={() => void copyAddress()} />
            </div>
          )}

          <button
            type="submit"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-[14.5px] font-semibold disabled:opacity-70"
            style={{ borderColor: "var(--color-gold)", background: "var(--color-primary)", color: "var(--color-gold-on-primary)" }}
            data-contact-send=""
          >
            <Send size={17} strokeWidth={1.8} className="rtl:-scale-x-100" aria-hidden="true" />
            {sending ? t.sending : t.send}
          </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}

/** The support address as plain, selectable text with a Copy button — shown when a send failed. */
function AddressBlock({ t, copied, onCopy }: { t: (typeof contactLabels)["ar"]; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex flex-col gap-1.5 px-1" data-contact-address="">
      <p className="text-[11.5px]" style={muted}>
        {t.orWrite}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="select-all text-[13px] font-semibold" style={primaryText} dir="ltr">
          {CONTACT_EMAIL}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium"
          style={{ borderColor: "var(--color-gold-soft)", ...primaryText }}
          data-contact-copy=""
        >
          <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
          {copied ? t.copied : t.copy}
        </button>
      </div>
    </div>
  );
}
