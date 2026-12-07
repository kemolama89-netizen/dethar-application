// Interface copy for «خطتي» — the daily memorization and revision plan (Phase 4, 2026-12-04).
// Plain, calm wording: no streaks, scores or pressure; self-reports are called what they are.
// The Five Fortresses' own figures are the author's (data/hifzMethods.ts); every amount DITHAR
// changes is marked as DITHAR's. No Qur'an text here.
import type { DayNote, Outcome, ReasonCode } from "../lib/hifzPlanModel";


// ——— Counting, with Arabic number agreement ————————————————————————————————————————————
const arDigits = (n: number) => new Intl.NumberFormat("ar-EG", { useGrouping: false }).format(n);
type Forms = { one: string; two: string; twoGen: string; few: string; many: string };
const AR = {
  day: { one: "يوم", two: "يومان", twoGen: "يومين", few: "أيام", many: "يومًا" },
  minute: { one: "دقيقة", two: "دقيقتان", twoGen: "دقيقتين", few: "دقائق", many: "دقيقة" },
  month: { one: "شهر", two: "شهران", twoGen: "شهرين", few: "أشهر", many: "شهرًا" },
  year: { one: "سنة", two: "سنتان", twoGen: "سنتين", few: "سنوات", many: "سنة" },
  passage: { one: "مقطع واحد", two: "مقطعان", twoGen: "مقطعين", few: "مقاطع", many: "مقطعًا" },
  page: { one: "صفحة واحدة", two: "صفحتان", twoGen: "صفحتين", few: "صفحات", many: "صفحة" },
} satisfies Record<string, Forms>;
const EN = { day: "day", minute: "min", month: "month", year: "year", passage: "passage", page: "page" } as const;
/** The author's pipes are weekdays, from Saturday (0) to Friday (6). */
const AR_WEEKDAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const EN_WEEKDAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
/** "٣ أيام", "يومين", "١٥ يومًا" — `gen` for the genitive (after «كل», «نحو», «على», «إلى»). */
export function count(n: number, unit: keyof typeof AR, lang: "ar" | "en", gen = true): string {
  if (lang === "en") return unit === "minute" ? `${n} min` : `${n} ${EN[unit]}${n === 1 ? "" : "s"}`;
  const f = AR[unit];
  if (n === 1) return f.one;
  if (n === 2) return gen ? f.twoGen : f.two;
  return `${arDigits(n)} ${n >= 3 && n <= 10 ? f.few : f.many}`;
}
/** A span of months, in years once it is two years or more. */
export function duration(months: number, lang: "ar" | "en", gen = true): string {
  const m = Math.max(1, Math.round(months));
  return m >= 24 ? count(Math.round(m / 12), "year", lang, gen) : count(m, "month", lang, gen);
}

type L = {
  title: string;
  back: string;
  noMethod: string;
  entryTitle: string;
  entrySub: string;
  chooseMethod: string;
  today: string;
  methodLine: (name: string) => string;
  sections: Record<"new" | "recent" | "old", { title: string; sub: (method: "balanced-review" | "dithar-adaptive") => string }>;
  ffSections: Record<"reading" | "prep" | "far" | "near" | "new", string>;
  reasons: Record<ReasonCode, (n?: number) => string>;
  notes: Record<DayNote, string>;
  adaptiveHeld: string;
  outcomesReview: Record<Outcome, string>;
  outcomesNew: Record<Outcome, string>;
  outcomeAsk: string;
  outcomeAskNew: string;
  did: string;
  postpone: string;
  postponed: string;
  doneMark: string;
  minutes: (n: string) => string;
  pages: (a: string, b: string) => string;
  morePages: (n: number) => string;
  daySummary: (planned: string, daily: string) => string;
  noRecent: string;
  undo: string;
  cancel: string;
  ditharAmount: string;
  beforeMemorizing: string;
  listeningTask: (hizb: string) => string;
  readingTask: (a: string, b: string) => string;
  prepWeeklyTask: string;
  prepNightlyTask: string;
  increaseYes: string;
  increaseNo: string;
  whyMissed: string;
  whyMissedBody: string;
  whatPostpone: string;
  whatPostponeBody: string;
  selfNote: string;
  adjust: string;
  map: string;
  allDone: string;
  // setup
  setupIntro: string;
  qMinutes: string;
  qMinutesHint: string;
  minutesOpt: (n: string) => string;
  qDays: string;
  daysOpt: (n: string) => string;
  daysEvery: string;
  qTarget: string;
  qTargetHint: string;
  targetNone: string;
  targetYears: (n: number, d: string) => string;
  qOrder: string;
  orderBackward: string;
  orderForward: string;
  orderSurah: string;
  pickSurah: string;
  qAssess: string;
  qAssessHint: string;
  assessYes: string;
  assessSkip: string;
  // assessment
  /** The passage's number and its difficulty step (the adaptive estimate has no fixed count). */
  assessTitle: (i: string, step: string) => string;
  assessSteps: readonly string[];
  assessKnown: string;
  assessKnownHint: string;
  assessNoMore: string;
  strengthTitle: string;
  strengthIntro: string;
  qLook: string;
  lookOpt: Record<"rarely" | "sometimes" | "often", string>;
  qLastRevision: string;
  lastRevisionOpt: Record<"week" | "month" | "longer", string>;
  strengthNext: string;
  resultTitle: string;
  resultCoverage: (pages: string) => string;
  resultCoverageNone: string;
  resultStrength: Record<"steady" | "needs-review" | "needs-much-review", string>;
  resultComfortable: (amount: string) => string;
  resultComfortableNone: string;
  resultNote: string;
  resultContinue: string;
  assessRead: string;
  assessTime: string;
  timeOpt: Record<"2" | "5" | "10" | "15" | "20", string>;
  hide: string;
  showAgain: string;
  assessRecall: string;
  assessNext: string;
  assessSkipRest: string;
  assessResult: (m: string) => string;
  assessResultNote: string;
  sourceNote: string;
  // proposal
  proposalTitle: string;
  newLine: (amount: string, days: string) => string;
  newNone: string;
  newPausedLine: string;
  newFirst: (what: string) => string;
  revisionLine: (m: string) => string;
  cycleOk: (d: string) => string;
  cycleLong: (d: string) => string;
  cycleNoTime: string;
  ffFarOk: string;
  ffFarLong: (d: string) => string;
  cycleAccept: (d: string) => string;
  cycleOther: string;
  cycleDays: (d: string) => string;
  estimate: (a: string, b: string) => string;
  estimateNote: string;
  targetComfortable: (m: string) => string;
  targetTight: (m: string) => string;
  targetUnrealistic: (m: string, s: string) => string;
  targetKeep: string;
  targetUse: (s: string) => string;
  begin: string;
  less: string;
  more: string;
  amount: Record<string, string>;
  // adjust
  adjustTitle: string;
  amountLabel: string;
  pause: string;
  resume: string;
  pausedNow: string;
  minutesLabel: string;
  daysLabel: string;
  targetLabel: string;
  cycleLabel: string;
  reassess: string;
  saved: string;
  done: string;
  // Phase 4A of the daily revision program (2026-12-05)
  skip: string;
  skipped: string;
  weakTitle: string;
  weakSub: string;
  weakFfSub: string;
  addedTitle: string;
  addOpen: string;
  addTitle: string;
  addHint: string;
  addEmpty: string;
  addRow: (page: string, passage: string) => string;
  returnYes: string;
  returnNo: string;
  coverageTitle: string;
  coverageRound: (n: string) => string;
  coverageBookmark: (page: string, juz: string) => string;
  coverageCatchUp: string;
  coveragePages: (done: string, total: string) => string;
  coverageFinished: (n: string) => string;
  coverageBalanced: string;
  coverageAdaptive: string;
  coverageFf: string;
  revisionTitle: string;
  revisionNote: string;
  targetJuzLabel: string;
  targetJuzOpt: (n: 2 | 3) => string;
  targetJuzHint: (method: "balanced-review" | "dithar-adaptive") => string;
  minRoundLabel: string;
  minRoundHint: string;
  weakShareLabel: string;
  weakShareOpt: (pct: string) => string;
  weakShareOff: string;
  weakShareHint: (ff: boolean) => string;
  ffPipesLabel: string;
  ffPipesAuthor: string;
  ffPipesEven: string;
  ffPipesHint: string;
  /** D11: the day's optional short recall checks (a DITHAR addition). */
  checksTitle: string;
  checksSub: string;
  checkRow: (surah: string, from: string, to: string) => string;
  checksLabel: string;
  checksOff: string;
  checksHint: string;
};

const ar: L = {
  title: "خطتي",
  back: "رجوع",
  entryTitle: "خطتي اليوم",
  entrySub: "حفظ ومراجعة على قدر وقتك",
  noMethod: "تُبنى خطتك على المنهج الذي تختاره. اختر منهجك أولًا، ثم تعود إلى هنا.",
  chooseMethod: "اختيار المنهج",
  today: "يومك",
  methodLine: (name) => `على ${name}`,
  sections: {
    new: { title: "الحفظ الجديد", sub: (m) => (m === "balanced-review" ? "اختياري في هذا المنهج" : "على قدر ثباتك") },
    recent: { title: "تثبيت المحفوظ الجديد", sub: (m) => (m === "balanced-review" ? "مراجعة الجديد" : "على قدرك") },
    old: { title: "مراجعة المحفوظ السابق", sub: (m) => (m === "balanced-review" ? "ورد المراجعة" : "تزيد وتخفّ بحسب حالك") },
  },
  ffSections: { reading: "القراءة المستمرة والاستماع المنهجي", prep: "التحضير", far: "مراجعة البعيد", near: "مراجعة القريب", new: "الحفظ الجديد" },
  reasons: {
    "new-next": () => "التالي في ترتيب حفظك.",
    "new-gentle-return": () => "أهلًا بعودتك؛ مقدار أخفّ اليوم لتستأنف براحة.",
    "new-retry": () => "لم يكتمل حفظه في المرة السابقة، فنعود إليه بهدوء.",
    "recent-ladder": () => "حفظته حديثًا؛ تُعاد مراجعته على فترات تتباعد شيئًا فشيئًا حتى يثبت.",
    "recent-difficult": () => "ذكرتَ صعوبة فيه، فقرّبنا موعد مراجعته.",
    "old-interval": () => "حان موعده؛ تتباعد مراجعته كلما استحضرته جيدًا، وتقترب إذا صعب عليك.",
    "old-cycle": (n) => `دوره في ورد المراجعة الذي يمرّ على محفوظك كل ${count(n ?? 30, "day", "ar")} تقريبًا.`,
    "old-difficult": () => "ذكرتَ أنه يحتاج عناية، فقدّمناه.",
    "old-overdue": () => "مضى وقت على آخر مراجعة له.",
    "old-coverage": () => "التالي في المراجعة الشاملة: تمرّ على محفوظك كله بترتيب المصحف، من حيث توقفت.",
    "old-next-pass": () => "مررتَ على محفوظك السابق كله في هذه الجولة، فبدأت دورته التالية من أول المصحف. أما ما تثبّته حديثًا فيبقى على مواعيده.",
    "weak-status": () => "وصفتَه في «محفوظي» بأنه يحتاج مراجعة، فنخصّ له وقتًا يسيرًا حتى تستحضره مرتين متتاليتين.",
    "weak-results": () => "صعب عليك مرتين في الأيام الأخيرة، فنعود إليه قليلًا حتى تستحضره مرتين متتاليتين.",
    "added-by-user": () => "أضفته إلى يومك؛ يُحسب حين تقيّمه، ولا يتغيّر موعده في الخطة.",
    "near-window": () => "من الصفحات العشرين الملاصقة لحفظك الجديد؛ يجعل المؤلف مراجعتها يومية.",
    "far-weekly": () => "من مراجعة البعيد؛ يجعلها المؤلف مرة كل أسبوع.",
    "far-cycle": (n) => `من مراجعة البعيد؛ وزّعها دِثار على ${count(n ?? 7, "day", "ar")} لتناسب وقتك، والمؤلف يجعلها أسبوعية.`,
    "far-pipe": (n) => `من مراجعة البعيد بطريقة الأنابيب عند المؤلف: هذا أنبوب يوم ${AR_WEEKDAYS[n ?? 0]}، تعود صفحاته إليك مرة كل أسبوع.`,
    "far-even": (n) => `من مراجعة البعيد، موزّعة بالتساوي على أيام الأسبوع، وهذا نصيب يوم ${AR_WEEKDAYS[n ?? 0]} (اختيار من دِثار؛ المؤلف يملأ أنبوب السبت أولًا ثم ما بعده).`,
    "far-long": (n) => `محفوظك البعيد أكثر من سبعة أنابيب، فأبقى دِثار جزأين في اليوم كما عند المؤلف، وتتناوب الأنابيب على ${count(n ?? 8, "day", "ar")} (تكييف من دِثار؛ لم يذكر المؤلف ما بعد أسبوع كامل).`,
    "reading-continuous": () => "قراءة من المصحف تبقي القرآن كله قريبًا من لسانك.",
    "listening-continuous": () => "يجعل المؤلف الاستماع إلى ختمة مرتّلة بواقع حزب يوميًا على الأقل.",
    "prep-weekly": () => "صفحات حفظك القادمة؛ تقرؤها قبل أن يأتي دورها.",
    "prep-nightly": () => "يكرّر المؤلف صفحة الغد قبل النوم ويستمع إليها.",
  },
  notes: {
    "welcome-back": "أهلًا بعودتك. لا شيء متراكم عليك؛ رتّبنا يومك من جديد في حدود وقتك.",
    "long-away": "هل تحب أن تجعل الأيام القادمة للمراجعة وحدها، فيتوقف الحفظ الجديد مؤقتًا؟ تستأنفه متى شئت من «تعديل خطتي».",
    "recent-unstable": "ما حفظته مؤخرًا يحتاج تثبيتًا، فقدّمنا مراجعته اليوم.",
    "new-paused": "الحفظ الجديد متوقف مؤقتًا. تستأنفه متى شئت من «تعديل خطتي».",
    "new-not-today": "لا حفظ جديد اليوم؛ أتممت أيام الحفظ لهذا الأسبوع.",
    "revision-trimmed": "ما لم يتّسع له وقت اليوم يأتي في الأيام القادمة، دون أن يتراكم عليك.",
    "nothing-memorized": "لم تسجّل محفوظًا بعد، فيومك حفظ جديد فقط.",
    "all-memorized": "محفوظك كامل، بارك الله لك فيه؛ يومك مراجعة.",
    "suggest-increase": "سار حفظك الجديد بثبات في الجلسات الأخيرة. هل تحب زيادة المقدار قليلًا؟",
    "ff-far-trimmed": "لم يتّسع وقت اليوم لأنبوب اليوم كله؛ ما بقي منه يأتي أولًا حين يعود هذا الأنبوب، دون أن يتراكم عليك (ترتيب من دِثار).",
    "ff-far-none-today": "لا مراجعة بعيدة اليوم: يملأ المؤلف أنبوب السبت أولًا ثم ما بعده، وأنبوب هذا اليوم لم يمتلئ بعد.",
  },
  adaptiveHeld: "وأرجأنا الحفظ الجديد يومًا ليتّسع وقتك للتثبيت.",
  outcomesReview: { easy: "استحضرته بسهولة", ok: "استحضرته لكن احتجت وقتًا", hesitated: "ترددت أثناء الاستحضار", looked: "احتجت إلى النظر في المصحف", failed: "لم أتمكن من استحضاره" },
  outcomesNew: { easy: "حفظته بسهولة", ok: "حفظته لكن احتجت وقتًا", hesitated: "ترددت أثناء الاستدعاء", looked: "احتجت إلى النظر في المصحف", failed: "لم أتمكن من حفظه بعد" },
  outcomeAsk: "كيف وجدته؟ (بحسب تقديرك)",
  outcomeAskNew: "كيف كان حفظه؟ (بحسب تقديرك)",
  did: "أنجزته",
  postpone: "أجّلها إلى الغد",
  postponed: "أُجّلت إلى الغد",
  doneMark: "تمّ",
  minutes: (n) => `نحو ${n}`,
  pages: (a, b) => (a === b ? `الصفحة ${a}` : `الصفحات ${a}–${b}`),
  morePages: (n) => (n === 1 ? "وموضع آخر" : n === 2 ? "وموضعان آخران" : n <= 10 ? `و${arDigits(n)} مواضع أخرى` : `و${arDigits(n)} موضعًا آخر`),
  daySummary: (p, d) => `يطلب يومك نحو ${p} من ${d}.`,
  noRecent: "لا شيء حديث الحفظ يحتاج تثبيتًا اليوم.",
  undo: "تراجع",
  cancel: "رجوع",
  ditharAmount: "مقدار مكيّف من دِثار",
  beforeMemorizing: "قبل الحفظ: كرّر المقطع قراءةً من المصحف بتركيز (التحضير القَبْلي).",
  listeningTask: (h) => `استماع إلى الحزب ${h} من ختمة مرتّلة`,
  readingTask: (a, b) => `قراءة من المصحف: الصفحات ${a}–${b}`,
  prepWeeklyTask: "تحضير أسبوعي: قراءة صفحات حفظك القادمة",
  prepNightlyTask: "تحضير ليلي: تكرار حفظ الغد والاستماع إليه",
  increaseYes: "نعم، زِده قليلًا",
  increaseNo: "أبقِه كما هو",
  whyMissed: "ماذا لو لم أُكمل اليوم؟",
  whyMissedBody: "لا بأس. ما لم تفعله لا يُحسب مراجعة، ولا يتراكم عليك: يعود في الأيام القادمة بحسب أولويته، ويبقى يومك في حدود الوقت الذي اخترته.",
  whatPostpone: "ما الذي يمكن تأجيله؟",
  whatPostponeBody: "يمكنك تأجيل أي مهمة إلى الغد. وأولى ما يُحافظ عليه تثبيت ما حفظته حديثًا، لأنه أسرع تفلّتًا.",
  selfNote: "«أنجزته» يعني أنك قمت بالمهمة بحسب قولك، والتقييم تقديرك أنت؛ دِثار لا يتحقّق من حفظك.",
  adjust: "تعديل خطتي",
  map: "خريطة محفوظي",
  allDone: "أتممت مهام اليوم. تقبّل الله منك.",
  setupIntro: "بقيت أسئلة قليلة لم تُجب عنها من قبل، ثم نقترح عليك خطة تعدّلها كما تشاء.",
  qMinutes: "كم دقيقة يتّسع لها يومك للحفظ والمراجعة؟",
  qMinutesHint: "يكفي التقريب، ويمكنك تغييره متى شئت.",
  minutesOpt: (n) => n,
  qDays: "كم يومًا في الأسبوع تحب أن تحفظ فيه جديدًا؟",
  daysOpt: (n) => n,
  daysEvery: "كل يوم",
  qTarget: "هل في نفسك مدة تحب أن تُتمّ فيها حفظك؟",
  qTargetHint: "هذه أمنيتك أنت؛ وسنريك تقديرنا بجانبها.",
  targetNone: "بلا موعد محدد",
  targetYears: (n, d) => (n === 1 ? "خلال سنة" : n === 2 ? "خلال سنتين" : `خلال ${d} سنوات`),
  qOrder: "من أين يبدأ حفظك الجديد؟",
  orderBackward: "من آخر المصحف، بدءًا بجزء عمّ",
  orderForward: "من أول المصحف",
  orderSurah: "من سورة أختارها",
  pickSurah: "اختر السورة",
  qAssess: "هل تحب تقديرًا أوليًا لمقدار يناسبك؟",
  qAssessHint: "مقاطع من السور الطوال، من خارج محفوظك، تبدأ قصيرة وتطول ما دام استحضارك مريحًا؛ تحفظ كلًّا منها ثم تقدّر استحضارك له بنفسك. وإن كان لك محفوظ مسجّل، سؤالان عن ثباته. ليس اختبارًا، ولا يُحكم منه على قدرتك؛ هو بداية تتغيّر مع جلساتك.",
  assessYes: "نعم، لنجرّب",
  assessSkip: "تخطَّ، وابدأ بمقدار هادئ",
  assessTitle: (i, step) => `المقطع ${i} · ${step}`,
  assessSteps: ["نحو ربع صفحة", "نحو نصف صفحة", "نحو ثلاثة أرباع صفحة", "نحو صفحة"],
  assessKnown: "أعرف هذا المقطع، أعطني غيره",
  assessKnownHint: "إن كنت تحفظه أو سبق أن حفظته، نعرض عليك مقطعًا آخر بالطول نفسه.",
  assessNoMore: "لم يبقَ مقطع آخر بهذا الطول من خارج محفوظك في هذه السور؛ سنكتفي بما سبق.",
  strengthTitle: "عن محفوظك الحالي",
  strengthIntro: "سؤالان عن مراجعتك لما سجّلته في «محفوظي»، بتقديرك أنت. مقدار المحفوظ شيء، وثباته شيء آخر.",
  qLook: "عند مراجعة محفوظك، كم تحتاج إلى النظر في المصحف؟",
  lookOpt: { rarely: "نادرًا", sometimes: "أحيانًا", often: "كثيرًا" },
  qLastRevision: "متى راجعت أغلب محفوظك آخر مرة؟",
  lastRevisionOpt: { week: "خلال الأسبوع الماضي", month: "خلال الشهر الماضي", longer: "منذ أكثر من شهر" },
  strengthNext: "متابعة",
  resultTitle: "تقديرك الأولي",
  resultCoverage: (pages) => `المسجّل في «محفوظي»: نحو ${pages}.`,
  resultCoverageNone: "لم تسجّل محفوظًا في «محفوظي» بعد.",
  resultStrength: {
    steady: "ثبات محفوظك: ثابت، بحسب تقديرك.",
    "needs-review": "ثبات محفوظك: يحتاج إلى مراجعة منتظمة، بحسب تقديرك.",
    "needs-much-review": "ثبات محفوظك: يحتاج إلى مراجعة مكثّفة، بحسب تقديرك.",
  },
  resultComfortable: (amount) => `الحفظ الجديد: استحضرت بارتياح مقطعًا من ${amount}.`,
  resultComfortableNone: "الحفظ الجديد: ابدأ بمقدار قصير، ويتّضح ما يناسبك مع جلساتك.",
  resultNote: "هذه تقديراتك أنت، لا حكم على حفظك؛ وتتغيّر مع جلساتك.",
  resultContinue: "متابعة إلى الخطة",
  assessRead: "اقرأه وكرّره حتى تحفظه، على مهلك.",
  assessTime: "كم احتجت تقريبًا؟",
  timeOpt: { "2": "دقيقتان أو أقل", "5": "نحو ٥ دقائق", "10": "نحو ١٠ دقائق", "15": "نحو ١٥ دقيقة", "20": "أكثر من ذلك" },
  hide: "أخفِ النص",
  showAgain: "أظهر النص",
  assessRecall: "حاول استحضاره الآن دون النظر. كيف وجدت ذلك؟",
  assessNext: "التالي",
  assessSkipRest: "تخطَّ بقية التقدير",
  assessResult: (m) => `تقدير أولي: نحو ${m} لحفظ صفحة.`,
  assessResultNote: "هذا بداية فحسب؛ ستصير جلساتك الفعلية أهمّ منه شيئًا فشيئًا.",
  sourceNote: "نص المصحف من Tanzil كما هو في دِثار.",
  proposalTitle: "خطة مقترحة لك",
  newLine: (amount, days) => `الحفظ الجديد: ${amount}، ${days} في الأسبوع.`,
  newNone: "لا حفظ جديد في خطتك؛ يومك مراجعة.",
  newPausedLine: "الحفظ الجديد متوقف في البداية لتثبّت ما حفظت كما تمنّيت، وتستأنفه متى شئت.",
  newFirst: (what) => `يبدأ من: ${what}`,
  revisionLine: (m) => `المراجعة: نحو ${m} يوميًا، وهي أساس الخطة.`,
  cycleOk: (d) => `يتّسع وقتك لمراجعة محفوظك المستقر كله كل ${d} تقريبًا.`,
  cycleLong: (d) => `مراجعة محفوظك كله في ٣٠ يومًا تحتاج وقتًا أكثر مما ذكرت. الأنسب أن تكون الدورة نحو ${d}، دون أن تنقص جودة المراجعة.`,
  cycleNoTime: "وقتك اليوم لا يتّسع لمراجعة المحفوظ السابق مع الحفظ الجديد. نقترح تقليل الجديد أو إيقافه مؤقتًا، أو زيادة الوقت.",
  ffFarOk: "يتّسع وقتك لمراجعة البعيد مرة كل أسبوع كما يجعلها المؤلف.",
  ffFarLong: (d) => `يجعل المؤلف مراجعة البعيد أسبوعية، ووقتك الآن لا يتّسع لذلك. يقترح دِثار توزيعها على ${d} (تكييف من دِثار، لا من المؤلف).`,
  cycleAccept: (d) => `أوافق على ${d}`,
  cycleOther: "أو اختر مدة أخرى:",
  cycleDays: (d) => d,
  estimate: (a, b) => `تقدير دِثار: إن سار الحفظ على هذا المقدار فقد يكتمل في نحو ${a} إلى ${b}.`,
  estimateNote: "هذا تقدير يتغيّر مع جلساتك، لا وعد بموعد.",
  targetComfortable: (m) => `أمنيتك (${m}) تبدو في المتناول بهذا المقدار.`,
  targetTight: (m) => `أمنيتك (${m}) ممكنة إن سار الحفظ كما هو مقدّر، لكن بلا هامش للانقطاع.`,
  targetUnrealistic: (m, s) => `أمنيتك (${m}) تحتاج مقدارًا يوميًا أكبر مما يتّسع له وقتك مع المراجعة. الأقرب للواقع نحو ${s}.`,
  targetKeep: "أبقِ أمنيتي",
  targetUse: (s) => `اجعلها ${s}`,
  begin: "ابدأ خطتي",
  less: "أقل",
  more: "أكثر",
  amount: { "0.125": "نحو ثُمن صفحة", "0.25": "نحو ربع صفحة", "0.333": "نحو ثلث صفحة", "0.5": "نحو نصف صفحة", "0.75": "نحو ثلاثة أرباع صفحة", "1": "صفحة", "1.5": "صفحة ونصف", "2": "صفحتان" },
  adjustTitle: "تعديل خطتي",
  amountLabel: "مقدار الحفظ الجديد",
  pause: "أوقف الحفظ الجديد مؤقتًا",
  resume: "استأنف الحفظ الجديد",
  pausedNow: "متوقف الآن؛ تبقى المراجعة كما هي.",
  minutesLabel: "وقتك اليومي",
  daysLabel: "أيام الحفظ الجديد في الأسبوع",
  targetLabel: "المدة التي تتمنّاها",
  cycleLabel: "دورة مراجعة المحفوظ السابق",
  reassess: "أعد التقدير الأولي",
  saved: "حُفظ، ورُتّب يومك من جديد.",
  done: "تمّ",
  skip: "ليس اليوم",
  skipped: "تُرك لهذا اليوم؛ لا يُحسب ولا يتراكم.",
  weakTitle: "مواضع تحتاج عناية",
  weakSub: "من إضافة دِثار",
  weakFfSub: "من إضافة دِثار، وليست من طريقة الحصون الخمسة",
  addedTitle: "أضفته اليوم",
  addOpen: "أضف موضعًا إلى يومك",
  addTitle: "أضف إلى يومك",
  addHint: "اختر صفحة من محفوظك. تُحسب حين تقيّمها، ولا يتغيّر موعدها في الخطة.",
  addEmpty: "كل ما سجّلته في محفوظك موجود في خطة اليوم.",
  addRow: (page, passage) => `الصفحة ${page} · ${passage}`,
  returnYes: "نعم، للمراجعة وحدها",
  returnNo: "أكمل كما هي",
  coverageTitle: "المراجعة الشاملة",
  coverageRound: (n) => `الجولة ${n}`,
  coverageBookmark: (page, juz) => `العلامة عند الصفحة ${page} (الجزء ${juz})`,
  coverageCatchUp: "بقيت صفحات فاتتها هذه الجولة، تأتي قبل ختامها.",
  coveragePages: (d, t) => `الصفحات المكتملة في هذه الجولة: ${d} من ${t}`,
  coverageFinished: (n) => `جولات مكتملة قبلها: ${n}`,
  coverageBalanced: "منها يأتي ورد مراجعة المحفوظ السابق كل يوم.",
  coverageAdaptive: "تُسجَّل هنا مراجعاتك، وتبقى لكل صفحة فترتها.",
  coverageFf: "للعرض فقط: تُسجَّل هنا مراجعة القريب والبعيد، ولا تضيف إلى يومك شيئًا.",
  revisionTitle: "المراجعة اليومية",
  revisionNote: "هذه إعدادات من دِثار لتنظيم وقتك، وليست أحكامًا شرعية.",
  targetJuzLabel: "غاية المراجعة في اليوم",
  targetJuzOpt: (n) => (n === 2 ? "جزآن" : "ثلاثة أجزاء"),
  targetJuzHint: (m) => (m === "balanced-review" ? "تُطلب في حدود وقتك، ولا يُكرَّر شيء لبلوغها." : "حدّ أعلى فقط؛ لا تُراجَع صفحة قبل موعدها لبلوغه."),
  minRoundLabel: "أقصر مدة للجولة الشاملة",
  minRoundHint: "حتى لا تُطوى مراجعة المحفوظ كله في أيام قليلة.",
  weakShareLabel: "نصيب المواضع التي تحتاج عناية من يومك",
  weakShareOpt: (p) => `${p}٪`,
  weakShareOff: "لا شيء",
  weakShareHint: (ff) => (ff ? "من إضافة دِثار، وليس من طريقة الحصون الخمسة؛ يأتي بعد مراجعة القريب والبعيد والتحضير." : "يدخل الموضع إذا صعب عليك مرتين في أسبوعين أو وصفتَه بأنه يحتاج مراجعة، ويخرج بعد استحضاره مرتين متتاليتين."),
  ffPipesLabel: "توزيع مراجعة البعيد على الأسبوع",
  ffPipesAuthor: "أنابيب المؤلف: السبت أولًا",
  ffPipesEven: "بالتساوي على الأيام (من دِثار)",
  ffPipesHint: "يملأ المؤلف أنبوب السبت حتى جزأين، ثم الأحد، وهكذا، فتعود كل صفحة مرة في الأسبوع. التوزيع المتساوي اختيار من دِثار، وليس من طريقة الحصون الخمسة.",
  checksTitle: "استحضار قصير",
  checksSub: "اختياري متى شئت، من إضافة دِثار",
  checkRow: (surah, from, to) => (from === to ? `${surah}، الآية ${from}` : `${surah}، الآيات ${from}–${to}`),
  checksLabel: "الاستحضار القصير في اليوم",
  checksOff: "لا أريده",
  checksHint: "مقطع قصير تستدعيه من حفظك ثم تقارنه بالمصحف. اختياري، ولا يُحسب عليك ما لم تفعله، ولا يحلّ محلّ المراجعة.",
};

const en: L = {
  title: "My plan",
  back: "Back",
  entryTitle: "My plan for today",
  entrySub: "Memorizing and review, fitted to your time",
  noMethod: "Your plan is built on the method you choose. Choose a method first, then come back here.",
  chooseMethod: "Choose a method",
  today: "Your day",
  methodLine: (name) => `Following ${name}`,
  sections: {
    new: { title: "New memorization", sub: (m) => (m === "balanced-review" ? "Optional in this method" : "Paced to how firm it is") },
    recent: { title: "Consolidating what's new", sub: (m) => (m === "balanced-review" ? "Recent review" : "Fitted to you") },
    old: { title: "Reviewing earlier memorization", sub: (m) => (m === "balanced-review" ? "Review portion" : "Grows and lightens with you") },
  },
  ffSections: { reading: "Continuous reading and methodical listening", prep: "Preparation", far: "Distant review", near: "Recent review", new: "New memorization" },
  reasons: {
    "new-next": () => "Next in your memorization order.",
    "new-gentle-return": () => "Welcome back — a lighter amount today, to ease back in.",
    "new-retry": () => "It didn't settle last time, so we return to it calmly.",
    "recent-ladder": () => "Memorized recently; it's reviewed at gradually widening intervals until it's firm.",
    "recent-difficult": () => "You found it difficult, so its review was brought closer.",
    "old-interval": () => "Its time has come; the gap widens each time you recall it well, and narrows when it's hard.",
    "old-cycle": (n) => `Its turn in your review cycle, which goes over everything about every ${count(n ?? 30, "day", "en")}.`,
    "old-difficult": () => "You said it needs care, so it comes first.",
    "old-overdue": () => "It's been a while since its last review.",
    "old-coverage": () => "Next in your full review round: through everything you've memorized, in Mushaf order, from where you left off.",
    "old-next-pass": () => "You've been through all your earlier memorization this round, so its next cycle has begun from the start of the Mushaf. What you're still consolidating keeps its own schedule.",
    "weak-status": () => "You marked it «needs review» in My memorization, so it gets a little time until you recall it well twice in a row.",
    "weak-results": () => "It was hard twice recently, so we return to it a little until you recall it well twice in a row.",
    "added-by-user": () => "You added it to today; it counts when you rate it, and its place in the plan doesn't change.",
    "near-window": () => "One of the twenty pages next to your new memorization; the author reviews these daily.",
    "far-weekly": () => "Distant review; the author does it once a week.",
    "far-cycle": (n) => `Distant review, spread by DITHAR over ${count(n ?? 7, "day", "en")} to fit your time (the author makes it weekly).`,
    "far-pipe": (n) => `Distant review in the author's "pipes": this is ${EN_WEEKDAYS[n ?? 0]}'s pipe, and its pages come back to you once a week.`,
    "far-even": (n) => `Distant review spread evenly over the week; this is ${EN_WEEKDAYS[n ?? 0]}'s share (DITHAR's option; the author fills Saturday's pipe first, then the next).`,
    "far-long": (n) => `Your distant review is more than seven pipes, so DITHAR keeps the author's 2 juz' a day and the pipes take turns over ${count(n ?? 8, "day", "en")} (DITHAR's adaptation; the author doesn't address more than a full week).`,
    "reading-continuous": () => "Reading from the Mushaf keeps the whole Qur'an close.",
    "listening-continuous": () => "The author has you listen to a recited khatma, at least a hizb a day.",
    "prep-weekly": () => "Your upcoming pages — read before their turn comes.",
    "prep-nightly": () => "The author repeats tomorrow's page before sleep and listens to it.",
  },
  notes: {
    "welcome-back": "Welcome back. Nothing has piled up — your day is rearranged within your time.",
    "long-away": "Would you like the coming days to be review only, with new memorization paused? Resume it whenever you like from «Adjust my plan».",
    "recent-unstable": "What you memorized recently needs consolidating, so its review comes first today.",
    "new-paused": "New memorization is paused. Resume it whenever you like from «Adjust my plan».",
    "new-not-today": "No new memorization today — this week's new days are done.",
    "revision-trimmed": "Whatever didn't fit today comes in the following days, without piling up.",
    "nothing-memorized": "Nothing registered yet, so your day is new memorization only.",
    "all-memorized": "Your memorization is complete — may Allah bless it. Your day is review.",
    "suggest-increase": "Your new memorization has gone steadily in recent sessions. Would you like to increase it a little?",
    "ff-far-trimmed": "Today's time didn't fit all of today's pipe; what's left comes first when this pipe returns, without piling up (DITHAR's ordering).",
    "ff-far-none-today": "No distant review today: the author fills Saturday's pipe first, then the next, and today's pipe isn't filled yet.",
  },
  adaptiveHeld: "New memorization waits a day, to leave room for consolidating.",
  outcomesReview: { easy: "Recalled it easily", ok: "Recalled it, but needed time", hesitated: "Hesitated while recalling", looked: "Needed to look at the Mushaf", failed: "Couldn't recall it" },
  outcomesNew: { easy: "Memorized it easily", ok: "Memorized it, but needed time", hesitated: "Hesitated while recalling", looked: "Needed to look at the Mushaf", failed: "Couldn't memorize it yet" },
  outcomeAsk: "How did it go? (your own assessment)",
  outcomeAskNew: "How did memorizing it go? (your own assessment)",
  did: "I did it",
  postpone: "Move to tomorrow",
  postponed: "Moved to tomorrow",
  doneMark: "Done",
  minutes: (n) => `about ${n}`,
  pages: (a, b) => (a === b ? `Page ${a}` : `Pages ${a}–${b}`),
  morePages: (n) => `and ${n} more`,
  daySummary: (p, d) => `Today asks about ${p} of your ${d}.`,
  noRecent: "Nothing recently memorized needs consolidating today.",
  undo: "Undo",
  cancel: "Back",
  ditharAmount: "Amount adjusted by DITHAR",
  beforeMemorizing: "Before memorizing: repeat the passage, reading from the Mushaf with focus (preparation just before).",
  listeningTask: (h) => `Listen to hizb ${h} of a recited khatma`,
  readingTask: (a, b) => `Read from the Mushaf: pages ${a}–${b}`,
  prepWeeklyTask: "Weekly preparation: read your upcoming pages",
  prepNightlyTask: "Nightly preparation: repeat tomorrow's portion and listen to it",
  increaseYes: "Yes, a little more",
  increaseNo: "Keep it as it is",
  whyMissed: "What if I can't finish today?",
  whyMissedBody: "That's fine. What you didn't do isn't counted as reviewed, and it doesn't pile up: it returns in the coming days by priority, and your day stays within the time you chose.",
  whatPostpone: "What can I postpone?",
  whatPostponeBody: "Any task can move to tomorrow. Consolidating what you memorized recently is the most worth keeping, as it slips fastest.",
  selfNote: "«I did it» means you report having done the task, and the rating is your own; DITHAR doesn't check your memorization.",
  adjust: "Adjust my plan",
  map: "My memorization map",
  allDone: "Today's tasks are done. May Allah accept from you.",
  setupIntro: "A few questions you haven't answered yet, then a suggested plan you can change as you like.",
  qMinutes: "How many minutes does your day have for memorizing and review?",
  qMinutesHint: "Roughly is enough; you can change it any time.",
  minutesOpt: (n) => n,
  qDays: "How many days a week would you like to memorize something new?",
  daysOpt: (n) => n,
  daysEvery: "Every day",
  qTarget: "Is there a timeframe you'd like to complete your memorization in?",
  qTargetHint: "This is your own wish; we'll show our estimate beside it.",
  targetNone: "No set date",
  targetYears: (n, d) => (n === 1 ? "Within a year" : `Within ${d} years`),
  qOrder: "Where should your new memorization start?",
  orderBackward: "From the end, starting with Juz' 'Amma",
  orderForward: "From the beginning of the Mushaf",
  orderSurah: "From a surah I choose",
  pickSurah: "Choose the surah",
  qAssess: "Would you like a first estimate of an amount that suits you?",
  qAssessHint: "Passages from the long surahs, outside what you've memorized, starting short and growing while your recall stays comfortable; you memorize each one, then rate your own recall. If you've registered memorization, two questions about how solid it is. It isn't a test and doesn't judge your ability — it's a start that changes with your sessions.",
  assessYes: "Yes, let's try",
  assessSkip: "Skip — start with a gentle amount",
  assessTitle: (i, step) => `Passage ${i} · ${step}`,
  assessSteps: ["About a quarter page", "About half a page", "About three quarters of a page", "About a page"],
  assessKnown: "I know this passage — show another",
  assessKnownHint: "If you know it or memorized it before, you'll get another passage of the same length.",
  assessNoMore: "No other passage of this length is left outside your memorization in these surahs; we'll go with what you've done.",
  strengthTitle: "About what you've memorized",
  strengthIntro: "Two questions about revising what you registered in «My memorization», in your own estimate. How much you've memorized is one thing; how solid it is is another.",
  qLook: "When you revise your memorization, how often do you need to look at the Mushaf?",
  lookOpt: { rarely: "Rarely", sometimes: "Sometimes", often: "Often" },
  qLastRevision: "When did you last revise most of your memorization?",
  lastRevisionOpt: { week: "Within the past week", month: "Within the past month", longer: "More than a month ago" },
  strengthNext: "Continue",
  resultTitle: "Your first estimate",
  resultCoverage: (pages) => `Registered in «My memorization»: about ${pages}.`,
  resultCoverageNone: "Nothing registered in «My memorization» yet.",
  resultStrength: {
    steady: "How solid it is: steady, in your own estimate.",
    "needs-review": "How solid it is: needs regular revision, in your own estimate.",
    "needs-much-review": "How solid it is: needs intensive revision, in your own estimate.",
  },
  resultComfortable: (amount) => `New memorization: you recalled a passage of ${amount.toLowerCase()} comfortably.`,
  resultComfortableNone: "New memorization: start with a short amount; what suits you will become clear with your sessions.",
  resultNote: "These are your own estimates, not a judgement of your memorization, and they change with your sessions.",
  resultContinue: "Continue to the plan",
  assessRead: "Read it and repeat it until you've memorized it, at your own pace.",
  assessTime: "About how long did you need?",
  timeOpt: { "2": "2 minutes or less", "5": "About 5 minutes", "10": "About 10 minutes", "15": "About 15 minutes", "20": "Longer than that" },
  hide: "Hide the text",
  showAgain: "Show the text",
  assessRecall: "Try to recall it now without looking. How did that go?",
  assessNext: "Next",
  assessSkipRest: "Skip the rest",
  assessResult: (m) => `A first estimate: about ${m} to memorize a page.`,
  assessResultNote: "Only a start — your actual sessions will gradually count for more.",
  sourceNote: "Mushaf text from Tanzil, as used throughout DITHAR.",
  proposalTitle: "A suggested plan",
  newLine: (amount, days) => `New memorization: ${amount}, ${days} a week.`,
  newNone: "No new memorization in your plan — your day is review.",
  newPausedLine: "New memorization starts paused so you can consolidate first, as you wished; resume it whenever you like.",
  newFirst: (what) => `Starting from: ${what}`,
  revisionLine: (m) => `Review: about ${m} a day — the plan's foundation.`,
  cycleOk: (d) => `Your time allows reviewing all your stable memorization about every ${d}.`,
  cycleLong: (d) => `Reviewing everything in 30 days needs more time than you have. A cycle of about ${d} is more realistic, without lowering the quality of review.`,
  cycleNoTime: "Your time doesn't yet allow reviewing earlier memorization alongside new memorization. Consider less new memorization, a pause, or more time.",
  ffFarOk: "Your time allows the distant review once a week, as the author does it.",
  ffFarLong: (d) => `The author makes the distant review weekly; your time doesn't allow that now. DITHAR suggests spreading it over ${d} (DITHAR's adjustment, not the author's).`,
  cycleAccept: (d) => `Accept ${d}`,
  cycleOther: "Or choose another length:",
  cycleDays: (d) => d,
  estimate: (a, b) => `DITHAR's estimate: at this amount, completion might take about ${a} to ${b}.`,
  estimateNote: "An estimate that changes with your sessions — not a promised date.",
  targetComfortable: (m) => `Your wish (${m}) looks within reach at this amount.`,
  targetTight: (m) => `Your wish (${m}) is possible if things go as estimated, but with no margin for breaks.`,
  targetUnrealistic: (m, s) => `Your wish (${m}) needs a larger daily amount than your time allows alongside review. Closer to reality: about ${s}.`,
  targetKeep: "Keep my wish",
  targetUse: (s) => `Make it ${s}`,
  begin: "Start my plan",
  less: "Less",
  more: "More",
  amount: { "0.125": "about an eighth of a page", "0.25": "about a quarter page", "0.333": "about a third of a page", "0.5": "about half a page", "0.75": "about three quarters of a page", "1": "a page", "1.5": "a page and a half", "2": "two pages" },
  adjustTitle: "Adjust my plan",
  amountLabel: "New memorization amount",
  pause: "Pause new memorization",
  resume: "Resume new memorization",
  pausedNow: "Paused now; review continues as usual.",
  minutesLabel: "Your daily time",
  daysLabel: "New memorization days a week",
  targetLabel: "Your wished timeframe",
  cycleLabel: "Review cycle for earlier memorization",
  reassess: "Redo the first estimate",
  saved: "Saved — your day has been rearranged.",
  done: "Done",
  skip: "Not today",
  skipped: "Left for today; it doesn't count and doesn't pile up.",
  weakTitle: "Passages needing care",
  weakSub: "A DITHAR addition",
  weakFfSub: "A DITHAR addition, not part of the Five Fortresses method",
  addedTitle: "Added today",
  addOpen: "Add a passage to today",
  addTitle: "Add to today",
  addHint: "Choose a page you've memorized. It counts when you rate it, and its place in the plan doesn't change.",
  addEmpty: "Everything you've registered is already in today's plan.",
  addRow: (page, passage) => `Page ${page} · ${passage}`,
  returnYes: "Yes, review only",
  returnNo: "Keep it as it is",
  coverageTitle: "Full review round",
  coverageRound: (n) => `Round ${n}`,
  coverageBookmark: (page, juz) => `Bookmark at page ${page} (Juz' ${juz})`,
  coverageCatchUp: "Some pages were missed this round; they come before it closes.",
  coveragePages: (d, t) => `${d} of ${t} pages fully reviewed this round`,
  coverageFinished: (n) => `Rounds completed before: ${n}`,
  coverageBalanced: "Your daily review of earlier memorization comes from here.",
  coverageAdaptive: "Your reviews are recorded here; each page keeps its own interval.",
  coverageFf: "For display only: near and distant review are recorded here, and nothing is added to your day.",
  revisionTitle: "Daily review",
  revisionNote: "These are DITHAR settings to organise your time, not religious rulings.",
  targetJuzLabel: "Daily review aim",
  targetJuzOpt: (n) => (n === 2 ? "2 juz'" : "3 juz'"),
  targetJuzHint: (m) => (m === "balanced-review" ? "Aimed for within your time; nothing is repeated to reach it." : "An upper limit only; no page is reviewed before its time to reach it."),
  minRoundLabel: "Shortest full review round",
  minRoundHint: "So reviewing everything isn't squeezed into a few days.",
  weakShareLabel: "Share of your day for passages needing care",
  weakShareOpt: (p) => `${p}%`,
  weakShareOff: "None",
  weakShareHint: (ff) => (ff ? "A DITHAR addition, not part of the Five Fortresses method; it comes after near and distant review and preparation." : "A passage enters when it was hard twice in two weeks or you marked it «needs review», and leaves after you recall it well twice in a row."),
  ffPipesLabel: "Spreading the distant review over the week",
  ffPipesAuthor: "The author's pipes: Saturday first",
  ffPipesEven: "Evenly over the days (DITHAR)",
  ffPipesHint: "The author fills Saturday's pipe up to 2 juz', then Sunday's, and so on, so each page comes back once a week. The even spread is DITHAR's option, not part of the Five Fortresses method.",
  checksTitle: "Short recall",
  checksSub: "Optional, whenever you like · a DITHAR addition",
  checkRow: (surah, from, to) => (from === to ? `${surah}, verse ${from}` : `${surah}, verses ${from}–${to}`),
  checksLabel: "Short recalls a day",
  checksOff: "None",
  checksHint: "A short passage you recall from memory, then compare with the Mushaf. Optional: nothing counts against you if you skip it, and it does not replace revision.",
};

export const hifzPlanLabels = { ar, en };
export const amountKey = (a: number) => (Math.abs(a - 1 / 3) < 1e-6 ? "0.333" : String(a));
export type PlanLabels = L;
