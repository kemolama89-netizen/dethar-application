// «الحفظ والمراجعة», Phase 2 (2026-12-04): the three methods a user can choose from.
//
// This file keeps each method's IDENTITY and its PARTS as data, so later phases build the daily
// plan on the method actually chosen — never on a generic schedule:
//   five-fortresses → its five fortresses (ids below), in the author's order and terms;
//   balanced-review → DITHAR's balanced review (a fixed review cycle + recent review + optional new);
//   dithar-adaptive → DITHAR's adaptive plan.
//
// SOURCES
// · «الحصون الخمسة»: the author's own summary «الحصون الخمسة في حفظ القرآن الكريم — طريقة سهلة ميسرة
//   وتطبيق منظم لقاعدة نبوية في حفظ القرآن بإتقان في زمن يسير»، فكرة وإعداد د/ سعيد أبو العلا أحمد حمزة
//   (PDF, 10 pages, created 2010-07-13), https://files.quranpedia.net/attachments/documents/BOOK_21057_1.pdf
//   via https://quranpedia.net/book/21057 — read page by page on 2026-12-04. Every `quote` below is
//   copied from it with the author's spelling (فى، أى، يوميا…); `page` is the PDF page. Words left out
//   are marked «…». The simple explanations (`explain`) restate his text; they add no rule of ours.
//   The author grounds the method in a Prophetic hadith; that hadith is NOT shown here (hadith text is
//   in the religious-audit scope — lib/religiousAudit.ts).
// · «منهج المراجعة المتوازنة» and «خطة دِثار التكيفية» are DITHAR's own designs, attributed to no
//   scholar or institution, and say so on screen.
// · A Kuwait Ministry of Awqaf revision method was considered and dropped (2026-12-04): no official
//   publication describing one could be found (see docs/hifz-method-sources.md).
//
// Interface copy only: no Qur'an text.

export type HifzMethodId = "five-fortresses" | "balanced-review" | "dithar-adaptive";

/** The parts a method's daily plan will be built from (later phases). */
export type FortressId = "continuous-reading" | "preparation" | "far-review" | "near-review" | "new-memorization";
export type BalancedPartId = "review-cycle" | "recent-review" | "new-optional";
export type AdaptivePartId = "adapts" | "combines" | "flexes" | "gentle";
export type MethodPartId = FortressId | BalancedPartId | AdaptivePartId;

/** A figure the author gives himself — quoted, with its page, shown folded as his (not DITHAR's). */
export type SourceQuote = { quote: string; page: number };

export type MethodPart = {
  id: MethodPartId;
  /** The part's name — for the Five Fortresses, the author's own heading. */
  name: string;
  /** An extra name the author gives it, e.g. «(التحضير الشهري)». */
  alias?: string;
  /** Plain, short explanation. */
  explain: string;
  /** The author's own figures for this part (Five Fortresses only). */
  quotes?: SourceQuote[];
};

export type MethodSource = {
  title: string;
  author: string;
  description: string;
  url: string;
  host: string;
};

export type HifzMethod = {
  id: HifzMethodId;
  /** scholarly = a named method by its author; dithar = designed by DITHAR, attributed to no one. */
  origin: "scholarly" | "dithar";
  name: string;
  byline: string;
  /** One line for the list; `summary` is the method page's fuller description. */
  short: string;
  summary: string;
  suits: string;
  /** How the parts work together. */
  relation: string;
  partsTitle: string;
  parts: MethodPart[];
  /** Said plainly for DITHAR's own designs. */
  originNote?: string;
  /** A sentence of the author's on how the parts relate, quoted. */
  relationQuote?: SourceQuote;
  /** What DITHAR will build later on this method — kept short. */
  later: string;
  /** The author's examples of a whole day's time, quoted. */
  dayQuote?: SourceQuote;
  source?: MethodSource;
};

const HOSOON_SOURCE_AR: MethodSource = {
  title: "الحصون الخمسة في حفظ القرآن الكريم",
  author: "فكرة وإعداد: د/ سعيد أبو العلا أحمد حمزة",
  description: "ملخص المؤلف للطريقة، ملف PDF في ١٠ صفحات (٢٠١٠)، منشور على موقع قرآنبيديا.",
  url: "https://files.quranpedia.net/attachments/documents/BOOK_21057_1.pdf",
  host: "quranpedia.net",
};

/** The author's own words — identical in both languages (quoted, never translated). */
const Q = {
  reading: { quote: "ويتمثل فى القراءة من المصحف بواقع جزئين يوميا على الأكثر ؛ أى ختمة نصف شهرية", page: 3 },
  readingTime: { quote: "وينبغى ألا يكون الوقت اللازم لقراءة الجزئين أكثر من ٤٠ دقيقة للجزئين معا (بصورة مجتمعة أو متفرقة)", page: 3 },
  listening: { quote: "والاستماع المنهجى: هو الاستماع إلى ختمة مرتلة كاملة بواقع حزب يوميا على الأقل.", page: 3 },
  weekly: { quote: "التحضير الأسبوعى: ويتمثل فى قراءة الصفحات المراد حفظها فى الأسبوع الذى يلى أسبوع الحفظ أى تقرأ كل يوم الـ ٧ صفحات التى ستقوم بحفظها فى الأسبوع القادم", page: 3 },
  nightly: { quote: "التحضير الليلى: ويكون فى الليلة التى تسبق يوم الحفظ وهو عبار عن تكرار صفحة الحفظ لمدة ١٥ دقيقة قبل النوم بطريقة الترتيل السريع نسبيا وقبل ذلك تكرار سماعها بتركيز شديد … لمدة ١٥ دقيقة أو عشر مرات أيهما أقرب", page: 4 },
  before: { quote: "التحضير القَبْلى: ويكون قبل الحفظ الجديد مباشرةً وهو عبارة عن تكرار الصفحة المراد حفظها بطريقة الحدر قراءة من المصحف وبتركيز لمدة ١٥ دقيقة ( حوالى ١٥ مرة).", page: 4 },
  far: { quote: "ويتمثل فى مراجعة ما يتكون من صفحات محفوظة بعد الـ ٢٠ صفحة الملاصقة لصفحة الحفظ الجديد، وهو يتكون تدريجيا؛ ويكون بواقع مرة واحدة أسبوعيا", page: 4 },
  farFull: { quote: "وهكذا حتى تمتلئ أيام الأسبوع كلها بمراجعة البعيد بواقع جزأين يوميا (٤٠ دقيقة فقط)", page: 4 },
  near: { quote: "ويتمثل فى مراجعة الـ ٢٠ صفحة الملاصقة لصفحة الحفظ الجديد يوميا ، هذه الـ ٢٠ صفحة تتكون أيضا تدريجيا", page: 4 },
  nearTime: { quote: "وهى تستغرق حوالى ٢٠ دقيقة إذا كنت منتظما فى مراجعتها يوميا", page: 5 },
  hadr: { quote: "ملحوظة هامة: مرتبة القراءة من حيث السرعة أثناء المراجعة هى (الحدر) وليس الترتيل أو التحقيق", page: 5 },
  newPage: { quote: "ومثالنا فى هذا البرنامج (صفحة واحدة) ويكون حفظها خلال ١٥ دقيقة فقط من خلال تطبيق أركان الحفظ السليم (٢٧ ركنا) وتجنب أخطاء الحفظ .", page: 5 },
  relation: { quote: "فإن هذه صفحات ستكون سهلة جدا لأنها مرت بمراحل التحضير كلها ومرحلة مراجعة القريب ومرحلة الحفظ نفسه حتى وصلت إلى حصن مراجعة البعيد", page: 4 },
  day: { quote: "الوقت اللازم فى هذا اليوم: ١٠٩ دقيقة ( موزعة على اليوم وفى الصلوات).", page: 5 },
} satisfies Record<string, SourceQuote>;

const ar: Record<HifzMethodId, HifzMethod> = {
  "five-fortresses": {
    id: "five-fortresses",
    origin: "scholarly",
    name: "الحصون الخمسة",
    byline: "د. سعيد أبو العلا حمزة",
    short: "خمسة أعمال يومية تحيط بالحفظ الجديد كدوائر متداخلة.",
    summary: "خمسة أعمال يومية تحيط بالحفظ الجديد كدوائر متداخلة، يحمي بعضها بعضًا: قراءة مستمرة واستماع، ثم تحضير، ثم مراجعة البعيد، ثم مراجعة القريب، وفي قلبها الحفظ الجديد.",
    suits: "قد تناسبك إن أردت طريقة مكتملة المعالم، ويتّسع يومك لورد منتظم.",
    relation: "تمرّ كل صفحة بالتحضير، ثم الحفظ، ثم مراجعة القريب، ثم مراجعة البعيد؛ ولذلك يرى المؤلف أن صفحات البعيد تصير سهلة.",
    relationQuote: Q.relation,
    partsTitle: "الحصون الخمسة",
    parts: [
      {
        id: "continuous-reading",
        name: "القراءة المستمرة والاستماع المنهجي",
        alias: "التحضير الشهري",
        explain: "قراءة يومية من المصحف، واستماع منتظم إلى ختمة مرتّلة؛ فيبقى القرآن كله قريبًا من سمعك ولسانك.",
        quotes: [Q.reading, Q.readingTime, Q.listening],
      },
      {
        id: "preparation",
        name: "التحضير",
        alias: "ويسمّيه المؤلف أقوى حصن لقلعة الحفظ",
        explain: "تمرّ الصفحة بثلاث مراحل قبل حفظها: تحضير أسبوعي تقرأ فيه صفحات الأسبوع القادم، وليلي تكرّر فيه صفحة الغد قبل النوم وتستمع إليها، وقَبْلي تكرّرها قبل حفظها مباشرة.",
        quotes: [Q.weekly, Q.nightly, Q.before],
      },
      {
        id: "far-review",
        name: "مراجعة البعيد",
        alias: "طريقة الأنابيب",
        explain: "ما تجاوز آخر عشرين صفحة حفظتها يدخل مراجعة أسبوعية، تتوزّع على أيام الأسبوع ويمتلئ كل يوم شيئًا فشيئًا.",
        quotes: [Q.far, Q.farFull],
      },
      {
        id: "near-review",
        name: "مراجعة القريب",
        explain: "مراجعة يومية للصفحات العشرين الملاصقة لصفحة الحفظ الجديد، تتكوّن تدريجيًا مع حفظك.",
        quotes: [Q.near, Q.nearTime, Q.hadr],
      },
      {
        id: "new-memorization",
        name: "الحفظ الجديد",
        explain: "في قلب الدوائر. ومثال المؤلف صفحة واحدة.",
        quotes: [Q.newPage],
      },
    ],
    later: "سيعرض دِثار لاحقًا يومك على هذه الحصون الخمسة نفسها. وأي تكييف للمقادير سيُذكر أنه من دِثار، لا من المؤلف.",
    dayQuote: Q.day,
    source: HOSOON_SOURCE_AR,
  },
  "balanced-review": {
    id: "balanced-review",
    origin: "dithar",
    name: "منهج المراجعة المتوازنة",
    byline: "من تصميم دِثار",
    short: "المراجعة أساس يومك، والحفظ الجديد بقدر وقتك.",
    summary: "يجعل المراجعة أساس يومك: ورد ثابت يدور على محفوظك كله، ومراجعة لما حفظته قريبًا، ثم حفظ جديد بقدر ما يتّسع له وقتك، أو بلا جديد إن أردت التثبيت.",
    suits: "قد يناسبك إن كان عندك محفوظ تريد أن تحفظه من التفلّت، أو تعود إلى المراجعة بعد انقطاع.",
    relation: "أنت تختار المقادير مرة واحدة، فتبقى ثابتة لا تتغيّر من تلقاء نفسها، إلا إذا غيّرتها أنت.",
    partsTitle: "أجزاؤه",
    parts: [
      { id: "review-cycle", name: "ورد المراجعة", explain: "دورة تمرّ على محفوظك كله، بطول تختاره." },
      { id: "recent-review", name: "مراجعة الجديد", explain: "عناية يومية بما حفظته حديثًا حتى يثبت." },
      { id: "new-optional", name: "الحفظ الجديد", alias: "اختياري", explain: "بقدر ما يتّسع له وقتك، ويمكن تركه أيامًا للتثبيت." },
    ],
    originNote: "منهج صمّمه دِثار، وليس منسوبًا إلى عالم أو جهة.",
    later: "سيبني دِثار لاحقًا يومك على هذه الأجزاء الثلاثة، بالمقادير التي تختارها.",
  },
  "dithar-adaptive": {
    id: "dithar-adaptive",
    origin: "dithar",
    name: "خطة دِثار التكيفية",
    byline: "من تصميم دِثار",
    short: "خطة تتكيّف مع وقتك وتقدّمك: تزيد وتخفّ وتتوقف.",
    summary: "تُبنى على ما أخبرتنا به عن حفظك ووقتك، وتجمع حفظًا جديدًا ومراجعة لما سبق. يزيد وردها أو يخفّ أو يتوقف مؤقتًا بحسب ظروفك.",
    suits: "قد تناسبك إن لم تُرد الالتزام بطريقة مسمّاة، أو كان وقتك يتغيّر من يوم لآخر.",
    relation: "تتغيّر مع تقدّمك وظروفك، لتبقى المواظبة ممكنة بلا ضغط.",
    partsTitle: "كيف تعمل",
    parts: [
      { id: "adapts", name: "على قدرك", explain: "تبدأ من مستوى حفظك والوقت المتاح لك." },
      { id: "combines", name: "جديد ومراجعة معًا", explain: "تجمع الحفظ الجديد ومراجعة ما سبق في ورد واحد." },
      { id: "flexes", name: "تزيد وتخفّ وتتوقف", explain: "يزيد الورد أو يخفّ أو يتوقف مؤقتًا بحسب ظروفك وتقدّمك." },
      { id: "gentle", name: "بلا ضغط", explain: "غايتها أن يدوم حفظك، لا أن تُثقل عليك." },
    ],
    originNote: "خطة صمّمها دِثار، وليست منهجًا علميًا معتمدًا، ولا منسوبة إلى عالم أو جهة.",
    later: "سيحسب دِثار وردك لاحقًا من إجاباتك وتقدّمك.",
  },
};

const en: Record<HifzMethodId, HifzMethod> = {
  "five-fortresses": {
    ...ar["five-fortresses"],
    name: "The Five Fortresses",
    byline: "Dr. Saeed Abu Al-Ola Hamza",
    short: "Five daily practices around new memorization, like circles within circles.",
    summary: "Five daily practices around new memorization, like circles within circles that protect one another: continuous reading and listening, then preparation, then distant review, then recent review — and new memorization at the heart.",
    suits: "May suit you if you want a complete, well-defined method and your day has room for a regular routine.",
    relation: "Every page passes through preparation, then memorization, then recent review, then distant review — which is why the author finds the distant pages become easy.",
    partsTitle: "The five fortresses",
    parts: [
      { ...ar["five-fortresses"].parts[0], name: "Continuous reading and methodical listening", alias: "the monthly preparation", explain: "Daily reading from the Mushaf, and regular listening to a recited khatma — so the whole Qur'an stays close to your ear and tongue." },
      { ...ar["five-fortresses"].parts[1], name: "Preparation", alias: "the author calls it the strongest fortress", explain: "A page goes through three stages before you memorize it: weekly (reading next week's pages), nightly (repeating tomorrow's page before sleep, and listening to it), and just before (repeating it right before memorizing)." },
      { ...ar["five-fortresses"].parts[2], name: "Distant review", alias: "the 'pipes' method", explain: "Whatever lies beyond your last twenty pages enters a weekly review, spread over the days of the week, each day filling up little by little." },
      { ...ar["five-fortresses"].parts[3], name: "Recent review", explain: "A daily review of the twenty pages next to the new page, built up gradually as you memorize." },
      { ...ar["five-fortresses"].parts[4], name: "New memorization", explain: "At the heart of the circles. The author's example is one page." },
    ],
    later: "Later, DITHAR will lay out your day on these same five fortresses. Any adjustment of amounts will be marked as DITHAR's, not the author's.",
    source: { ...HOSOON_SOURCE_AR, description: "The author's summary of the method, a 10-page PDF (2010), published on Quranpedia." },
  },
  "balanced-review": {
    ...ar["balanced-review"],
    name: "Balanced Review",
    byline: "Designed by DITHAR",
    short: "Review at the core of your day; new memorization as time allows.",
    summary: "Makes review the core of your day: a fixed portion that cycles through everything you've memorized, care for what you memorized recently, then new memorization as your time allows — or none, if you want to consolidate.",
    suits: "May suit you if you have memorization you want to keep from slipping, or you're coming back to review after a break.",
    relation: "You choose the amounts once; they stay fixed and never change by themselves — only when you change them.",
    partsTitle: "Its parts",
    parts: [
      { ...ar["balanced-review"].parts[0], name: "Review portion", explain: "A cycle through everything you've memorized, of a length you choose." },
      { ...ar["balanced-review"].parts[1], name: "Recent review", explain: "Daily care for what you memorized recently, until it's firm." },
      { ...ar["balanced-review"].parts[2], name: "New memorization", alias: "optional", explain: "As much as your time allows — and it can pause for days to consolidate." },
    ],
    originNote: "A method designed by DITHAR, not attributed to any scholar or institution.",
    later: "Later, DITHAR will build your day on these three parts, with the amounts you choose.",
  },
  "dithar-adaptive": {
    ...ar["dithar-adaptive"],
    name: "DITHAR Adaptive Plan",
    byline: "Designed by DITHAR",
    short: "A plan that adapts to your time and progress: it grows, lightens and pauses.",
    summary: "Built on what you told us about your memorization and your time, combining new memorization with review. Its portion grows, lightens or pauses with your circumstances.",
    suits: "May suit you if you'd rather not commit to a named method, or your time changes from day to day.",
    relation: "It changes with your progress and circumstances, so keeping it up stays possible, without pressure.",
    partsTitle: "How it works",
    parts: [
      { ...ar["dithar-adaptive"].parts[0], name: "Fitted to you", explain: "It starts from your level and the time you have." },
      { ...ar["dithar-adaptive"].parts[1], name: "New and review together", explain: "New memorization and review of what came before, in one portion." },
      { ...ar["dithar-adaptive"].parts[2], name: "Grows, lightens, pauses", explain: "The portion grows, lightens or pauses with your circumstances and progress." },
      { ...ar["dithar-adaptive"].parts[3], name: "No pressure", explain: "Its aim is that your memorization lasts — not to weigh on you." },
    ],
    originNote: "A plan designed by DITHAR — not an established scholarly method, and not attributed to any scholar or institution.",
    later: "Later, DITHAR will work out your portion from your answers and progress.",
  },
};

export const HIFZ_METHOD_IDS: readonly HifzMethodId[] = ["five-fortresses", "balanced-review", "dithar-adaptive"];
export const hifzMethods = { ar, en };
