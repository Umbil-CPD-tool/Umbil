import { generateText } from "ai";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { supabaseService } from "@/lib/supabaseService";
import {
  acceptDailyStarters,
  shouldShowDailyStarters,
  londonDateKey,
  parseStarterJson,
  prepareAskedQuestions,
  previousLondonDate,
  type StarterPrompt,
} from "@umbil/shared";

const MODEL = "zai-org/GLM-5.3-Flash";

const PROMPT = `You suggest questions this clinician is likely to ask again.
You receive questions they already asked. Identifiers were removed. Use them only as topics.

Return JSON only:
{"prompts":[{"label":"3 to 6 words","question":"one complete question ending with a question mark"}]}

Rules:
- Choose the topics they ask most often.
- Make the wording different from their old questions and from every line in AVOID.
- No names, NHS numbers, a specific person's age, or a dose copied from one of their cases.
- Four prompts. If they mostly ask about one topic, vary the angle: dose, referral, safety-netting, or what the guideline says.
- Do not repeat the same question twice.`;

type StoredRow = { prompts?: unknown };

const asPrompts = (value: unknown): StarterPrompt[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { label?: unknown; question?: unknown };
    if (typeof row.question !== "string" || typeof row.label !== "string") return [];
    return [{ label: row.label, question: row.question }];
  });
};

export const loadDailyStarters = async (userId: string): Promise<StarterPrompt[]> => {
  const today = londonDateKey();
  const yesterday = previousLondonDate(today);

  const { count, error: countError } = await supabaseService
    .from("chat_history")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) throw countError;
  if (!shouldShowDailyStarters(count ?? 0)) return [];

  const { data: saved, error: savedError } = await supabaseService
    .from("clinician_daily_starters")
    .select("prompts")
    .eq("user_id", userId)
    .eq("shown_on", today)
    .maybeSingle();
  if (savedError) throw savedError;
  const already = asPrompts((saved as StoredRow | null)?.prompts);
  if (already.length > 0) return already;

  const { data: prior, error: priorError } = await supabaseService
    .from("clinician_daily_starters")
    .select("prompts")
    .eq("user_id", userId)
    .eq("shown_on", yesterday)
    .maybeSingle();
  if (priorError) throw priorError;
  const avoid = asPrompts((prior as StoredRow | null)?.prompts).map((item) => item.question);

  const { data: history, error: historyError } = await supabaseService
    .from("chat_history")
    .select("question")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (historyError) throw historyError;

  const asked = prepareAskedQuestions((history ?? []).map((row) => String(row.question ?? "")));
  if (asked.length < 3) return [];

  const togetherKey = process.env.TOGETHER_API_KEY;
  if (!togetherKey) return [];
  const together = createTogetherAI({ apiKey: togetherKey });

  const { text } = await generateText({
    model: together(MODEL),
    temperature: 0.4,
    maxOutputTokens: 700,
    providerOptions: { togetherai: { reasoningEffort: "low" } },
    messages: [
      { role: "system", content: PROMPT },
      {
        role: "user",
        content: `AVOID:\n${avoid.length ? avoid.map((line) => `- ${line}`).join("\n") : "None"}\n\nTHEIR QUESTIONS:\n${asked.map((line) => `- ${line}`).join("\n")}`,
      },
    ],
  });

  const accepted = acceptDailyStarters(parseStarterJson(text ?? ""), avoid);
  if (accepted.length === 0) return [];

  const { error: writeError } = await supabaseService.from("clinician_daily_starters").upsert(
    {
      user_id: userId,
      shown_on: today,
      prompts: accepted,
    },
    { onConflict: "user_id,shown_on" }
  );
  if (writeError) throw writeError;

  await supabaseService
    .from("clinician_daily_starters")
    .delete()
    .eq("user_id", userId)
    .lt("shown_on", yesterday);

  return accepted;
};
