import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { z } from "zod";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { checkRateLimit } from "@/lib/rate-limit";
import { settleAccess } from "@/lib/billing/complimentary";
import { ensureStudentPro } from "@/lib/studentPro";
import { redactClinicalIdentifiers } from "@umbil/shared";
import {
  fallbackDataSummary,
  fallbackDraftPlan,
  fallbackPolishWording,
  fallbackReflectionQuestions,
  fallbackRefineAim,
} from "@/lib/qia/aiFallback";
import { coachRequestSchema, parseOrError, payloadExceedsLimit } from "@/lib/qia/validation";
import { compareCycles, type CycleComparison } from "@/lib/qia/stats";
import { normalizeEntry, normalizeProject } from "@/lib/qia/normalize";

export const OPTIONS = corsPreflight;

const MODEL = "zai-org/GLM-5.3-Flash";

const together = createTogetherAI({
  apiKey: process.env.TOGETHER_API_KEY,
});

const getUserId = async (req: NextRequest): Promise<string | null> => {
  try {
    const token = req.headers.get("authorization")?.split("Bearer ")[1];
    if (!token) return null;
    const { data } = await supabase.auth.getUser(token);
    return data.user?.id || null;
  } catch {
    return null;
  }
};

const extractJson = (text: string): unknown => {
  const trimmed = text.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
};

const coachJsonSchema = z.object({
  smartAim: z.string().optional(),
  measurableOutcomes: z.string().optional(),
  dataCollectionSchema: z.string().optional(),
  metricType: z.enum(["duration", "compliance", "score", "count"]).optional(),
  primaryLabel: z.string().optional(),
  unit: z.string().optional(),
  lowerIsBetter: z.boolean().optional(),
  secondaryLabel: z.string().optional(),
  suggestedIntervention: z.string().optional(),
  critique: z.string().optional(),
  suggestedRewrite: z.string().optional(),
  summary: z.string().optional(),
  questions: z.array(z.string()).optional(),
  polished: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400, headers: CORS_HEADERS });
  }

  if (payloadExceedsLimit(body)) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413, headers: CORS_HEADERS });
  }

  const parsed = parseOrError(coachRequestSchema, body);
  if (!parsed.data) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: CORS_HEADERS });
  }

  const settled = await settleAccess(userId);
  const isPro = await ensureStudentPro(userId, settled.email, settled.is_pro);
  if (!checkRateLimit(`qia-coach:${userId}`, isPro ? 40 : 15)) {
    return NextResponse.json(
      { error: "Too many QIA coach requests. Please wait and try again." },
      { status: 429, headers: CORS_HEADERS }
    );
  }

  const input = parsed.data;
  const problem = redactClinicalIdentifiers(input.problem || "");
  const smartAim = redactClinicalIdentifiers(input.smartAim || "");
  const userText = redactClinicalIdentifiers(input.userText || "");
  const title = redactClinicalIdentifiers(input.title || "");
  const roleLabel = redactClinicalIdentifiers(input.roleLabel || "");

  let comparison: CycleComparison | null = input.comparison
    ? {
        baseline: { n: input.comparison.baselineN, mean: input.comparison.baselineMean, median: input.comparison.baselineMean, min: null, max: null },
        post: { n: input.comparison.postN, mean: input.comparison.postMean, median: input.comparison.postMean, min: null, max: null },
        headlineLabel: "Mean",
        baselineHeadline: input.comparison.baselineMean,
        postHeadline: input.comparison.postMean,
        absoluteChange:
          input.comparison.baselineMean === null || input.comparison.postMean === null
            ? null
            : input.comparison.postMean - input.comparison.baselineMean,
        percentChange: input.comparison.percentChange,
        improved: null,
        sampleNote:
          input.comparison.baselineN < 10 || input.comparison.postN < 10
            ? "Sample sizes are small. Treat the change as a local observation, not a statistically significant result."
            : "Both cycles have logged cases.",
        secondary: null,
        compliance: null,
      }
    : null;

  if (input.projectId) {
    const { data: projectRow } = await supabaseService
      .from("qia_projects")
      .select("*")
      .eq("id", input.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!projectRow) {
      return NextResponse.json({ error: "QIA not found." }, { status: 404, headers: CORS_HEADERS });
    }
    const project = normalizeProject(projectRow as Record<string, unknown>);
    const { data: entryRows } = await supabaseService
      .from("qia_entries")
      .select("*")
      .eq("project_id", project.id)
      .eq("user_id", userId);
    comparison = compareCycles(
      (entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>)),
      project.metric_config
    );
  }

  const fallback = () => {
    if (input.mode === "draft_plan") {
      return { fallback: true, ...fallbackDraftPlan(problem) };
    }
    if (input.mode === "refine_aim") {
      return { fallback: true, ...fallbackRefineAim(smartAim) };
    }
    if (input.mode === "data_summary") {
      return {
        fallback: true,
        summary: fallbackDataSummary(
          comparison ?? compareCycles([], { lowerIsBetter: true }),
          input.comparison?.unit || "units"
        ),
      };
    }
    if (input.mode === "reflection_questions") {
      return {
        fallback: true,
        questions: fallbackReflectionQuestions(
          comparison ?? compareCycles([], { lowerIsBetter: true })
        ),
      };
    }
    return { fallback: true, polished: fallbackPolishWording(userText) };
  };

  if (!process.env.TOGETHER_API_KEY) {
    return NextResponse.json(fallback(), { headers: CORS_HEADERS });
  }

  const prompts: Record<typeof input.mode, { system: string; user: string }> = {
    draft_plan: {
      system:
        'You help UK doctors, nurses, pharmacists, AHPs, and healthcare students draft a Quality Improvement Activity (QIA). Return JSON only: {"smartAim":"...","metricType":"compliance|duration|score|count","primaryLabel":"short measure label under 60 chars","unit":"%|minutes|score|count","lowerIsBetter":false,"secondaryLabel":"optional 1-5 balancing measure","measurableOutcomes":"...","dataCollectionSchema":"...","suggestedIntervention":"one practical PDSA change"}. Pick compliance for yes/no audits (e.g. VTE, sepsis, safety-netting), duration for time tasks, score for 1-5 quality ratings, count for event counts. Keep each field concise and free of patient identifiers.',
      user: `Role: ${roleLabel || "clinician"}\nProblem: ${problem}`,
    },
    refine_aim: {
      system:
        'You critique a QIA SMART aim for UK healthcare staff/students. Return JSON only: {"critique":"concise 2-sentence critique","suggestedRewrite":"one clean SMART aim rewrite including measure, numeric target, sample size, and timeframe"}.',
      user: `Title: ${title}\nAim: ${smartAim}\nMetric type: ${input.metricType || "duration"}`,
    },
    data_summary: {
      system:
        "You summarise Cycle 1 vs Cycle 2 QIA numbers. Return JSON only: {\"summary\":\"...\"}. Be objective. If either sample is under 10, say the result is not statistically significant. Do not overclaim.",
      user: JSON.stringify(comparison),
    },
    reflection_questions: {
      system:
        "You coach reflection. Return JSON only: {\"questions\":[\"...\",\"...\",\"...\"]}. Give 3 or 4 questions. Do not write the reflection for the clinician.",
      user: JSON.stringify({ aim: smartAim, comparison }),
    },
    polish_wording: {
      system:
        "You only tighten wording the clinician already wrote. Return JSON only: {\"polished\":\"...\"}. Do not add new claims, numbers, or reflections they did not write.",
      user: userText,
    },
  };

  try {
    const result = await generateText({
      model: together(MODEL),
      messages: [
        { role: "system", content: prompts[input.mode].system },
        { role: "user", content: prompts[input.mode].user },
      ],
      temperature: 0.2,
      maxOutputTokens: 900,
    });
    const extracted = extractJson(result.text);
    const parsedJson = coachJsonSchema.safeParse(extracted);
    const json = parsedJson.success ? parsedJson.data : null;
    if (!json) {
      return NextResponse.json(fallback(), { headers: CORS_HEADERS });
    }

    if (input.projectId) {
      const { data: current } = await supabaseService
        .from("qia_projects")
        .select("metric_config")
        .eq("id", input.projectId)
        .eq("user_id", userId)
        .maybeSingle();
      if (current) {
        const metric =
          current.metric_config && typeof current.metric_config === "object"
            ? (current.metric_config as Record<string, unknown>)
            : {};
        await supabaseService
          .from("qia_projects")
          .update({
            metric_config: { ...metric, aiAssisted: true },
            updated_at: new Date().toISOString(),
          })
          .eq("id", input.projectId)
          .eq("user_id", userId);
      }
    }

    if (input.mode === "draft_plan") {
      const fb = fallbackDraftPlan(problem);
      const metricType = json.metricType ?? fb.metricType;
      const defaultUnit =
        metricType === "duration"
          ? "minutes"
          : metricType === "compliance"
            ? "%"
            : metricType === "score"
              ? "score"
              : "count";
      return NextResponse.json(
        {
          fallback: false,
          smartAim: String(json.smartAim || fb.smartAim),
          metricType,
          primaryLabel: String(json.primaryLabel || fb.primaryLabel).slice(0, 80),
          unit: String(json.unit || defaultUnit).slice(0, 40),
          lowerIsBetter:
            typeof json.lowerIsBetter === "boolean"
              ? json.lowerIsBetter
              : metricType === "duration" || metricType === "count",
          secondaryLabel: String(json.secondaryLabel || fb.secondaryLabel).slice(0, 80),
          measurableOutcomes: String(json.measurableOutcomes || fb.measurableOutcomes),
          dataCollectionSchema: String(json.dataCollectionSchema || fb.dataCollectionSchema),
          suggestedIntervention: String(
            json.suggestedIntervention || fb.suggestedIntervention
          ).slice(0, 400),
        },
        { headers: CORS_HEADERS }
      );
    }
    if (input.mode === "refine_aim") {
      const fb = fallbackRefineAim(smartAim);
      return NextResponse.json(
        {
          fallback: false,
          critique: String(json.critique || fb.critique),
          suggestedRewrite: String(json.suggestedRewrite || fb.suggestedRewrite),
        },
        { headers: CORS_HEADERS }
      );
    }
    if (input.mode === "data_summary") {
      return NextResponse.json(
        {
          fallback: false,
          summary: String(
            json.summary ||
              fallbackDataSummary(
                comparison ?? compareCycles([], { lowerIsBetter: true }),
                input.comparison?.unit || "units"
              )
          ),
        },
        { headers: CORS_HEADERS }
      );
    }
    if (input.mode === "reflection_questions") {
      const questions = Array.isArray(json.questions)
        ? json.questions.filter((item): item is string => typeof item === "string").slice(0, 4)
        : [];
      return NextResponse.json(
        {
          fallback: false,
          questions:
            questions.length >= 3
              ? questions
              : fallbackReflectionQuestions(
                  comparison ?? compareCycles([], { lowerIsBetter: true })
                ),
        },
        { headers: CORS_HEADERS }
      );
    }

    const polished = String(json.polished || "").trim();
    return NextResponse.json(
      { fallback: false, polished: polished || fallbackPolishWording(userText) },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("[Umbil] QIA coach error:", error);
    return NextResponse.json(fallback(), { headers: CORS_HEADERS });
  }
}
