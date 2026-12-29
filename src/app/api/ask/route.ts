// src/app/api/ask/route.ts
import { NextRequest, NextResponse, after } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { streamText } from "ai";
import { tavily } from "@tavily/core";
import { resolveAskChatModel, resolveAskReasoningEffort, resolveReferralModel } from "@/lib/askLlm";
import { SYSTEM_PROMPTS, STYLE_MODIFIERS } from "@/lib/prompts";
import { updateMemory } from "@/lib/memory";
import { loadClinicianMemory } from "@/lib/clinicianMemories";
import { loadContinuityBlock, saveConversationTurn } from "@/lib/conversationMemory";
import { loadLearningPrompt } from "@/lib/learningMemory";
import { recordStyleSignal } from "@/lib/memorySignals"; 
import { getLocalContext, getAcademicContext } from "@/lib/rag";
import { buildTriageTemplateInjection } from "@/lib/digital-triage";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { resolveAskIntent, shouldAskModelForIntent, type AskIntent } from "@/lib/askIntent";
import { isHardClinicalQuestion, isPrescribingQuestion, isSimpleClinicalLookup, PRESCRIBING_GUARDRAILS } from "@/lib/prescribingGuardrails";
import { classifyAskIntent } from "@/lib/askIntentLlm";
import { recordConversionEvent } from "@/lib/analytics/recordConversionEvent";
import { channelFromHeader } from "@/lib/analytics/conversionFunnel";
import { enforceClinicalToolQuota } from "@/lib/usage/toolQuota";
import { shouldChargeAskToolGeneration } from "@/lib/usage/askToolCharge";
import { ensureStudentPro } from "@/lib/studentPro";
import {
  expireComplimentaryIfNeeded,
  noticeFromRow,
} from "@/lib/billing/complimentary";
import { CHAT_TOOL_IDS, type ChatToolId } from "@/lib/tools/types";
import { CORS_HEADERS, corsPreflight, withCors } from "@/lib/cors";
import {
  GUEST_QUESTION_LIMIT,
  STUDENT_PRO_OFFER,
  correctionToCount,
  formatUserMemoryPrompt,
  isLearningTask,
  redactClinicalIdentifiers,
  revisionBrief,
  scopeStyleSignal,
} from "@umbil/shared";
import {
  ENABLE_OFFICIAL_GUIDANCE,
  encodeOfficialGuidanceTag,
  fetchOfficialGuidanceHits,
  OFFICIAL_GUIDANCE_DOMAINS,
  pickOfficialGuidance,
  shouldAttachOfficialGuidance,
  type GuidanceSearchHit,
} from "@/lib/officialGuidance";
import { lookupCuratedOfficialGuidance } from "@/lib/officialGuidanceMap";
import { loadOfficialGuidanceOverlay } from "@/lib/officialGuidanceOverlay";
import { buildClinicianPromptBlock, formatClinicianSignOff } from "@/lib/clinicalProfile";

type ClientMessage = { role: "user" | "assistant"; content: string; toolId?: string | null };
type AnswerStyle = "clinic" | "standard" | "deepDive";
type ToolIntent = ChatToolId;
type TrustedProfile = {
  full_name: string | null;
  grade: string | null;
  specialty: string | null;
  nation: string | null;
  workplace_setting: string | null;
  custom_instructions: string | null;
  is_pro: boolean;
  subscription_status: string | null;
  found: boolean;
};

const GENERIC_ERROR = "Something went wrong. Please try again.";
const EMPTY_PROFILE: TrustedProfile = {
  full_name: null,
  grade: null,
  specialty: null,
  nation: null,
  workplace_setting: null,
  custom_instructions: null,
  is_pro: false,
  subscription_status: null,
  found: false,
};

const loadTrustedProfile = async (userId: string): Promise<TrustedProfile> => {
  // Profile fields and the complimentary notice travel together so the first
  // model token is not waiting on a second round trip.
  const [{ data }, { data: noticeRow, error: noticeError }] = await Promise.all([
    supabaseService
      .from("profiles")
      .select(
        "full_name, grade, specialty, nation, workplace_setting, custom_instructions, email, is_pro, is_admin, subscription_status"
      )
      .eq("id", userId)
      .maybeSingle(),
    supabaseService
      .from("pro_access_notices")
      .select("offer, access_until")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (!data) {
    const granted = await ensureStudentPro(userId, null, false);
    return granted ? { ...EMPTY_PROFILE, is_pro: true, found: true } : EMPTY_PROFILE;
  }

  const notice = noticeFromRow(data.email, noticeRow, noticeError);
  const settledPro = await expireComplimentaryIfNeeded(userId, data, notice);
  const isPro = await ensureStudentPro(userId, data.email, settledPro);

  return {
    full_name: data.full_name ?? null,
    grade: data.grade ?? null,
    specialty: data.specialty ?? null,
    nation: data.nation ?? null,
    workplace_setting: data.workplace_setting ?? null,
    custom_instructions: data.custom_instructions ?? null,
    is_pro: isPro,
    subscription_status: data.subscription_status ?? null,
    found: true,
  };
};

const API_KEY = process.env.TOGETHER_API_KEY!;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY!;

// Set ENABLE_CHAT_RAG=true after the knowledge base has useful chunks. Default off skips
// empty embed → search → rerank + PMC/Tavily work that adds latency with no quality gain.
const ENABLE_CHAT_RAG = process.env.ENABLE_CHAT_RAG === "true";

/** Keep recent turns only — long histories inflate TTFT. */
const MAX_HISTORY_MESSAGES = 12;

const TOOL_INTENTS: ToolIntent[] = [...CHAT_TOOL_IDS];

const TOOL_PROMPT_MAP: Record<ToolIntent, string> = {
  referral: SYSTEM_PROMPTS.TOOLS.REFERRAL,
  safety_netting: SYSTEM_PROMPTS.TOOLS.SAFETY_NETTING,
  digital_triage: SYSTEM_PROMPTS.TOOLS.DIGITAL_TRIAGE,
  discharge_summary: SYSTEM_PROMPTS.TOOLS.DISCHARGE,
  sbar: SYSTEM_PROMPTS.TOOLS.SBAR,
  patient_friendly: SYSTEM_PROMPTS.TOOLS.PATIENT_FRIENDLY,
};

const ANALYTICS_TABLE = "app_analytics";
const HISTORY_TABLE = "chat_history";

const TRUSTED_SOURCES = [
  "site:nice.org.uk",
  "site:bnf.nice.org.uk",
  "site:dermnetnz.org",
  "site:pcds.org.uk",
  "site:cdc.gov",
  "site:nhs.uk"
].join(" OR ");

const tvly = TAVILY_API_KEY ? tavily({ apiKey: TAVILY_API_KEY }) : null;

let isTavilyQuotaExceeded = false;

/** Live Tavily guidance search — kept for optional fallback only. Curated map is primary. */
const ENABLE_TAVILY_OFFICIAL_GUIDANCE = false;

const searchOfficialGuidance = tvly
  ? async (query: string): Promise<GuidanceSearchHit[]> => {
      if (isTavilyQuotaExceeded) return [];
      try {
        const searchResult = await tvly.search(`${query} UK NICE OR BNF OR CKS`, {
          searchDepth: "basic",
          includeImages: false,
          maxResults: 8,
          includeDomains: [...OFFICIAL_GUIDANCE_DOMAINS],
        });
        return (searchResult.results ?? []).map((result) => ({
          title: result.title || "",
          url: result.url,
          content: result.content || "",
        }));
      } catch (error) {
        console.error("[Umbil] Official guidance search failed (disabling search for this instance):", error);
        isTavilyQuotaExceeded = true;
        return [];
      }
    }
  : null;

const getStyleModifier = (style?: AnswerStyle | null): string => {
  return STYLE_MODIFIERS[style || 'standard'] || STYLE_MODIFIERS.standard;
};

function isToolIntent(intent: AskIntent): intent is ToolIntent {
  return TOOL_INTENTS.includes(intent as ToolIntent);
}

const asChatToolId = (value: unknown): ChatToolId | null =>
  typeof value === "string" && TOOL_INTENTS.includes(value as ToolIntent) ? (value as ChatToolId) : null;

/**
 * Fast keyword match first. If that is standard but the message still looks like a
 * command ("write this up", "something for the patient"), ask the model — that is
 * how Umbil infers a tool the regex has not seen yet. Dose lookups stay heuristic-only.
 */
async function resolveIntent(userMessage: string): Promise<AskIntent> {
  const heuristic = resolveAskIntent(userMessage);
  if (heuristic !== "standard") {
    console.log("[Umbil] Intent via heuristic:", heuristic);
    return heuristic;
  }

  if (!shouldAskModelForIntent(userMessage)) return "standard";

  const classified = await classifyAskIntent(userMessage);
  if (classified !== "standard") {
    console.log("[Umbil] Intent via model:", classified);
  }
  return classified;
}

async function getUserId(req: NextRequest): Promise<string | null> {
  try {
    const token = req.headers.get("authorization")?.split("Bearer ")[1];
    if (!token) return null;
    const { data } = await supabase.auth.getUser(token);
    return data.user?.id || null;
  } catch { return null; }
}

async function logAnalytics(userId: string | null, eventType: string, metadata: Record<string, unknown>) {
  try {
    await supabaseService.from(ANALYTICS_TABLE).insert({ user_id: userId, event_type: eventType, metadata });
  } catch (err) {
    console.error("[Umbil] Analytics insert failed:", err);
  }
}

async function getWebContext(query: string): Promise<string> {
  if (!tvly || isTavilyQuotaExceeded) return "";

  try {
    const searchResult = await tvly.search(`${query} ${TRUSTED_SOURCES}`, {
      searchDepth: "basic", 
      includeImages: false, 
      maxResults: 3,
    });

    if (!searchResult || !searchResult.results) return "";

    let contextStr = "\n-- TRUSTED WEB GUIDELINES (SOURCE D - DO NOT CITE SPECIFICALLY) --\n";
    contextStr += searchResult.results.map((r) => `Source: ${r.url}\nContent: ${r.content}`).join("\n\n");
    contextStr += "\n------------------------------------------\n";
    return contextStr;
  } catch (e) {
    console.error("[Umbil] Search failed (disabling search for this instance):", e);
    isTavilyQuotaExceeded = true;
    return "";
  }
}

export const OPTIONS = corsPreflight;

export async function POST(req: NextRequest) {
  if (!API_KEY) return NextResponse.json({ error: "TOGETHER_API_KEY not set" }, { status: 500, headers: CORS_HEADERS });

  const deviceId = req.headers.get("x-device-id") || "unknown";

  try {
    const [userId, body] = await Promise.all([
      getUserId(req),
      req.json() as Promise<{
        messages?: ClientMessage[];
        answerStyle?: AnswerStyle | null;
        saveToHistory?: boolean;
        conversationId?: string;
      }>,
    ]);

    if (!userId) {
      if (!checkRateLimit(`guest:${clientIp(req)}`, GUEST_QUESTION_LIMIT, 30 * 24 * 60 * 60 * 1000)) {
        await recordConversionEvent({
          userId: null,
          eventType: "limit_reached",
          surface: "question",
          feature: "guest_questions",
          source: "ask",
          channel: channelFromHeader(req.headers.get("x-umbil-channel")),
          limit: GUEST_QUESTION_LIMIT,
          period: "monthly",
        });
        return NextResponse.json(
          { error: `You've used the ${GUEST_QUESTION_LIMIT} free questions for visitors. Create a free account to keep asking. ${STUDENT_PRO_OFFER}` },
          { status: 429, headers: CORS_HEADERS }
        );
      }
    } else if (!checkRateLimit(`user:${userId}`, 300)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: CORS_HEADERS }
      );
    }

    const { messages, answerStyle, saveToHistory, conversationId } = body;

    if (!messages?.length) return NextResponse.json({ error: "Missing messages" }, { status: 400, headers: CORS_HEADERS });

    const safeMessages = messages.map((message) =>
      message.role === "user"
        ? { ...message, content: redactClinicalIdentifiers(message.content) }
        : message
    );
    const latestUserMessage = safeMessages[safeMessages.length - 1];
    const userContent = latestUserMessage.content;
    const styleCorrection = correctionToCount(userContent);
    const previousDraft = [...safeMessages]
      .slice(0, -1)
      .reverse()
      .find((message) => message.role === "assistant" && message.content.trim().length >= 80) ?? null;
    const revisionTool = styleCorrection && previousDraft ? asChatToolId(previousDraft.toolId) : null;
    const countedSignal = styleCorrection ? scopeStyleSignal(styleCorrection, revisionTool) : null;
    const revisingDraft = Boolean(styleCorrection && previousDraft);

    const profilePromise = userId ? loadTrustedProfile(userId) : Promise.resolve(EMPTY_PROFILE);
    const [trustedProfile, memoryText, intent, continuityBlock, learningBlock] = await Promise.all([
      profilePromise,
      profilePromise.then(async (profile) => {
        if (!userId || !profile.found) return null;
        try {
          const loaded = await loadClinicianMemory(userId, profile.custom_instructions);
          return loaded.text;
        } catch (loadError) {
          console.error("[Umbil Memory] Memory list read failed:", loadError);
          return profile.custom_instructions;
        }
      }),
      revisionTool ? Promise.resolve(revisionTool) : resolveIntent(userContent),
      userId
        ? loadContinuityBlock(userId, typeof conversationId === "string" ? conversationId : null, userContent).catch((error) => {
            console.error("[Umbil Memory] Continuity load failed:", error);
            return "";
          })
        : Promise.resolve(""),
      userId && isLearningTask(userContent)
        ? loadLearningPrompt(userId).catch((error) => {
            console.error("[Umbil Memory] Learning context failed:", error);
            return "";
          })
        : Promise.resolve(""),
    ]);
    const toolMode = isToolIntent(intent);
    const captureMode = intent === "capture_learning";
    const recentMessages: ClientMessage[] = safeMessages.slice(-MAX_HISTORY_MESSAGES);

    if (shouldChargeAskToolGeneration(toolMode, revisingDraft)) {
      const quota = await enforceClinicalToolQuota(userId, req, "ask");
      if (!quota.allowed) {
        return NextResponse.json(
          { error: quota.error, feature: quota.feature },
          { status: quota.status, headers: CORS_HEADERS }
        );
      }
    }

    // Signed-in questions are not capped. Tools and learning logs still are.
    // Persistence has to outlive the response stream. Vercel can freeze the invocation the
    // moment the stream closes, which silently dropped chat history and memory writes, so the
    // work is handed to after() instead of being awaited behind a closed controller.
    let releasePostWork: (work: Promise<unknown>) => void = () => {};
    const postWork = new Promise<unknown>((resolve) => {
      releasePostWork = resolve;
    });
    after(postWork);

    // --- INSTANT STREAM CONTROLLER ---
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        let persistence: Promise<unknown> = Promise.resolve();

        try {
          if (captureMode) {
            const captureLine = "Opening Capture learning for this case.";
            controller.enqueue(encoder.encode(`[[ACTION:capture_learning]]\n\n${captureLine}`));
            controller.close();

            persistence = (async () => {
              try {
                await logAnalytics(userId, "question_asked", {
                  cache: "capture_learning",
                  intent,
                  device_id: deviceId,
                });

                if (!userId || latestUserMessage.role !== "user" || !saveToHistory) return;

                const { error } = await supabaseService.from(HISTORY_TABLE).insert({
                  user_id: userId,
                  conversation_id: conversationId,
                  question: latestUserMessage.content,
                  answer: `[[ACTION:capture_learning]]\n\n${captureLine}`,
                });
                if (error) console.error("[Umbil] Chat history insert error:", error);
              } catch (bgError) {
                console.error("[Umbil] Capture persist error:", bgError);
              }
            })();
            return;
          }

          if (toolMode) {
            controller.enqueue(encoder.encode(`[[TOOL:${intent}]]\n\n`));
          }

          const clinicianBlock = buildClinicianPromptBlock(trustedProfile);
          const customInstructions = formatUserMemoryPrompt(memoryText, Boolean(userId));
          const rememberedWork = [continuityBlock, learningBlock].filter(Boolean).join("\n");
          const draftNote = revisingDraft && countedSignal ? `\n${revisionBrief(countedSignal)}\n` : "";

          let fullSystemPrompt: string;
          let localContext = "";
          let academicContext = "";
          let webContext = "";
          let guidanceHitsPromise: Promise<GuidanceSearchHit[]> = Promise.resolve([]);
          let prescribing = false;
          let simpleLookup = false;
          let clinicMode = false;
          let hardQuestion = false;

          if (toolMode) {
            // Tool intents: use dedicated document prompts (no ASK_BASE / RAG)
            const signOff = formatClinicianSignOff(
              trustedProfile.full_name,
              trustedProfile.grade,
              trustedProfile.specialty
            );
            const signerNote = signOff ? `\nSign documents as: ${signOff}.\n` : "";
            const triageScaffold =
              intent === "digital_triage"
                ? `\n\n${buildTriageTemplateInjection(userContent)}\n`
                : "";
            fullSystemPrompt = `
${TOOL_PROMPT_MAP[intent]}
${triageScaffold}
${clinicianBlock}
${signerNote}
${customInstructions}
${rememberedWork}
${draftNote}
`.trim();
          } else if (revisingDraft) {
            fullSystemPrompt = `
You revise drafts. You do not answer a new clinical question.
${draftNote}
${clinicianBlock}
${customInstructions}
`.trim();
          } else {
            // Optional Tavily fallback only (off by default). Curated map runs after the answer.
            if (
              ENABLE_OFFICIAL_GUIDANCE &&
              ENABLE_TAVILY_OFFICIAL_GUIDANCE &&
              shouldAttachOfficialGuidance(userContent)
            ) {
              guidanceHitsPromise = fetchOfficialGuidanceHits(
                userContent,
                searchOfficialGuidance
              );
            }

            if (ENABLE_CHAT_RAG) {
              [localContext, academicContext, webContext] = await Promise.all([
                  getLocalContext(userContent),
                  getAcademicContext(userContent),
                  getWebContext(userContent)
              ]);
            }

            const combinedContext = `
${localContext}
${academicContext}
${webContext}
            `.trim();
            
            const styleModifier = getStyleModifier(answerStyle);
            prescribing = isPrescribingQuestion(userContent);
            simpleLookup = isSimpleClinicalLookup(userContent);
            clinicMode = answerStyle === "clinic";
            hardQuestion = answerStyle === "deepDive" || isHardClinicalQuestion(userContent);
            const prescribingBlock = prescribing ? `\n${PRESCRIBING_GUARDRAILS}\n` : "";
            const contextBlock = combinedContext
              ? `\n--- COLLECTED CONTEXT ---\n${combinedContext}\n-------------------------\n`
              : "";

            fullSystemPrompt = `
${SYSTEM_PROMPTS.ASK_BASE}
${answerStyle === "deepDive" ? "" : styleModifier}
${prescribingBlock}
${clinicianBlock}
${customInstructions}
${rememberedWork}
${contextBlock}
${answerStyle === "deepDive" ? `\n${styleModifier}\n` : ""}
`.trim();
          }

          // Q&A and referral letters: Luna. Other tools: Together GLM-5.3-Flash.
          const askChat = intent === "referral" ? resolveReferralModel() : resolveAskChatModel(toolMode);
          const modelMessages = recentMessages.map((m: ClientMessage) => ({
            role: m.role,
            content: m.content,
          }));
          if (revisingDraft && countedSignal && modelMessages.at(-1)?.role === "user") {
            modelMessages[modelMessages.length - 1] = {
              role: "user",
              content: revisionBrief(countedSignal),
            };
          }
          const result = await streamText({
              model: askChat.model,
              messages: [
                  { role: "system", content: fullSystemPrompt },
                  ...modelMessages,
              ],
              ...(askChat.provider === "together"
                ? {
                    temperature: toolMode ? 0.3 : 0.2,
                    topP: 0.8,
                    maxOutputTokens: 4096,
                    providerOptions: {
                      togetherai: { reasoningEffort: "low" },
                    },
                  }
                : {
                    providerOptions: {
                      openai: {
                        reasoningEffort: resolveAskReasoningEffort({
                          simpleLookup,
                          clinicMode,
                          hard: hardQuestion,
                        }),
                      },
                    },
                  }),
          });

          let finalAnswer = "";

          // Pipe the LLM tokens sequentially into our open stream
          for await (const chunk of result.textStream) {
              finalAnswer += chunk;
              controller.enqueue(encoder.encode(chunk));
          }

          finalAnswer = finalAnswer.replace(/\n?References:[\s\S]*$/i, "").trim();

          let guidanceCount = 0;
          if (ENABLE_OFFICIAL_GUIDANCE && !toolMode && !revisingDraft && shouldAttachOfficialGuidance(userContent)) {
            const overlayEntries = await loadOfficialGuidanceOverlay();
            let guidanceLinks = lookupCuratedOfficialGuidance(
              userContent,
              finalAnswer,
              overlayEntries
            );

            // Optional live-search fallback (disabled): only if curated map missed.
            if (guidanceLinks.length === 0 && ENABLE_TAVILY_OFFICIAL_GUIDANCE) {
              guidanceLinks = pickOfficialGuidance(
                await guidanceHitsPromise,
                userContent,
                finalAnswer
              );
            }

            const guidanceTag = encodeOfficialGuidanceTag(guidanceLinks);
            if (guidanceTag) {
              guidanceCount = guidanceLinks.length;
              finalAnswer += guidanceTag;
              controller.enqueue(encoder.encode(guidanceTag));
            }
          }

          // Close the HTTP stream before slow post-stream DB work so the client
          // does not sit on an idle connection (browsers report that as Failed to fetch).
          controller.close();

          // Persist tool tag with history so reload can reconstruct toolCall
          const answerForHistory = toolMode
            ? `[[TOOL:${intent}]]\n\n${finalAnswer}`
            : finalAnswer;

          // Estimate tokens for DB
          const estimatedTokens = Math.ceil(finalAnswer.length / 4) + Math.ceil(fullSystemPrompt.length / 4);

          const shouldPersistTurn = Boolean(userId) && latestUserMessage.role === "user" && Boolean(saveToHistory);

          persistence = (async () => {
            try {
              await logAnalytics(userId, "question_asked", {
                  cache: toolMode ? "tool_intent_stream" : "direct_stream",
                  intent,
                  provider: askChat.provider,
                  model: askChat.modelId,
                  rag_enabled: ENABLE_CHAT_RAG,
                  prescribing,
                  simple_lookup: simpleLookup,
                  clinic_mode: clinicMode,
                  hard_question: hardQuestion,
                  guidance_count: guidanceCount,
                  total_tokens: estimatedTokens, 
                  style: answerStyle || 'standard',
                  device_id: deviceId,
                  sources_used: {
                      local: !!localContext,
                      academic: !!academicContext,
                      web: !!webContext
                  }
              });

              if (!shouldPersistTurn || !userId) return;

              const styleSignal = countedSignal;
              const [historyResult, memoryResult] = await Promise.allSettled([
                  supabaseService.from(HISTORY_TABLE).insert({ 
                      user_id: userId, 
                      conversation_id: conversationId, 
                      question: latestUserMessage.content, 
                      answer: answerForHistory 
                  }),
                  updateMemory(
                    userId,
                    latestUserMessage.content,
                    trustedProfile.found
                      ? { found: true, currentMemory: memoryText }
                      : { found: false },
                    {
                      previousKind: revisionTool,
                      previousExcerpt: previousDraft?.content ?? null,
                    }
                  ),
                  typeof conversationId === "string" && conversationId
                    ? saveConversationTurn(userId, conversationId, latestUserMessage.content, finalAnswer).catch((error) => {
                        console.error("[Umbil Memory] Conversation note failed:", error);
                      })
                    : Promise.resolve(),
                  styleSignal
                    ? recordStyleSignal(userId, styleSignal).catch((error) => {
                        console.error("[Umbil Memory] Correction signal failed:", error);
                      })
                    : Promise.resolve(),
              ]);

              if (historyResult.status === "rejected") {
                  console.error("[Umbil] Chat history insert failed:", historyResult.reason);
              } else if (historyResult.value.error) {
                  console.error("[Umbil] Chat history insert error:", historyResult.value.error);
              }

              // Surface memory outcomes in analytics so silent skips are diagnosable.
              const memoryOutcome = memoryResult.status === "fulfilled"
                  ? memoryResult.value
                  : { status: "failed" as const, reason: "unexpected_error" as const };

              if (memoryResult.status === "rejected") {
                  console.error("[Umbil] Memory update rejected:", memoryResult.reason);
              }

              await logAnalytics(userId, "memory_update", {
                  status: memoryOutcome.status,
                  reason: memoryOutcome.status === "saved" ? null : memoryOutcome.reason,
                  had_memory: Boolean(memoryText),
                  device_id: deviceId,
              });
            } catch (bgError) {
              console.error("[Umbil] Critical background task error:", bgError);
            }
          })();

        } catch (err: unknown) {
          console.error("Stream Error:", err);
          try {
            controller.enqueue(encoder.encode(`\n\n${GENERIC_ERROR}`));
          } catch {
            // Controller may already be closed if the client disconnected
          }
        } finally {
          try {
            controller.close();
          } catch {
            // Already closed after a successful stream
          }
          releasePostWork(persistence);
        }
      }
    });

    return new Response(stream, {
        headers: withCors({
            "Content-Type": "text/plain; charset=utf-8",
            "X-Response-Type": "DIRECT_STREAM",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        })
    });

  } catch (err: unknown) {
    console.error("[Umbil] Ask route error:", err);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500, headers: CORS_HEADERS });
  }
}