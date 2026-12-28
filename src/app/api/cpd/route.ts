import { NextRequest, NextResponse } from "next/server";
import { CPD_USAGE_FEATURE, FREE_CPD_LIMIT, redactClinicalIdentifiers } from "@umbil/shared";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { checkAndTrackUsage } from "@/lib/store/usage";
import { settleAccess } from "@/lib/billing/complimentary";
import { ensureStudentPro } from "@/lib/studentPro";
import { recordConversionEvent } from "@/lib/analytics/recordConversionEvent";
import { channelFromHeader } from "@/lib/analytics/conversionFunnel";
import { isTeachingFeedbackCpd } from "@/lib/cpd/teachingExemption";

export const OPTIONS = corsPreflight;

const CPD_TABLE = "cpd_entries";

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

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }

  let body: {
    question?: unknown;
    answer?: unknown;
    reflection?: unknown;
    tags?: unknown;
    duration?: unknown;
    timestamp?: unknown;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: CORS_HEADERS });
  }

  const question = redactClinicalIdentifiers(String(body.question ?? "")).trim();
  const answer = redactClinicalIdentifiers(String(body.answer ?? "")).trim();
  const reflectionRaw = typeof body.reflection === "string" ? body.reflection.trim() : "";
  if (!question && !answer && !reflectionRaw) {
    return NextResponse.json({ error: "A learning note is required." }, { status: 400, headers: CORS_HEADERS });
  }

  const tags = asStringArray(body.tags);
  const teachingExempt = isTeachingFeedbackCpd({ question, tags });
  const duration = typeof body.duration === "number" && Number.isFinite(body.duration) ? body.duration : 10;
  const timestamp =
    typeof body.timestamp === "string" && !Number.isNaN(Date.parse(body.timestamp))
      ? body.timestamp
      : new Date().toISOString();
  const reflection = reflectionRaw ? redactClinicalIdentifiers(reflectionRaw) : null;

  const settled = await settleAccess(userId);
  const access = {
    is_pro: await ensureStudentPro(userId, settled.email, settled.is_pro),
    subscription_status: settled.subscription_status,
  };

  if (!teachingExempt && !access.is_pro) {
    const isAllowed = await checkAndTrackUsage(
      userId,
      CPD_USAGE_FEATURE,
      FREE_CPD_LIMIT,
      "monthly",
      supabaseService,
      access
    );
    if (!isAllowed) {
      await recordConversionEvent({
        userId,
        eventType: "limit_reached",
        surface: "cpd",
        feature: "cpd",
        source: "cpd",
        channel: channelFromHeader(req.headers.get("x-umbil-channel")),
        limit: FREE_CPD_LIMIT,
        period: "monthly",
      });
      return NextResponse.json({ error: "LIMIT_REACHED" }, { status: 403, headers: CORS_HEADERS });
    }
  }

  const { data, error } = await supabaseService
    .from(CPD_TABLE)
    .insert({
      user_id: userId,
      timestamp,
      question: question || "Manual Entry",
      answer: answer || reflection || "",
      reflection,
      tags,
      duration,
    })
    .select()
    .single();

  if (error) {
    const message = error.message || "";
    if (message.includes("LIMIT_REACHED")) {
      return NextResponse.json({ error: "LIMIT_REACHED" }, { status: 403, headers: CORS_HEADERS });
    }
    console.error("[Umbil] CPD insert failed:", error);
    return NextResponse.json({ error: "Could not save this learning log." }, { status: 500, headers: CORS_HEADERS });
  }

  return NextResponse.json({ data }, { headers: CORS_HEADERS });
}
