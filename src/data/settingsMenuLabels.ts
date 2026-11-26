// Settings menu: the five group titles and the short current-value words
// shown on its rows (components/SettingsMenu.tsx).
export const settingsMenuLabels = {
  ar: {
    groups: {
      record: "سجلّك",
      prayer: "الصلاة والأذان",
      adhkar: "الأذكار والتذكيرات",
      sound: "الصوت والمظهر",
      help: "المساعدة",
    },
    on: "مفعّل",
    off: "متوقف",
    /** Today's completed Adhkar sessions — the same count as Home's lamps (homeDashboardLabels.sessionsCount). */
    today: (count: string) => `اليوم: ${count}`,
  },
  en: {
    groups: {
      record: "Your record",
      prayer: "Prayer & Adhan",
      adhkar: "Adhkar & reminders",
      sound: "Sound & appearance",
      help: "Help",
    },
    on: "On",
    off: "Off",
    today: (count: string) => `Today: ${count}`,
  },
};
