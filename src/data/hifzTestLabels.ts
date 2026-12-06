// «اختبر محفوظك» (Phase 5, 2026-12-04): the tests' copy. The five self-assessment responses and the
// seven places of difficulty are worded exactly as the user specified. Nothing here judges: no
// "failure", no score; results are always the user's own report («بحسب تقديرك»).
import type { SelectReason, TestKind, TestResponse, WeakSpot } from "../lib/hifzTests";
import { count } from "./hifzPlanLabels";

type Lang = "ar" | "en";

type L = {
  title: string;
  back: string;
  hubTitle: string;
  hubSub: string;
  intro: string;
  kinds: Record<TestKind, { name: string; desc: string }>;
  noNew: string;
  suggest: Record<"after-new" | "weekly" | "monthly", string>;
  empty: string;
  toMemorized: string;
  historyLink: string;
  prefsTitle: string;
  prefsSuggest: string;
  prefsWeekly: string;
  prefsMonthly: string;
  prefsNote: string;
  of: (i: string, n: string) => string;
  surah: (name: string) => string;
  /** The starting verse only: the ending verse number is never shown before the reveal. */
  startAt: (a: string) => string;
  stopAt: string;
  /** Read for the mark between two verses inside the stopping phrase (no verse number). */
  verseBreak: string;
  /** Shown under a stopping phrase that spans a verse end. */
  verseBreakNote: string;
  page: (p: string) => string;
  reasons: Record<SelectReason, string>;
  covered: string;
  reveal: string;
  loading: string;
  textError: string;
  source: string;
  ask: string;
  responses: Record<TestResponse, string>;
  save: string;
  saveLast: string;
  skip: string;
  another: string;
  end: string;
  endNote: string;
  weakToggle: string;
  spots: Record<WeakSpot, string>;
  versesPick: string;
  wholePassage: string;
  chosenVerses: (from: string, to: string) => string;
  noteLabel: string;
  notePlaceholder: string;
  doneTitle: string;
  doneBody: (n: string) => string;
  doneNone: string;
  donePlan: string;
  again: string;
  historyTitle: string;
  reported: string;
  testedLine: (places: string, results: string) => string;
  confidentTitle: string;
  attentionTitle: string;
  changesTitle: string;
  change: (from: string, to: string) => string;
  recentTitle: string;
  historyEmpty: string;
  endedEarly: string;
  skipped: string;
  skippedRevealed: string;
  yourNote: string;
  weakPlaces: string;
  backToPlan: string;
  edit: string;
  remove: string;
  removeConfirm: string;
  cancel: string;
  saveEdit: string;
  noneYet: string;
  planDecrease: string;
  planDecreaseYes: string;
  planDecreaseNo: string;
  planTestNew: string;
};

const ar: L = {
  title: "اختبر محفوظك",
  back: "رجوع",
  hubTitle: "اختبر محفوظك",
  hubSub: "اختياري: تستدعي المقطع من حفظك، ثم تقارنه بالمصحف",
  intro: "اقرأ من حفظك بهدوء، ثم افتح النص وقارن. لا درجات ولا عدّاد؛ تقديرك أنت يساعد خطتك على معرفة ما يحتاج مزيد مراجعة.",
  kinds: {
    "after-new": { name: "اختبار بعد الحفظ الجديد", desc: "لما حفظته في الأيام السبعة الأخيرة." },
    periodic: { name: "اختبار المراجعة الدورية", desc: "مقاطع حان وقتها أو تعثّرت فيها، ومعها مقطع ثابت." },
    weekly: { name: "الاختبار الأسبوعي", desc: "خمسة مقاطع موزّعة على محفوظك، لترى ثباته." },
    monthly: { name: "الاختبار الشهري", desc: "نظرة أوسع في عشرة مقاطع، دون أن يشمل محفوظك كله." },
    random: { name: "اختبار عشوائي من المحفوظات", desc: "مقطع واحد من محفوظك، ويمكنك طلب غيره." },
    "daily-check": { name: "استحضار قصير", desc: "مقطع واحد من «خطتي»، اختياري، من إضافة دِثار." },
  },
  noNew: "لا يوجد حفظ جديد في الأيام السبعة الأخيرة.",
  suggest: {
    "after-new": "حفظت اليوم مقطعًا جديدًا؛ يمكنك اختبار استدعائه إن شئت.",
    weekly: "إن شئت، هذا وقت مناسب للاختبار الأسبوعي.",
    monthly: "إن شئت، هذا وقت مناسب للاختبار الشهري.",
  },
  empty: "لا يوجد بعدُ محفوظ مسجّل. الاختبارات تشمل ما سجّلته في «محفوظي» فقط.",
  toMemorized: "إلى محفوظي",
  historyLink: "سجلّ الاختبارات",
  prefsTitle: "الاقتراحات",
  prefsSuggest: "اقترح عليّ اختبارًا في هذه الصفحة",
  prefsWeekly: "الاختبار الأسبوعي",
  prefsMonthly: "الاختبار الشهري",
  prefsNote: "لا إشعارات؛ يظهر الاقتراح هنا فقط، ويمكنك تجاهله.",
  of: (i, n) => `${i} من ${n}`,
  surah: (name) => `سورة ${name}`,
  startAt: (a) => `ابدأ من الآية ${a}`,
  stopAt: "وانتهِ عند:",
  verseBreak: "نهاية آية",
  verseBreakNote: "الدائرة نهاية آية؛ والمقطع ينتهي بآخر كلمة.",
  page: (p) => `الصفحة ${p}`,
  reasons: {
    new: "حفظته حديثًا.",
    "plan-due": "حان وقت مراجعته في خطتك.",
    "needed-help": "احتجت فيه إلى مساعدة في آخر مرة.",
    difficulty: "ذكرت فيه شيئًا من التعثّر.",
    "not-tested-lately": "لم تختبره منذ مدة.",
    steady: "مقطع ثابت بحسب تقديرك، للاطمئنان عليه.",
    spread: "من موضع آخر في محفوظك.",
    random: "اختير عشوائيًا من محفوظك.",
    "daily-check": "استحضار قصير اخترته من «خطتي».",
  },
  covered: "اقرأ المقطع من حفظك بهدوء، ثم افتح النص لتقارن.",
  reveal: "أظهر النص",
  loading: "يُحمَّل النص…",
  textError: "تعذّر تحميل النص الآن. يمكنك تخطي المقطع أو المحاولة لاحقًا.",
  source: "نص المصحف من مشروع تنزيل، كما هو في دِثار.",
  ask: "كيف كان استدعاؤك؟",
  responses: {
    recalled: "استدعيت المقطع دون مساعدة",
    hesitated: "ترددت ثم أكملت",
    "minor-mistakes": "كانت هناك أخطاء بسيطة",
    looked: "احتجت إلى النظر في المصحف",
    "not-recalled": "لم أتمكن من استدعاء المقطع",
  },
  save: "احفظ وتابع",
  saveLast: "احفظ وأنهِ",
  skip: "تخطَّ هذا المقطع",
  another: "مقطع آخر",
  end: "أنهِ الاختبار",
  endNote: "ما قيّمته يبقى محفوظًا، وما لم تصل إليه لا يُحسب عليك.",
  weakToggle: "أين تعثّرت؟ (اختياري)",
  spots: {
    start: "بداية المقطع",
    middle: "وسط المقطع",
    end: "نهاية المقطع",
    transition: "الانتقال بين الآيات",
    forgot: "نسيان آية أو جزء منها",
    similar: "تشابه الآيات",
    general: "تردد عام دون تحديد موضع",
  },
  versesPick: "الآيات (اختياري): اضغط آية، أو أول آية ثم آخرها.",
  wholePassage: "المقطع كله",
  chosenVerses: (from, to) => (from === to ? `الآية ${from}` : `الآيات ${from}–${to}`),
  noteLabel: "ملاحظة لنفسك (اختياري)",
  notePlaceholder: "تبقى على جهازك",
  doneTitle: "انتهى الاختبار",
  doneBody: (n) => `قيّمت ${n}. ستأخذ خطتك تقديرك في الحسبان: ما احتجت فيه إلى مساعدة يتقدّم في ترتيب المراجعة، وإن تكرّر ذلك خلال أسبوعين عادت إليه خطتك قليلًا.`,
  doneNone: "لم تقيّم مقطعًا هذه المرة، ولا بأس بذلك.",
  donePlan: "تقديرك معلومة تضاف إلى خطتك، وليس شهادة على الحفظ.",
  again: "اختبار آخر",
  historyTitle: "سجلّ الاختبارات",
  reported: "بحسب تقديرك",
  testedLine: (places, results) => `مقاطع اختبرتها: ${places}، وتقييمات سجّلتها: ${results}`,
  confidentTitle: "تقول إنك تستدعيها بثقة",
  attentionTitle: "ذكرتَ أنها تحتاج مزيد مراجعة",
  changesTitle: "كيف تغيّر تقديرك",
  change: (from, to) => `من «${from}» إلى «${to}»`,
  recentTitle: "آخر الاختبارات",
  historyEmpty: "لم تختبر شيئًا بعد. حين تفعل، يظهر هنا ما قيّمته.",
  endedEarly: "أنهيته قبل آخره",
  skipped: "تخطّيته",
  skippedRevealed: "تخطّيته بعد فتح النص",
  yourNote: "ملاحظتك",
  weakPlaces: "مواضع التعثّر",
  backToPlan: "عودة إلى خطتي",
  edit: "تعديل",
  remove: "احذفها",
  removeConfirm: "تأكيد الحذف",
  cancel: "إلغاء",
  saveEdit: "حفظ التعديل",
  noneYet: "لا شيء هنا بعد.",
  planDecrease: "ذكرتَ في آخر اختبارات حفظك الجديد أنك احتجت إلى مساعدة. هل تحب تخفيف المقدار قليلًا لفترة؟",
  planDecreaseYes: "نعم، خفّفه",
  planDecreaseNo: "ليس الآن",
  planTestNew: "اختبر استدعاءه (اختياري)",
};

const en: L = {
  title: "Test your memorization",
  back: "Back",
  hubTitle: "Test your memorization",
  hubSub: "Optional: recall a passage, then compare it with the Mushaf",
  intro: "Recite from memory at your own pace, then reveal the text and compare. No scores, no counters; your own assessment helps your plan see what needs more revision.",
  kinds: {
    "after-new": { name: "After new memorization", desc: "What you memorized in the last seven days." },
    periodic: { name: "Periodic revision test", desc: "Passages that are due or where you struggled, with one steady passage." },
    weekly: { name: "Weekly test", desc: "Five passages spread across what you have memorized." },
    monthly: { name: "Monthly test", desc: "A broader look at ten passages, never everything at once." },
    random: { name: "Random passage", desc: "One passage from your memorization; ask for another if you like." },
    "daily-check": { name: "Short recall", desc: "One passage from «My plan»; optional, a DITHAR addition." },
  },
  noNew: "Nothing newly memorized in the last seven days.",
  suggest: {
    "after-new": "You memorized a new passage today; you can test your recall of it if you like.",
    weekly: "If you like, this is a good time for the weekly test.",
    monthly: "If you like, this is a good time for the monthly test.",
  },
  empty: "Nothing is registered as memorized yet. Tests only include what you registered in «My memorization».",
  toMemorized: "My memorization",
  historyLink: "Test history",
  prefsTitle: "Suggestions",
  prefsSuggest: "Suggest tests on this page",
  prefsWeekly: "Weekly test",
  prefsMonthly: "Monthly test",
  prefsNote: "No notifications; a suggestion only appears here, and you can ignore it.",
  of: (i, n) => `${i} of ${n}`,
  surah: (name) => `Surah ${name}`,
  startAt: (a) => `Start from verse ${a}`,
  stopAt: "And stop at:",
  verseBreak: "end of a verse",
  verseBreakNote: "The circle marks the end of a verse; the passage ends with the last word.",
  page: (p) => `Page ${p}`,
  reasons: {
    new: "Recently memorized.",
    "plan-due": "Due for revision in your plan.",
    "needed-help": "You needed help with it last time.",
    difficulty: "You noted some difficulty with it.",
    "not-tested-lately": "Not tested for a while.",
    steady: "Steady by your own account — a check-in.",
    spread: "From another part of your memorization.",
    random: "Chosen at random from your memorization.",
    "daily-check": "A short recall you chose from «My plan».",
  },
  covered: "Recite the passage from memory at your own pace, then reveal the text to compare.",
  reveal: "Reveal the text",
  loading: "Loading the text…",
  textError: "The text could not load right now. You can skip this passage or try later.",
  source: "Mushaf text from the Tanzil project, as used throughout DITHAR.",
  ask: "How was your recall?",
  responses: {
    recalled: "I recalled it without help",
    hesitated: "I hesitated, then completed it",
    "minor-mistakes": "There were minor mistakes",
    looked: "I needed to look at the Mushaf",
    "not-recalled": "I couldn't recall the passage",
  },
  save: "Save and continue",
  saveLast: "Save and finish",
  skip: "Skip this passage",
  another: "Another passage",
  end: "End the test",
  endNote: "What you rated is kept, and nothing you didn't reach counts against you.",
  weakToggle: "Where did you struggle? (optional)",
  spots: {
    start: "The beginning",
    middle: "The middle",
    end: "The end",
    transition: "Moving between verses",
    forgot: "Forgetting a verse or part of one",
    similar: "Similar verses",
    general: "General hesitation, no specific place",
  },
  versesPick: "Verses (optional): tap one verse, or the first and then the last.",
  wholePassage: "The whole passage",
  chosenVerses: (from, to) => (from === to ? `Verse ${from}` : `Verses ${from}–${to}`),
  noteLabel: "A note to yourself (optional)",
  notePlaceholder: "Stays on your device",
  doneTitle: "Test finished",
  doneBody: (n) => `You rated ${n}. Your plan will take it into account: what needed help moves up your revision order, and if that happens again within two weeks, your plan returns to it a little.`,
  doneNone: "You didn't rate a passage this time, and that's fine.",
  donePlan: "Your assessment is information for your plan, not a certificate of memorization.",
  again: "Another test",
  historyTitle: "Test history",
  reported: "As you reported",
  testedLine: (places, results) => `Passages tested: ${places} · Assessments recorded: ${results}`,
  confidentTitle: "You say you recall these confidently",
  attentionTitle: "You noted these need more revision",
  changesTitle: "How your assessment changed",
  change: (from, to) => `From «${from}» to «${to}»`,
  recentTitle: "Recent tests",
  historyEmpty: "You haven't tested anything yet. When you do, what you rated appears here.",
  endedEarly: "Ended early",
  skipped: "Skipped",
  skippedRevealed: "Skipped after revealing the text",
  yourNote: "Your note",
  weakPlaces: "Where you struggled",
  backToPlan: "Back to my plan",
  edit: "Edit",
  remove: "Remove",
  removeConfirm: "Confirm removal",
  cancel: "Cancel",
  saveEdit: "Save changes",
  noneYet: "Nothing here yet.",
  planDecrease: "In your recent tests of new memorization you noted needing help. Would you like a lighter amount for a while?",
  planDecreaseYes: "Yes, lighter",
  planDecreaseNo: "Not now",
  planTestNew: "Test your recall of it (optional)",
};

export const hifzTestLabels: Record<Lang, L> = { ar, en };
export type TestLabels = L;
/** As an object («قيّمت …»): accusative, so one is «مقطعًا واحدًا» and two «مقطعين». */
export const passages = (n: number, lang: Lang) => (lang === "ar" && n === 1 ? "مقطعًا واحدًا" : count(n, "passage", lang));
