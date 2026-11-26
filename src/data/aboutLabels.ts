// Settings → عن دِثار (components/AboutView.tsx). Interface words only. The tagline and the feature
// descriptions are not written here: they are the app's own approved words from the intro film
// (data/introFilmLabels.ts — the tagline is the owner's), so the About page says nothing the app
// doesn't already say. Nothing here is religious text.
export type AboutFeature = "prayer" | "quran" | "written" | "audio" | "tasbeeh" | "widget" | "stats" | "looks";
export const ABOUT_FEATURES: readonly AboutFeature[] = ["prayer", "quran", "written", "audio", "tasbeeh", "widget", "stats", "looks"];

export const aboutLabels = {
  ar: {
    row: "عن دِثار وإخلاء المسؤولية",
    title: "عن دِثار وإخلاء المسؤولية",
    back: "رجوع",
    intro: "دِثار رفيقٌ يومي للذكر: مواقيت الصلاة والأذان، والأذكار المكتوبة والصوتية، والمصحف والتفسير، والسبحة — بالعربية والإنجليزية.",
    version: (v: string) => `الإصدار ${v}`,
    featuresTitle: "ما في دِثار",
    features: {
      prayer: "مواقيت الصلاة والأذان",
      quran: "المصحف والتفسير",
      written: "الأذكار المكتوبة",
      audio: "الأذكار الصوتية",
      tasbeeh: "السبحة",
      widget: "الودجت والمشاركة",
      stats: "الإحصائيات",
      looks: "المظهر",
    } as Record<AboutFeature, string>,
    helpTitle: "المساعدة والتواصل",
    // A plain statement of DITHAR's approach — not a legal document, not a claim of immunity, and not a
    // substitute for any permission or licence (see the last paragraph).
    disclaimerTitle: "إخلاء المسؤولية",
    disclaimer: [
      "يبذل دِثار جهدًا معقولًا لتقديم محتوى دقيق ونافع، ويحرص على ذكر مصادر النصوص الدينية التي يعرضها. ومع ذلك قد يقع خطأ أو سهو، ولا يضمن التطبيق خلوّ محتواه من ذلك.",
      "ويحترم دِثار حقوق الملكية الفكرية لأصحابها.",
      "ونرحّب بالإبلاغ عن أي خطأ أو محتوى غير دقيق أو ملاحظة تتعلق بالحقوق، ونحن مستعدون لمراجعة المادة محلّ الملاحظة، وتصحيحها أو إزالتها عند الاقتضاء.",
      "هذا البيان توضيحٌ لنهجنا، وليس بديلًا عن أي إذن أو ترخيص لازم.",
    ],
    reportTo: "للإبلاغ والتواصل:",
  },
  en: {
    row: "About & Disclaimer",
    title: "About & Disclaimer",
    back: "Back",
    intro: "DITHAR is a daily-remembrance companion: prayer times and the adhan, written and audio Adhkar, the Mushaf and Tafsir, and Tasbeeh — in Arabic and English.",
    version: (v: string) => `Version ${v}`,
    featuresTitle: "What's in DITHAR",
    features: {
      prayer: "Prayer times & Adhan",
      quran: "The Mushaf & Tafsir",
      written: "Written Adhkar",
      audio: "Audio Adhkar",
      tasbeeh: "Tasbeeh",
      widget: "Widget & sharing",
      stats: "Statistics",
      looks: "Appearance",
    } as Record<AboutFeature, string>,
    helpTitle: "Help & contact",
    disclaimerTitle: "Disclaimer",
    disclaimer: [
      "DITHAR makes reasonable efforts to provide accurate and beneficial content, and strives to cite the sources of the religious texts it shows. Errors or omissions may still occur, and the app does not guarantee that its content is free of them.",
      "DITHAR respects the intellectual property rights of their owners.",
      "We welcome reports of errors, inaccurate content or rights concerns, and we are willing to review the material in question and to correct or remove it where appropriate.",
      "This statement describes our approach; it is not a substitute for any permission or licence that may be required.",
    ],
    reportTo: "To report or get in touch:",
  },
};
