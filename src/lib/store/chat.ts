import { supabase } from "@/lib/supabase";
import { chatSearchTerms, searchChatRows, type ChatSearchHit, type ChatSearchRow } from "@umbil/shared";
import type { ChatConversation, ChatHistoryItem } from "./types";

export type { ChatConversation, ChatHistoryItem } from "./types";

const HISTORY_TABLE = "chat_history";

export async function getChatHistory(): Promise<ChatConversation[]> {
  const { data, error } = await supabase.rpc("get_user_conversations");
  if (!error && Array.isArray(data) && data.length > 0) {
    return data as ChatConversation[];
  }

  if (error) {
    console.warn(
      "[getChatHistory] RPC get_user_conversations failed, using table fallback:",
      error.message
    );
  }

  const { data: rawData, error: rawError } = await supabase
    .from(HISTORY_TABLE)
    .select("conversation_id, question, created_at")
    .order("created_at", { ascending: true });

  if (rawError) {
    console.error("[getChatHistory] Error fetching chat_history:", rawError);
    return [];
  }

  const byId = new Map<string, ChatConversation>();

  for (const row of rawData ?? []) {
    if (!row.conversation_id) continue;
    const existing = byId.get(row.conversation_id);
    if (!existing) {
      byId.set(row.conversation_id, {
        conversation_id: row.conversation_id,
        first_question: row.question,
        last_active: row.created_at,
      });
    } else {
      existing.last_active = row.created_at;
    }
  }

  return [...byId.values()].sort(
    (a, b) =>
      new Date(b.last_active).getTime() - new Date(a.last_active).getTime()
  );
}

export async function findChatHistory(query: string): Promise<ChatSearchHit[]> {
  const terms = chatSearchTerms(query);
  if (terms.length === 0) return [];
  const filters = terms
    .map((term) => term.replace(/[%_,]/g, ""))
    .filter(Boolean)
    .flatMap((term) => [`question.ilike.%${term}%`, `answer.ilike.%${term}%`]);
  if (filters.length === 0) return [];

  const { data, error } = await supabase
    .from(HISTORY_TABLE)
    .select("conversation_id, question, answer, created_at")
    .or(filters.join(","))
    .order("created_at", { ascending: false })
    .limit(400);

  if (error) {
    console.error("[findChatHistory]", error);
    return [];
  }

  const rows: ChatSearchRow[] = (data ?? []).map((row) => ({
    conversationId: String(row.conversation_id ?? ""),
    question: String(row.question ?? ""),
    answer: String(row.answer ?? ""),
    createdAt: String(row.created_at ?? ""),
  }));
  return searchChatRows(rows, query);
}

export async function getConversationMessages(
  conversationId: string
): Promise<ChatHistoryItem[]> {
  const { data, error } = await supabase
    .from(HISTORY_TABLE)
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  return error ? [] : (data as ChatHistoryItem[]);
}
