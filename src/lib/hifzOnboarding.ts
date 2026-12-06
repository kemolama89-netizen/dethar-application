// «الحفظ والمراجعة», Phase 1 (2026-12-04): the first-time conversation that learns
// where someone is in memorizing the Qur'an — nothing more. No methodology,
// schedule, review engine or tests here.
//
// One opening question; each answer opens its own short branch, and a branch
// question can depend on an earlier answer. Questions are asked one at a time,
// every answer is saved at once (localStorage, like the rest of DITHAR's
// preferences), and a changed answer keeps every later answer that still
// applies — only what depended on it is asked again.
//
// Nobody is asked to name their last ayah: what someone holds is said in whole
// juz' or surahs, «لا أذكر بدقة» and «لاحقًا» are always answers, and both
// continuous (from the start or from Juz' 'Amma) and scattered memorization are
// recorded as such for the later phases. No Qur'an text is stored: juz' and
// surahs are numbers (names come from lib/quranMeta.ts).

export type Situation = "new" | "scattered" | "several" | "whole" | "returning";

export type QuestionId =
  | "situation"
  | "reading"
  | "startFrom"
  | "listener"
  | "holdings"
  | "connected"
  | "reach"
  | "strength"
  | "wish"
  | "wholeState"
  | "reviewNow"
  | "weakParts"
  | "before"
  | "lastReview"
  | "returnWish";

/** What someone holds: whole juz' and/or surahs (numbers), or «لاحقًا». */
export type Holdings = { juz: number[]; surahs: number[] } | "later";
/** How far a continuous memorization reaches, as a juz' — or «لا أذكر بدقة». */
export type Reach = number | "unsure";
export type Answer = string | Holdings | Reach;

export type QuestionKind = "choice" | "holdings" | "reach";

export interface Question {
  id: QuestionId;
  kind: QuestionKind;
  /** Option ids, in order (choice questions). */
  options?: readonly string[];
}

export const QUESTIONS: Readonly<Record<QuestionId, Question>> = {
  situation: { id: "situation", kind: "choice", options: ["new", "scattered", "several", "whole", "returning"] },
  // أبدأ من الصفر
  reading: { id: "reading", kind: "choice", options: ["fluent", "some-stumbles", "needs-help"] },
  startFrom: { id: "startFrom", kind: "choice", options: ["amma", "beginning", "chosen", "undecided"] },
  listener: { id: "listener", kind: "choice", options: ["teacher", "family", "alone"] },
  // حفظت سورًا أو أجزاء متفرقة / أحفظ عدة أجزاء / كنت أحفظ…
  holdings: { id: "holdings", kind: "holdings" },
  connected: { id: "connected", kind: "choice", options: ["from-start", "from-end", "scattered"] },
  reach: { id: "reach", kind: "reach" },
  strength: { id: "strength", kind: "choice", options: ["firm", "needs-review", "mixed"] },
  wish: { id: "wish", kind: "choice", options: ["consolidate", "new", "both"] },
  // أحفظ القرآن كاملًا
  wholeState: { id: "wholeState", kind: "choice", options: ["solid", "needs-regular", "some-slipped"] },
  reviewNow: { id: "reviewNow", kind: "choice", options: ["regular", "sometimes", "not-now"] },
  weakParts: { id: "weakParts", kind: "holdings" },
  // كنت أحفظ وتوقفت عن المراجعة
  before: { id: "before", kind: "choice", options: ["surahs", "some-juz", "most", "all"] },
  lastReview: { id: "lastReview", kind: "choice", options: ["weeks", "months", "year-plus", "unsure"] },
  returnWish: { id: "returnWish", kind: "choice", options: ["restore", "start-small", "undecided"] },
};

export type Answers = Partial<Record<QuestionId, Answer>>;

/**
 * The questions asked for these answers, in order: each one only once every
 * answer it depends on is given. The first unanswered one is the current
 * question; when all are answered the conversation is complete.
 */
export function questionPath(answers: Answers): QuestionId[] {
  const path: QuestionId[] = ["situation"];
  const situation = answers.situation as Situation | undefined;
  switch (situation) {
    case "new":
      path.push("reading", "startFrom", "listener");
      break;
    case "scattered":
      path.push("holdings", "strength", "wish");
      break;
    case "several": {
      path.push("connected");
      const connected = answers.connected;
      if (connected === "from-start" || connected === "from-end") path.push("reach");
      else if (connected === "scattered") path.push("holdings");
      if (connected !== undefined) path.push("strength", "wish");
      break;
    }
    case "whole":
      path.push("wholeState", "reviewNow");
      if (answers.wholeState === "some-slipped") path.push("weakParts");
      break;
    case "returning": {
      path.push("before", "lastReview");
      const before = answers.before;
      if (before === "some-juz" || before === "most") path.push("holdings");
      if (before !== undefined) path.push("returnWish");
      break;
    }
  }
  return path;
}

/** The question to ask now, or null when the conversation is complete. */
export function currentQuestion(answers: Answers): QuestionId | null {
  return questionPath(answers).find((id) => answers[id] === undefined) ?? null;
}

/** Only the answers on the path these answers lead to: a changed answer drops what no longer applies. */
export function pruneToPath(answers: Answers): Answers {
  // The path depends only on earlier answers, so prune until it settles.
  let current = answers;
  for (;;) {
    const keep = new Set(questionPath(current));
    const next: Answers = {};
    for (const [id, value] of Object.entries(current) as [QuestionId, Answer][]) if (keep.has(id)) next[id] = value;
    if (Object.keys(next).length === Object.keys(current).length) return next;
    current = next;
  }
}

export function isValidAnswer(id: QuestionId, value: unknown): value is Answer {
  const q = QUESTIONS[id];
  if (!q) return false;
  if (q.kind === "choice") return typeof value === "string" && (q.options ?? []).includes(value);
  if (q.kind === "reach") return value === "unsure" || (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 30);
  if (value === "later") return true;
  if (!value || typeof value !== "object") return false;
  const h = value as { juz?: unknown; surahs?: unknown };
  const ints = (xs: unknown, max: number) => Array.isArray(xs) && xs.every((x) => Number.isInteger(x) && x >= 1 && x <= max);
  return ints(h.juz, 30) && ints(h.surahs, 114) && ((h.juz as number[]).length > 0 || (h.surahs as number[]).length > 0);
}

// ---- Storage ----

export const HIFZ_ONBOARDING_KEY = "dithar:hifz:onboarding:v1";

export interface HifzOnboardingState {
  answers: Answers;
  /** Set when the last question is answered; cleared if an edit opens a new question. */
  completedAt: number | null;
  updatedAt: number;
}

const EMPTY: HifzOnboardingState = { answers: {}, completedAt: null, updatedAt: 0 };

export function loadHifzOnboarding(): HifzOnboardingState {
  try {
    const raw = localStorage.getItem(HIFZ_ONBOARDING_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<HifzOnboardingState>;
    const answers: Answers = {};
    for (const [id, value] of Object.entries(parsed.answers ?? {})) if (isValidAnswer(id as QuestionId, value)) answers[id as QuestionId] = value;
    const kept = pruneToPath(answers);
    const complete = currentQuestion(kept) === null;
    return {
      answers: kept,
      completedAt: complete && typeof parsed.completedAt === "number" ? parsed.completedAt : complete ? (parsed.updatedAt ?? 0) : null,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return EMPTY;
  }
}

function save(state: HifzOnboardingState): HifzOnboardingState {
  try {
    localStorage.setItem(HIFZ_ONBOARDING_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the conversation still works for this visit.
  }
  return state;
}

/** Records one answer (a new one, or a change) and saves at once. */
export function answerHifzQuestion(state: HifzOnboardingState, id: QuestionId, value: Answer, now: number = Date.now()): HifzOnboardingState {
  if (!isValidAnswer(id, value)) return state;
  const answers = pruneToPath({ ...state.answers, [id]: value });
  const complete = currentQuestion(answers) === null;
  return save({ answers, completedAt: complete ? (state.completedAt ?? now) : null, updatedAt: now });
}

/** Where the conversation stands, for the gateway's line under «الحفظ والمراجعة». */
export function hifzOnboardingStage(state: HifzOnboardingState): "not-started" | "in-progress" | "complete" {
  if (state.completedAt !== null) return "complete";
  return Object.keys(state.answers).length > 0 ? "in-progress" : "not-started";
}
