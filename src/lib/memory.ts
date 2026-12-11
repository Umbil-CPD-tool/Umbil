// src/lib/memory.ts
import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { supabaseService } from "@/lib/supabaseService";
import { SYSTEM_PROMPTS } from "@/lib/prompts";
import { loadClinicianMemory, syncConsolidatedMemory } from "@/lib/clinicianMemories";
import {
  MemoryCandidate,
  MemorySkipReason,
  parseMemoryResponse,
  extractDirectUserFacts,
  mergeMemoryFacts,
  validateMemoryCandidate,
} from "@/lib/memoryRules";
import { prepareMemoryReview, shouldReviewMemory, stripPatientMemory, type MemoryReviewInput } from "@umbil/shared";

const togetherKey = process.env.TOGETHER_API_KEY;
const together = togetherKey ? createTogetherAI({ apiKey: togetherKey }) : null;
const openai = process.env.OPENAI_API_KEY
  ? createOpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Memory runs after the answer, so a stronger model does not delay the reply.
// OpenAI is the same family as Ask. MEMORY_MODEL overrides the id. A Together
// slug (it contains "/") stays on Together. Set MEMORY_PROVIDER=together to force GLM.
const explicitMemoryModel = process.env.MEMORY_MODEL?.trim();
const explicitIsTogether = Boolean(explicitMemoryModel?.includes("/"));
const useOpenAIMemory =
  Boolean(openai) &&
  process.env.MEMORY_PROVIDER !== "together" &&
  !explicitIsTogether;

export const MEMORY_MODEL = explicitMemoryModel
  || (useOpenAIMemory ? "gpt-5.6-luna" : "zai-org/GLM-5.3-Flash");

export type MemoryTurnContext = Pick<MemoryReviewInput, "previousKind" | "previousExcerpt">;

const RETRY_NUDGE =
  'Your previous reply was not valid JSON. Reply again with the JSON object only — no prose, no markdown fences. Schema: {"reasoning": string, "memory": string, "update_required": boolean}';

export type MemoryOutcome =
  | { status: "saved"; memory: string }
  | {
      status: "skipped";
      reason: MemorySkipReason | "missing_input" | "no_self_reference" | "no_profile_row" | "write_conflict";
    }
  | { status: "failed"; reason: "profile_read_failed" | "model_error" | "write_failed" | "unexpected_error" };

const buildMessages = (review: string) => [
  { role: "system" as const, content: SYSTEM_PROMPTS.MEMORY_CONSOLIDATOR },
  { role: "user" as const, content: review },
];

/** One retry with a stricter nudge — a single malformed reply used to lose the update outright. */
const generateCandidate = async (review: string): Promise<MemoryCandidate | null> => {
  const model = useOpenAIMemory && openai
    ? openai(MEMORY_MODEL)
    : together
      ? together(explicitIsTogether ? MEMORY_MODEL : "zai-org/GLM-5.3-Flash")
      : null;
  if (!model) return null;

  const base = buildMessages(review);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const messages = attempt === 0 ? base : [...base, { role: "user" as const, content: RETRY_NUDGE }];

    const { text } = await generateText({
      model,
      messages,
      temperature: attempt === 0 ? 0.1 : 0,
      maxOutputTokens: 1024,
      providerOptions: useOpenAIMemory
        ? { openai: { reasoningEffort: "low" } }
        : { togetherai: { reasoningEffort: "low" } },
    });

    const parsed = parseMemoryResponse(text);
    if (parsed) return parsed;

    console.warn(`[Umbil Memory] Unparsable consolidator output (attempt ${attempt + 1}):`, text?.slice(0, 300));
  }

  return null;
};

/**
 * Consolidates the latest user message into the stored professional profile.
 * Reads the memory fresh and writes it back conditionally, so a manual profile edit
 * or a parallel chat turn can never be silently overwritten by a stale snapshot.
 */
export async function updateMemory(
  userId: string | null,
  lastUserMessage: string,
  knownMemory?: { found: false } | { found: true; currentMemory: string | null },
  context?: MemoryTurnContext
): Promise<MemoryOutcome> {
  if (!userId || !lastUserMessage?.trim()) {
    console.log("[Umbil Memory] Skipped: No userId or message.");
    return { status: "skipped", reason: "missing_input" };
  }

  if (!shouldReviewMemory(lastUserMessage)) {
    return { status: "skipped", reason: "no_self_reference" };
  }

  try {
    let currentMemory: string | null;
    if (knownMemory) {
      if (!knownMemory.found) {
        console.log(`[Umbil Memory] Skipped: no profile row for user ${userId}.`);
        return { status: "skipped", reason: "no_profile_row" };
      }
      currentMemory = knownMemory.currentMemory;
    } else {
      const { data: profile, error: readError } = await supabaseService
        .from("profiles")
        .select("custom_instructions")
        .eq("id", userId)
        .maybeSingle();

      if (readError) {
        console.error("[Umbil Memory] Profile read error:", readError);
        return { status: "failed", reason: "profile_read_failed" };
      }

      if (!profile) {
        console.log(`[Umbil Memory] Skipped: no profile row for user ${userId}.`);
        return { status: "skipped", reason: "no_profile_row" };
      }

      try {
        const loaded = await loadClinicianMemory(userId, profile.custom_instructions ?? null);
        currentMemory = loaded.text;
      } catch (loadError) {
        console.error("[Umbil Memory] Memory list read failed:", loadError);
        currentMemory = profile.custom_instructions ?? null;
      }
    }

    let candidate: MemoryCandidate | null = null;
    try {
      const review = prepareMemoryReview({
        currentMemory,
        userMessage: lastUserMessage,
        previousKind: context?.previousKind,
        previousExcerpt: context?.previousExcerpt,
      });
      candidate = await generateCandidate(review);
      if (candidate?.memory) {
        candidate = { ...candidate, memory: stripPatientMemory(candidate.memory) };
      }
    } catch (modelError) {
      console.error("[Umbil Memory] Consolidator model error:", modelError);
    }

    let verdict = validateMemoryCandidate(candidate, currentMemory);

    // The consolidator often returns __NO_UPDATE__ on "does this save?" questions even when
    // the user clearly stated a role. Pull the fact out deterministically rather than drop it.
    if (
      !verdict.ok &&
      (verdict.reason === "no_update_required" ||
        verdict.reason === "placeholder_memory" ||
        verdict.reason === "unparsable_model_output" ||
        verdict.reason === "empty_memory")
    ) {
      const extracted = extractDirectUserFacts(lastUserMessage);
      if (extracted) {
        const merged = mergeMemoryFacts(currentMemory, extracted);
        if (merged && merged !== (currentMemory ?? "").replace(/\s+/g, " ").trim()) {
          const fallback = validateMemoryCandidate({ memory: merged, updateRequired: true }, currentMemory);
          if (fallback.ok) {
            console.log(`[Umbil Memory] Fallback extract for user ${userId} after ${verdict.reason}.`);
            verdict = fallback;
          }
        }
      }
    }

    if (!verdict.ok) {
      console.log(`[Umbil Memory] No write for user ${userId} (${verdict.reason}).`);
      return { status: "skipped", reason: verdict.reason };
    }

    const synced = await syncConsolidatedMemory(userId, currentMemory, verdict.memory);
    if (synced === "conflict") {
      console.log(`[Umbil Memory] Write skipped for user ${userId}: memory changed elsewhere.`);
      return { status: "skipped", reason: "write_conflict" };
    }
    if (synced !== "saved") {
      return { status: "failed", reason: "write_failed" };
    }

    console.log(`[Umbil Memory] Successfully updated for user ${userId}`);
    return { status: "saved", memory: verdict.memory };
  } catch (error) {
    console.error("[Umbil Memory] Failed to update memory:", error);
    // Non-blocking error - we don't want to crash the chat if memory fails
    return { status: "failed", reason: "unexpected_error" };
  }
}
