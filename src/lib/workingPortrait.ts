import { generateText } from "ai";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { supabaseService } from "@/lib/supabaseService";
import { acceptPortrait, portraitFingerprint } from "@umbil/shared";

const MODEL = "zai-org/GLM-5.3-Flash";
const TABLE = "clinician_portraits";

const PROMPT = `You write how this clinician likes to work, in 2 to 4 short sentences.
Use only the notes below. No patients, no names, no doses, no test results.
Cover their role, how they like writing, and how they like to think, when the notes say so.
Plain sentences. If the notes do not say how they work, reply with exactly NONE.`;

type PortraitRow = {
  body: string;
  fingerprint: string;
  status: string;
};

export const loadWorkingPortrait = async (userId: string): Promise<string> => {
  const { data, error } = await supabaseService
    .from(TABLE)
    .select("body, fingerprint, status")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return "";
  const row = data as PortraitRow;
  return row.status === "active" ? String(row.body ?? "") : "";
};

/** Rewrites the portrait after the answer, and only when the notes themselves changed. */
export const refreshWorkingPortrait = async (userId: string): Promise<void> => {
  const { data: memories, error: memoryError } = await supabaseService
    .from("clinician_memories")
    .select("body")
    .eq("user_id", userId)
    .eq("status", "active");
  if (memoryError) throw memoryError;

  const bodies = (memories ?? []).map((row) => String(row.body ?? "")).filter(Boolean);
  const fingerprint = portraitFingerprint(bodies);
  if (fingerprint === "0:0") return;

  const { data: existing, error: readError } = await supabaseService
    .from(TABLE)
    .select("body, fingerprint, status")
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) throw readError;
  const row = existing as PortraitRow | null;
  if (row?.fingerprint === fingerprint) return;

  const togetherKey = process.env.TOGETHER_API_KEY;
  if (!togetherKey) return;
  const together = createTogetherAI({ apiKey: togetherKey });
  const { text } = await generateText({
    model: together(MODEL),
    temperature: 0.2,
    maxOutputTokens: 300,
    providerOptions: { togetherai: { reasoningEffort: "low" } },
    messages: [
      { role: "system", content: PROMPT },
      { role: "user", content: bodies.map((body) => `- ${body}`).join("\n") },
    ],
  });

  const portrait = acceptPortrait(text ?? "");
  if (!portrait) return;

  const { error: writeError } = await supabaseService.from(TABLE).upsert(
    {
      user_id: userId,
      body: portrait,
      fingerprint,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (writeError) throw writeError;
};
