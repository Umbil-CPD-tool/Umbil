export type ChatSearchRow = {
  conversationId: string;
  question: string;
  answer: string;
  createdAt: string;
};

export type ChatSearchHit = {
  conversationId: string;
  title: string;
  matchedAt: string;
  snippet: string;
};

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "when", "have",
  "has", "was", "were", "are", "you", "your", "how", "can", "does", "did",
]);

const clip = (value: string, max: number): string => {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
};

/** Words worth searching. Short noise and punctuation are dropped. */
export const chatSearchTerms = (query: string): string[] => {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !STOPWORDS.has(word));
  return [...new Set(words)].slice(0, 6);
};

const termHits = (text: string, terms: string[]): number =>
  terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0);

const snippetAround = (text: string, terms: string[]): string => {
  const plain = text.replace(/\s+/g, " ").trim();
  const lower = plain.toLowerCase();
  const at = terms
    .map((term) => lower.indexOf(term))
    .filter((index) => index >= 0)
    .sort((left, right) => left - right)[0] ?? 0;
  const start = Math.max(0, at - 40);
  const slice = plain.slice(start, start + 140);
  return `${start > 0 ? "…" : ""}${slice}${start + 140 < plain.length ? "…" : ""}`;
};

/**
 * Every search word must appear somewhere in the chat. The title is the first
 * question. The date and snippet come from the message that matches the most words.
 */
export const searchChatRows = (rows: ChatSearchRow[], query: string): ChatSearchHit[] => {
  const terms = chatSearchTerms(query);
  if (terms.length === 0) return [];

  const groups = new Map<string, ChatSearchRow[]>();
  for (const row of rows) {
    if (!row.conversationId) continue;
    const list = groups.get(row.conversationId) ?? [];
    list.push(row);
    groups.set(row.conversationId, list);
  }

  const hits: ChatSearchHit[] = [];
  for (const [conversationId, list] of groups) {
    const sorted = [...list].sort(
      (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
    );
    const combined = sorted.map((row) => `${row.question} ${row.answer}`).join("\n").toLowerCase();
    if (!terms.every((term) => combined.includes(term))) continue;

    const best = [...sorted].sort((left, right) => {
      const leftText = `${left.question} ${left.answer}`.toLowerCase();
      const rightText = `${right.question} ${right.answer}`.toLowerCase();
      return termHits(rightText, terms) - termHits(leftText, terms);
    })[0];
    const bestText = `${best?.question ?? ""} ${best?.answer ?? ""}`;
    hits.push({
      conversationId,
      title: clip(sorted[0]?.question || "Untitled chat", 90) || "Untitled chat",
      matchedAt: best?.createdAt || sorted[0]?.createdAt || "",
      snippet: snippetAround(bestText, terms),
    });
  }

  return hits
    .sort((left, right) => new Date(right.matchedAt).getTime() - new Date(left.matchedAt).getTime())
    .slice(0, 30);
};
