import { getChannelLabel, getPostTypeLabel } from "./constants";
import type { MessPostWithAuthor } from "./types";

export type MessCpdDraft = {
  question: string;
  answer: string;
  reflection: string;
  tags: string[];
  duration: number;
};

/**
 * Turns a Mess Room thread into a structured CPD Learning Log payload
 * so clinicians can capture peer learning straight into their appraisal portfolio.
 */
export const buildCpdDraftFromMessPost = (
  post: Pick<
    MessPostWithAuthor,
    | "title"
    | "body"
    | "post_type"
    | "channel"
    | "paper_title"
    | "paper_journal"
    | "paper_year"
    | "paper_url"
    | "paper_takeaway"
    | "tags"
    | "author"
  >,
  userReflection: string,
  durationMinutes = 15
): MessCpdDraft => {
  const typeLabel = getPostTypeLabel(post.post_type);
  const channelLabel = getChannelLabel(post.channel);

  const summaryParts: string[] = [];
  summaryParts.push(`Umbil Mess Room (${typeLabel} · ${channelLabel})`);
  summaryParts.push(`Shared by ${post.author.display_name}${post.author.grade ? ` (${post.author.grade})` : ""}`);

  if (post.paper_title) {
    const citationMeta = [post.paper_journal, post.paper_year].filter(Boolean).join(", ");
    summaryParts.push(`Paper: ${post.paper_title}${citationMeta ? ` (${citationMeta})` : ""}`);
  }
  if (post.paper_url) {
    summaryParts.push(`Reference: ${post.paper_url}`);
  }
  if (post.paper_takeaway) {
    summaryParts.push(`Clinical bottom line: ${post.paper_takeaway}`);
  }

  const bodySnippet = post.body.trim().slice(0, 1200);
  summaryParts.push(bodySnippet);

  const tagSet = new Set<string>(["Mess Room", channelLabel]);
  if (post.post_type === "journal_club") tagSet.add("Journal Club");
  for (const tag of post.tags ?? []) {
    const cleaned = tag.trim();
    if (cleaned) tagSet.add(cleaned);
    if (tagSet.size >= 5) break;
  }

  return {
    question: `Mess Room: ${post.title}`.slice(0, 220),
    answer: summaryParts.join("\n\n"),
    reflection: userReflection.trim(),
    tags: Array.from(tagSet),
    duration: Math.max(5, Math.min(240, Math.round(durationMinutes || 15))),
  };
};

/**
 * Builds a concise UK clinical prompt for "Explore with Umbil AI" from a Mess Room thread.
 */
export const buildAskUmbilPrompt = (
  post: Pick<MessPostWithAuthor, "title" | "paper_title" | "paper_journal" | "paper_year" | "paper_takeaway">
): string => {
  if (post.paper_title) {
    const meta = [post.paper_journal, post.paper_year].filter(Boolean).join(" ");
    return `Summarise the current UK / NICE guidance and clinical evidence relating to "${post.paper_title}"${meta ? ` (${meta})` : ""}: ${post.title}`;
  }
  return `What does current UK / NICE clinical guidance say about: ${post.title}?`;
};
