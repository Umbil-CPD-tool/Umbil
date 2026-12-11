export type StarterPrompt = {
  label: string;
  question: string;
};

const IDENTIFIER = /\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b|@|\b(nhs\s*number|patient name)\b/i;

/** Blank-chat suggestions appear once every this many asked questions. */
export const STARTER_EVERY = 5;

export const shouldShowDailyStarters = (questionCount: number): boolean =>
  questionCount >= STARTER_EVERY && questionCount % STARTER_EVERY === 0;

/** London calendar day, YYYY-MM-DD. The starter set is fixed for this day. */
export const londonDateKey = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

export const previousLondonDate = (today: string): string => {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const clip = (value: string, max: number): string => {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
};

/** Redacts identifiers and keeps a short unique list of what they actually asked. */
export const prepareAskedQuestions = (questions: string[]): string[] => {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of questions) {
    const text = clip(
      raw
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
        .replace(/\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b/g, "")
        .replace(/\b\d{10}\b/g, ""),
      180
    );
    if (text.length < 12) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(text);
    if (kept.length === 40) break;
  }
  return kept;
};

export const starterKey = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const wordSet = (value: string): Set<string> =>
  new Set(starterKey(value).split(" ").filter((word) => word.length > 3));

/** High overlap means it is the same question again, not a fresh wording. */
export const sameStarter = (left: string, right: string): boolean => {
  const a = wordSet(left);
  const b = wordSet(right);
  if (a.size === 0 || b.size === 0) return starterKey(left) === starterKey(right);
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  const smaller = Math.min(a.size, b.size);
  return shared / smaller >= 0.72;
};

export const parseStarterJson = (raw: string): StarterPrompt[] => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as { prompts?: unknown };
    if (!Array.isArray(parsed.prompts)) return [];
    return parsed.prompts.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { label?: unknown; question?: unknown };
      const question = typeof row.question === "string" ? row.question.replace(/\s+/g, " ").trim() : "";
      const label = typeof row.label === "string" ? row.label.replace(/\s+/g, " ").trim() : "";
      if (!question) return [];
      return [{ label: clip(label || question, 42), question }];
    });
  } catch {
    return [];
  }
};

/** Drops repeats of yesterday, identifiers, and broken lines. Keeps at most four. */
export const acceptDailyStarters = (candidates: StarterPrompt[], avoid: string[]): StarterPrompt[] => {
  const kept: StarterPrompt[] = [];
  for (const candidate of candidates) {
    const question = candidate.question.replace(/\s+/g, " ").trim();
    if (question.length < 20 || question.length > 220) continue;
    if (IDENTIFIER.test(question)) continue;
    if (avoid.some((previous) => sameStarter(previous, question))) continue;
    if (kept.some((item) => sameStarter(item.question, question))) continue;
    kept.push({ label: clip(candidate.label || question, 42), question });
    if (kept.length === 4) break;
  }
  return kept;
};
