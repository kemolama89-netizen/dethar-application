// Interface text for the Hifz daily reminder (Phase 4B, 2026-12-06): the notification itself, built from
// the day's actual tasks in «خطتي» (lib/hifzNotify.ts), and its settings page. Interface words, surah names
// and verse numbers only: no Qur'an text, ever. Calm wording: no streaks, no pressure, no guilt.
import type { Track } from "../lib/hifzPlanModel";

/** The tracks a reminder names: memorization and revision from memory (never reading, listening or preparation). */
export type NotifyTrack = Extract<Track, "new" | "recent" | "old" | "near" | "far" | "weak">;

const arDigits = (n: number) => new Intl.NumberFormat("ar-EG", { useGrouping: false }).format(n);

export const hifzNotifyLabels = {
  ar: {
    noticeTitle: "الحفظ والمراجعة اليوم",
    /** Section names as «خطتي» shows them; Five Fortresses keeps the author's names. */
    track: {
      new: "حفظ جديد",
      recent: "تثبيت المحفوظ الجديد",
      old: "مراجعة المحفوظ السابق",
      near: "مراجعة القريب",
      far: "مراجعة البعيد",
      weak: "مواضع تحتاج عناية",
    } satisfies Record<NotifyTrack, string>,
    surah: (name: string) => `سورة ${name}`,
    verses: (from: number, to: number) => (from === to ? `الآية ${arDigits(from)}` : to === from + 1 ? `الآيتان ${arDigits(from)} و${arDigits(to)}` : `الآيات ${arDigits(from)}–${arDigits(to)}`),
    page: (page: number) => `الصفحة ${arDigits(page)}`,
    /** Further passages inside one task. */
    morePassages: (n: number) => (n === 1 ? "ومقطع آخر" : n === 2 ? "ومقطعان آخران" : n <= 10 ? `و${arDigits(n)} مقاطع أخرى` : `و${arDigits(n)} مقطعًا آخر`),
    /** Tasks beyond the three shown. */
    moreTasks: (n: number) => (n === 1 ? "ومهمة أخرى في خطتك" : n === 2 ? "ومهمتان أخريان في خطتك" : n <= 10 ? `و${arDigits(n)} مهام أخرى في خطتك` : `و${arDigits(n)} مهمة أخرى في خطتك`),
    line: (track: string, passage: string) => `${track}: ${passage}`,
    sep: "، ",

    // Settings → تذكير الحفظ والمراجعة
    settingsRow: "تذكير الحفظ والمراجعة",
    back: "رجوع",
    master: "التذكير اليومي",
    on: "مفعّل",
    off: "متوقف",
    enable: "تفعيل",
    disable: "إيقاف",
    intro: "إشعار واحد في اليوم بمهام «خطتي» الفعلية: السورة والآيات، بلا نص قرآني. لا يأتي في يوم أتممت مهامه، ولا يُرسل عن يوم مضى. فتحه يعرض خطة اليوم ولا يسجّل شيئًا؛ لا يُحتسب إلا ما تقيّمه بنفسك.",
    time: "وقت التذكير",
    status: "حالته على هذا الجهاز",
    notificationsOn: "الإشعارات مسموح بها.",
    notificationsOff: "الإشعارات متوقفة لدِثار في إعدادات أندرويد، فلن يظهر التذكير.",
    openNotificationSettings: "فتح إعدادات الإشعارات",
    exactOn: "المنبّهات الدقيقة مسموح بها، فيأتي التذكير في وقته.",
    exactOff: "«المنبّهات والتذكيرات» غير مسموح بها، فقد يتأخر التذكير عن وقته بعض الدقائق أو أكثر.",
    openExactSettings: "السماح بالمنبّهات الدقيقة",
    battery: "توفير البطارية مفعّل لدِثار، وقد يؤخّر التذكير أو يمنعه على بعض الأجهزة.",
    next: (date: string, time: string) => `التذكير القادم: ${date}، الساعة ${time}.`,
    noneScheduled: "لا تذكير مجدول الآن: لا مهام باقية في الأيام المُعدّة.",
    prepared: (date: string) => `أُعدّت التذكيرات حتى ${date}. بعده يتوقف التذكير حتى تفتح دِثار فتتجدد الأيام.`,
    noPlan: "لا خطة بعد. يبدأ التذكير حين تُعدّ «خطتي» في الحفظ والمراجعة.",
    limitsTitle: "حدود أندرويد",
    limits: [
      "يُعدّ التذكير لأربعة عشر يومًا من آخر فتح لدِثار، ويتجدد كلما فتحته أو غيّرت خطتك.",
      "إن فات وقته والهاتف مغلق، أو تأخر أكثر من ساعتين، لا يأتي متأخرًا، وينتظر اليوم التالي.",
      "بعد إعادة تشغيل الهاتف أو تحديث التطبيق أو تغيير الوقت والمنطقة الزمنية يُعاد ضبطه تلقائيًا، إلا على أجهزة تمنع ذلك بإعدادات البطارية.",
      "إن أوقفتَ دِثار قسرًا من إعدادات أندرويد («فرض الإيقاف»)، يلغي النظام تذكيراته كلها حتى تفتح التطبيق مرة أخرى.",
    ],
    webOnly: "التذكير متاح في تطبيق أندرويد فقط.",
  },
  en: {
    noticeTitle: "Today's memorization and revision",
    track: {
      new: "New memorization",
      recent: "Consolidating what's new",
      old: "Reviewing earlier memorization",
      near: "Recent review",
      far: "Distant review",
      weak: "Passages needing attention",
    } satisfies Record<NotifyTrack, string>,
    surah: (name: string) => name,
    verses: (from: number, to: number) => (from === to ? `verse ${from}` : `verses ${from}–${to}`),
    page: (page: number) => `page ${page}`,
    morePassages: (n: number) => `and ${n} more passage${n === 1 ? "" : "s"}`,
    moreTasks: (n: number) => `and ${n} more task${n === 1 ? "" : "s"} in your plan`,
    line: (track: string, passage: string) => `${track}: ${passage}`,
    sep: ", ",

    settingsRow: "Memorization & Revision Reminder",
    back: "Back",
    master: "Daily reminder",
    on: "On",
    off: "Off",
    enable: "Turn on",
    disable: "Turn off",
    intro: "One notification a day with your plan's actual tasks: the surah and verses, never Qur'an text. None on a day whose tasks you've finished, and none for a day that has passed. Opening it shows today's plan and records nothing; only what you rate yourself counts.",
    time: "Reminder time",
    status: "On this device",
    notificationsOn: "Notifications are allowed.",
    notificationsOff: "Notifications are turned off for DITHAR in Android's settings, so the reminder won't appear.",
    openNotificationSettings: "Open notification settings",
    exactOn: "Exact alarms are allowed, so the reminder comes on time.",
    exactOff: "\"Alarms & reminders\" isn't allowed, so the reminder may come some minutes late or more.",
    openExactSettings: "Allow exact alarms",
    battery: "Battery optimization is on for DITHAR; on some phones it can delay or block the reminder.",
    next: (date: string, time: string) => `Next reminder: ${date} at ${time}.`,
    noneScheduled: "No reminder is scheduled now: no tasks remain in the prepared days.",
    prepared: (date: string) => `Reminders are prepared until ${date}. After that they stop until you open DITHAR and the days are renewed.`,
    noPlan: "No plan yet. The reminder starts once «My plan» is set up in Memorization & revision.",
    limitsTitle: "Android's limits",
    limits: [
      "Reminders are prepared for 14 days from when DITHAR was last opened, and renewed whenever you open it or change your plan.",
      "If its time passes while the phone is off, or it is more than two hours late, it doesn't come late; it waits for the next day.",
      "After a restart, an app update or a change of time or time zone it is set again automatically, unless the phone's battery settings prevent it.",
      "If DITHAR is force-stopped in Android's settings, Android cancels all its reminders until you open the app again.",
    ],
    webOnly: "The reminder is available in the Android app only.",
  },
};

export type HifzNotifyLabels = (typeof hifzNotifyLabels)["ar"];
