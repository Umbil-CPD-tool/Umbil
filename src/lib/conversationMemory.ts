import { supabaseService } from "@/lib/supabaseService";
import { generateText } from "ai";
import { createTogetherAI } from "@ai-sdk/togetherai";
import {
  applyWorkDecision,
  formatContinuityBlock,
  mergeConversationNote,
  noteMatchesMessage,
  parseWorkDecision,
  redactClinicalIdentifiers,
  selectRelatedNotes,
  workTopics,
  type ConversationNote,
} from "@umbil/shared";

const TABLE = "conversation_notes";

type NoteRow = {
  conversation_id: string;
  title: string;
  summary: string;
  updated_at: string;
  topics?: string | null;
};

const toNote = (row: NoteRow): ConversationNote => ({
  conversationId: row.conversation_id,
  title: row.title,
  summary: row.summary,
  updatedAt: row.updated_at,
  topics: row.topics ?? "",
});

const listNotes = async (userId: string): Promise<ConversationNote[]> => {
  const { data, error } = await supabaseService
    .from(TABLE)
    .select("conversation_id, title, summary, topics, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return ((data ?? []) as NoteRow[]).map(toNote);
};

export const loadContinuityBlock = async (
  userId: string,
  conversationId: string | null,
  message: string
): Promise<string> => {
  const notes = await listNotes(userId);
  const current = conversationId ? notes.find((note) => note.conversationId === conversationId) ?? null : null;
  const related = current && noteMatchesMessage(message, current)
    ? []
    : selectRelatedNotes(message, notes.filter((note) => note.conversationId !== conversationId));
  return formatContinuityBlock(current, related);
};

const DECISION_PROMPT = `You record the piece of work and what was decided.
The text is already redacted. Do not add names, NHS numbers, doses, or results.
Return JSON only:
{"work":"short name of the work, or empty","decision":"what was decided, one sentence, or empty"}
If this is only a clinical question, with no piece of work and no decision, both fields are empty.
Keep an earlier decision unless this message changes it.`;

const clipForDecision = (value: string, max: number): string => {
  const text = redactClinicalIdentifiers(value).replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
};

const writeWorkDecision = async (
  previousSummary: string,
  question: string,
  answer: string
): Promise<string> => {
  const togetherKey = process.env.TOGETHER_API_KEY;
  if (!togetherKey) return "";
  const together = createTogetherAI({ apiKey: togetherKey });
  const { text } = await generateText({
    model: together("zai-org/GLM-5.3-Flash"),
    temperature: 0.1,
    maxOutputTokens: 220,
    providerOptions: { togetherai: { reasoningEffort: "low" } },
    messages: [
      { role: "system", content: DECISION_PROMPT },
      {
        role: "user",
        content: `PREVIOUS NOTE:\n${clipForDecision(previousSummary, 500) || "None"}\n\nNEW QUESTION:\n${clipForDecision(question, 400)}\n\nNEW ANSWER:\n${clipForDecision(answer, 500)}`,
      },
    ],
  });
  return parseWorkDecision(text ?? "");
};

export const saveConversationTurn = async (
  userId: string,
  conversationId: string,
  question: string,
  answer: string
): Promise<void> => {
  const { data: existing, error: readError } = await supabaseService
    .from(TABLE)
    .select("title, summary")
    .eq("user_id", userId)
    .eq("conversation_id", conversationId)
    .maybeSingle();
  if (readError) throw readError;

  const merged = mergeConversationNote(
    existing ? { title: String(existing.title ?? ""), summary: String(existing.summary ?? "") } : null,
    question,
    answer
  );
  if (!merged) return;

  let summary = merged.summary;
  try {
    const decision = await writeWorkDecision(existing?.summary ? String(existing.summary) : "", question, answer);
    if (decision) summary = applyWorkDecision(merged.summary, decision);
  } catch (error) {
    console.error("[Umbil Memory] Work decision failed:", error);
  }

  const topics = workTopics(merged.title, summary).slice(0, 300);

  const { error } = await supabaseService.from(TABLE).upsert(
    {
      user_id: userId,
      conversation_id: conversationId,
      title: merged.title,
      summary,
      topics: topics || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,conversation_id" }
  );
  if (error) throw error;
};
