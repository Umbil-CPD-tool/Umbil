export const PENDING_QUESTION_KEY = "umbil_pending_question";

const MAX_LENGTH = 4000;
const TTL_MS = 24 * 60 * 60 * 1000;

type QuestionStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const browserStore = (): QuestionStore | null => {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const readStored = (raw: string | null, now: number): string | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { text?: unknown; savedAt?: unknown };
    if (typeof parsed.text !== "string" || typeof parsed.savedAt !== "number") return null;
    if (now - parsed.savedAt > TTL_MS) return null;
    const text = parsed.text.trim();
    return text || null;
  } catch {
    return null;
  }
};

/** Keeps a guest's unsent question across the signup page and the email code. */
export const savePendingQuestion = (
  text: string,
  storage: QuestionStore | null = browserStore(),
  now = Date.now()
): void => {
  if (!storage) return;
  const trimmed = text.trim().slice(0, MAX_LENGTH);
  try {
    if (!trimmed) {
      storage.removeItem(PENDING_QUESTION_KEY);
      return;
    }
    storage.setItem(PENDING_QUESTION_KEY, JSON.stringify({ text: trimmed, savedAt: now }));
  } catch {
    /* private mode */
  }
};

export const peekPendingQuestion = (
  storage: QuestionStore | null = browserStore(),
  now = Date.now()
): string | null => {
  if (!storage) return null;
  try {
    const text = readStored(storage.getItem(PENDING_QUESTION_KEY), now);
    if (!text) storage.removeItem(PENDING_QUESTION_KEY);
    return text;
  } catch {
    return null;
  }
};

export const takePendingQuestion = (
  storage: QuestionStore | null = browserStore(),
  now = Date.now()
): string | null => {
  const text = peekPendingQuestion(storage, now);
  if (text && storage) {
    try {
      storage.removeItem(PENDING_QUESTION_KEY);
    } catch {
      /* ignore */
    }
  }
  return text;
};
