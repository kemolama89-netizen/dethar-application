// Settings → «تواصل معنا» (components/ContactView.tsx).
import type { ContactError, ContactField, ContactType, SendFailure } from "../lib/contactMessage";

export interface ContactLabels {
  row: string;
  rowHint: string;
  pageTitle: string;
  back: string;
  intro: string;
  type: string;
  typePlaceholder: string;
  types: Record<ContactType, string>;
  subject: string;
  subjectPlaceholder: string;
  message: string;
  messagePlaceholder: string;
  replyEmail: string;
  replyEmailHint: string;
  send: string;
  errors: Record<ContactError, string>;
  fieldErrorsTitle: string;
  fieldNames: Record<ContactField, string>;
  sending: string;
  sent: string;
  sentHint: string;
  failed: Record<SendFailure, string>;
  orWrite: string;
  copy: string;
  copied: string;
  newMessage: string;
  replyLabel: string;
  appLabel: string;
  platformAndroid: string;
  platformWeb: string;
  languageName: string;
}

export const contactLabels: Record<"ar" | "en", ContactLabels> = {
  ar: {
    row: "تواصل معنا",
    rowHint: "اقتراح أو استفسار أو بلاغ عن مشكلة",
    pageTitle: "تواصل معنا",
    back: "رجوع",
    intro: "يسعدنا أن نسمع منك. اكتب رسالتك واضغط «إرسال»، فتصل إلى فريق دِثار مباشرة.",
    type: "نوع الرسالة",
    typePlaceholder: "اختر نوع الرسالة",
    types: { suggestion: "اقتراح", inquiry: "استفسار", problem: "الإبلاغ عن مشكلة", other: "أخرى" },
    subject: "الموضوع",
    subjectPlaceholder: "عنوان قصير لرسالتك",
    message: "تفاصيل الرسالة",
    messagePlaceholder: "اكتب رسالتك هنا",
    replyEmail: "بريدك الإلكتروني (اختياري)",
    replyEmailHint: "لنردّ عليك إن احتجنا.",
    send: "إرسال",
    errors: {
      required: "هذا الحقل مطلوب.",
      tooLong: "النص أطول من المسموح.",
      invalidEmail: "اكتب بريدًا إلكترونيًا صحيحًا، أو اتركه فارغًا.",
    },
    fieldErrorsTitle: "يرجى مراجعة الحقول المطلوبة قبل الإرسال.",
    fieldNames: { type: "نوع الرسالة", subject: "الموضوع", message: "تفاصيل الرسالة", replyEmail: "البريد الإلكتروني" },
    sending: "جارٍ الإرسال…",
    sent: "وصلت رسالتك، شكرًا لك.",
    sentHint: "سنقرؤها في أقرب وقت، وإن تركت بريدك فسنرد عليك عند الحاجة.",
    failed: {
      notConfigured: "لم تُرسل الرسالة: خدمة الرسائل غير مهيّأة في هذا الإصدار من التطبيق.",
      offline: "لم تُرسل الرسالة: تعذّر الاتصال. تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.",
      timeout: "لم تُرسل الرسالة: انتهت مهلة الاتصال. حاول مرة أخرى.",
      rejected: "لم تُرسل الرسالة: رفضتها خدمة الإرسال. حاول مرة أخرى بعد قليل.",
    },
    orWrite: "ويمكنك أيضًا مراسلتنا على:",
    copy: "نسخ العنوان",
    copied: "تم نسخ العنوان",
    newMessage: "رسالة جديدة",
    replyLabel: "للرد",
    appLabel: "التطبيق",
    platformAndroid: "دِثار لأندرويد",
    platformWeb: "دِثار على الويب",
    languageName: "العربية",
  },
  en: {
    row: "Contact us",
    rowHint: "A suggestion, a question or a problem report",
    pageTitle: "Contact us",
    back: "Back",
    intro: "We'd love to hear from you. Write your message and tap «Send»; it goes straight to the DITHAR team.",
    type: "Message type",
    typePlaceholder: "Choose a message type",
    types: { suggestion: "Suggestion", inquiry: "Inquiry", problem: "Report a problem", other: "Other" },
    subject: "Subject",
    subjectPlaceholder: "A short title for your message",
    message: "Message details",
    messagePlaceholder: "Write your message here",
    replyEmail: "Your email (optional)",
    replyEmailHint: "So we can reply if needed.",
    send: "Send",
    errors: {
      required: "This field is required.",
      tooLong: "This text is longer than allowed.",
      invalidEmail: "Enter a valid email address, or leave it empty.",
    },
    fieldErrorsTitle: "Please check the required fields before sending.",
    fieldNames: { type: "Message type", subject: "Subject", message: "Message details", replyEmail: "Email" },
    sending: "Sending…",
    sent: "Your message arrived. Thank you.",
    sentHint: "We'll read it soon, and if you left your email we'll reply when needed.",
    failed: {
      notConfigured: "Not sent: messaging isn't set up in this version of the app.",
      offline: "Not sent: couldn't connect. Check your internet connection and try again.",
      timeout: "Not sent: the connection timed out. Try again.",
      rejected: "Not sent: the delivery service refused it. Try again shortly.",
    },
    orWrite: "You can also write to us at:",
    copy: "Copy address",
    copied: "Address copied",
    newMessage: "New message",
    replyLabel: "Reply to",
    appLabel: "App",
    platformAndroid: "DITHAR for Android",
    platformWeb: "DITHAR on the web",
    languageName: "English",
  },
};
