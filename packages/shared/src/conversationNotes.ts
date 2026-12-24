const STOPWORDS = new Set([
  "that",
  "this",
  "with",
  "from",
  "what",
  "when",
  "where",
  "were",
  "have",
  "about",
  "last",
  "week",
  "month",
  "yesterday",
  "earlier",
  "pick",
  "decide",
  "decided",
  "discussed",
  "conversation",
  "remember",
  "please",
  "could",
  "would",
  "there",
  "their",
  "them",
  "they",
  "your",
  "into",
  "just",
  "some",
  "than",
  "then",
  "also",
  "been",
  "being",
  "does",
  "did",
  "doing",
]);

export type ConversationNote = {
  conversationId: string;
  title: string;
  summary: string;
  updatedAt: string;
  topics?: string;
};

const PRIOR_PATTERNS: RegExp[] = [
  /\blast (?:week|month|time)\b/i,
  /\byesterday\b/i,
  /\bthe other day\b/i,
  /\bwhere (?:did|were) we\b/i,
  /\bpick(?:\s+this)? up\b/i,
  /\bwhat did we (?:decide|say|agree)\b/i,
  /\bwe (?:discussed|talked about|decided)\b/i,
  /\bthat (?:project|article|piece|referral|case) we\b/i,
  /\b(?:the|that|my|our) (?:editorial|article|project|piece|referral|letter)\b/i,
  /\bwhere we left\b/i,
  /\bleft off\b/i,
  /\bback to (?:the|that|my)\b/i,
  /\bcontinue (?:from|where|the)\b/i,
  /\bearlier conversation\b/i,
];

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/** Fast pattern strip. Keeps doses, ages, and lab values. Does not catch every name. */
export const redactClinicalIdentifiers = (value: string): string =>
  value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b(?:\+44\s?|0)\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, "[phone]")
    .replace(/\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b/g, "[number]")
    .replace(/\b\d{10}\b/g, "[number]")
    .replace(/\b(?:nhs|hospital|chi)\s*(?:no|number|#)?\s*[:#]?\s*\d[\d\s-]{5,}\d\b/gi, "[identifier]")
    .replace(/\b(?:dob|d\.o\.b\.|date of birth|born(?:\s+on)?)\s*[:\-]?\s*\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/gi, "[date of birth]")
    .replace(new RegExp(`\\b(?:dob|d\\.o\\.b\\.|date of birth|born(?:\\s+on)?)\\s*[:\\-]?\\s*\\d{1,2}\\s+${MONTH}\\s+\\d{2,4}\\b`, "gi"), "[date of birth]")
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, "[postcode]")
    .replace(/\b(?:Mr|Mrs|Ms|Miss|Mx)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g, "[name]")
    .replace(/\bpatient\s+[A-Z][a-z]+\s+[A-Z][a-z]+\b/g, "patient [name]")
    .replace(/\b(?:address|lives at|resident at)\s*[:\-]?\s*[^\n.]{6,80}/gi, "[address]");

export const clipNoteText = (value: string, max: number): string => {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trim()}…`;
};

const stripAnswerChrome = (answer: string): string =>
  answer
    .replace(/\[\[TOOL:[^\]]+\]\]/g, "")
    .replace(/\[\[GUIDANCE\]\][\s\S]*$/i, "")
    .replace(/\[\[ACTION:[^\]]+\]\]/g, "");

export const buildTurnPoint = (question: string, answer: string): string => {
  const asked = clipNoteText(redactClinicalIdentifiers(question), 160);
  const reply = clipNoteText(redactClinicalIdentifiers(stripAnswerChrome(answer)), 180);
  if (!asked && !reply) return "";
  return `Asked: ${asked || "a follow-up"}. Reply: ${reply || "no reply saved"}.`;
};

const clipRolling = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const head = text.slice(0, 180).trim();
  const tail = text.slice(-(max - 200)).trim();
  return `${head}\n…\n${tail}`;
};

export const mergeConversationNote = (
  previous: { title: string; summary: string } | null,
  question: string,
  answer: string
): { title: string; summary: string } | null => {
  const point = buildTurnPoint(question, answer);
  if (!point) return previous;
  const title = previous?.title?.trim() || clipNoteText(redactClinicalIdentifiers(question), 90) || "Earlier conversation";
  const combined = previous?.summary ? `${previous.summary}\n${point}` : point;
  return { title, summary: clipRolling(combined, 700) };
};

/** Reads the model's work/decision JSON. Empty when this turn has no decision. */
export const parseWorkDecision = (raw: string): string => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return "";
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as { work?: unknown; decision?: unknown };
    const work = typeof parsed.work === "string" ? parsed.work.replace(/\s+/g, " ").trim() : "";
    const decision = typeof parsed.decision === "string" ? parsed.decision.replace(/\s+/g, " ").trim() : "";
    const combined = [work, decision].filter(Boolean).join(". ");
    const cleaned = redactClinicalIdentifiers(combined);
    if (cleaned.length < 8) return "";
    if (/\b\d{3}[-\s]?\d{3}[-\s]?\d{4}\b|@/.test(cleaned)) return "";
    return clipNoteText(cleaned, 150);
  } catch {
    return "";
  }
};

/** Puts the latest decision at the top of the note and replaces an older one. */
export const applyWorkDecision = (summary: string, decision: string): string => {
  const body = summary.replace(/^Decision:.*(?:\n|$)/, "").trim();
  const line = decision.trim();
  const combined = line ? `Decision: ${line}\n${body}` : body;
  return clipRolling(combined, 700);
};

export const wantsPriorWork = (message: string): boolean => {
  const text = message.replace(/\s+/g, " ").trim();
  if (!text || /\bremember that i\b/i.test(text)) return false;
  return PRIOR_PATTERNS.some((pattern) => pattern.test(text));
};

export const priorWindowDays = (message: string): number => {
  if (/\byesterday\b/i.test(message)) return 2;
  if (/\blast week\b/i.test(message)) return 14;
  if (/\blast month\b/i.test(message)) return 40;
  return 120;
};

const TOPIC_GROUPS = [
  ["editorial", "article", "essay", "piece", "writing"],
  ["referral", "letter"],
  ["reflection", "cpd", "pdp", "learning", "portfolio"],
  ["guideline", "sign", "nice", "scottish"],
];

/** Words plus close cousins, so "the editorial" can find a note that said "article". */
export const workTopics = (title: string, summary: string): string => {
  const text = `${title} ${summary}`.toLowerCase();
  const words = text
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOPWORDS.has(word));
  const cousins = TOPIC_GROUPS.filter((group) => group.some((word) => text.includes(word))).flat();
  return [...new Set([...words, ...cousins])].slice(0, 24).join(" ");
};

const keywords = (message: string): string[] =>
  message
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOPWORDS.has(word));

const byRecent = (left: ConversationNote, right: ConversationNote): number =>
  new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();

export const selectRelatedNotes = (
  message: string,
  notes: ConversationNote[],
  now: Date = new Date()
): ConversationNote[] => {
  if (!wantsPriorWork(message) || notes.length === 0) return [];

  const cutoff = now.getTime() - priorWindowDays(message) * 24 * 60 * 60 * 1000;
  const inWindow = notes.filter((note) => new Date(note.updatedAt).getTime() >= cutoff);
  const pool = inWindow.length > 0 ? inWindow : [...notes].sort(byRecent).slice(0, 5);
  const tokens = keywords(message);
  const recencyPhrase = /\b(last week|last month|yesterday|where (?:did|were) we|pick up|earlier)\b/i.test(message);

  if (tokens.length === 0) return [...pool].sort(byRecent).slice(0, 3);

  const scored = pool
    .map((note) => {
      const haystack = `${note.title} ${note.summary} ${note.topics ?? ""} ${workTopics(note.title, note.summary)}`.toLowerCase();
      const score = tokens.reduce((total, token) => total + (haystack.includes(token) ? 1 : 0), 0);
      return { note, score };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => byRecent(left.note, right.note) || right.score - left.score);

  if (scored.length === 0 && recencyPhrase) return [...pool].sort(byRecent).slice(0, 3);
  return scored.slice(0, 1).map((item) => item.note);
};

/** True when this chat already contains the work they are asking about. */
export const noteMatchesMessage = (
  message: string,
  note: { title: string; summary: string; topics?: string }
): boolean => {
  const tokens = keywords(message);
  if (tokens.length === 0) return false;
  const haystack = `${note.title} ${note.summary} ${note.topics ?? ""} ${workTopics(note.title, note.summary)}`.toLowerCase();
  return tokens.some((token) => haystack.includes(token));
};

export const formatContinuityBlock = (
  current: { title: string; summary: string } | null,
  related: ConversationNote[]
): string => {
  const parts: string[] = [];
  if (current?.summary.trim()) {
    parts.push(
      `EARLIER IN THIS CONVERSATION (${current.title}):\n${current.summary.trim()}\nIf a line starts with Decision:, that is what was decided. State it. Do not say there is no recorded decision. This is the work they mean. Do not replace it with a different earlier chat.`
    );
  }
  if (related.length > 0) {
    const lines = related.map((note) => `- ${note.title}: ${note.summary.replace(/\s+/g, " ").trim()}`);
    parts.push(
      `RELATED EARLIER WORK (this clinician's own previous chats):\n${lines.join("\n")}\nIf a line starts with Decision:, that is what was decided. State it. Do not say there is no recorded decision. Use this only when they are clearly continuing that work. Do not copy details from one case into another.`
    );
  }
  return parts.length ? `\n${parts.join("\n\n")}\n` : "";
};
