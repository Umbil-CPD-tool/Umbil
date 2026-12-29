import { NextRequest } from "next/server";
import { FREE_TOOL_LIMIT, TOOL_USAGE_FEATURE } from "@umbil/shared";
import { checkAndTrackUsage } from "@/lib/store/usage";
import { recordConversionEvent } from "@/lib/analytics/recordConversionEvent";
import { channelFromHeader } from "@/lib/analytics/conversionFunnel";
import { ensureStudentPro } from "@/lib/studentPro";
import { settleAccess } from "@/lib/billing/complimentary";
import { supabaseService } from "@/lib/supabaseService";

export const CLINICAL_TOOL_FEATURE_LABEL = "clinical tools";
export { shouldChargeAskToolGeneration } from "./askToolCharge";

export type ToolQuotaResult =
  | { allowed: true }
  | { allowed: false; status: 403; error: "LIMIT_REACHED"; feature: string };

export const enforceClinicalToolQuota = async (
  userId: string | null,
  req: NextRequest,
  source: "tools" | "ask"
): Promise<ToolQuotaResult> => {
  if (!userId) {
    await recordConversionEvent({
      userId: null,
      eventType: "limit_reached",
      surface: "tool",
      feature: "tools",
      source,
      channel: channelFromHeader(req.headers.get("x-umbil-channel")),
      limit: 0,
      period: "monthly",
    });
    return {
      allowed: false,
      status: 403,
      error: "LIMIT_REACHED",
      feature: CLINICAL_TOOL_FEATURE_LABEL,
    };
  }

  const settled = await settleAccess(userId);
  const access = {
    is_pro: await ensureStudentPro(userId, settled.email, settled.is_pro),
    subscription_status: settled.subscription_status,
  };

  if (access.is_pro) return { allowed: true };

  const isAllowed = await checkAndTrackUsage(
    userId,
    TOOL_USAGE_FEATURE,
    FREE_TOOL_LIMIT,
    "monthly",
    supabaseService,
    access
  );

  if (isAllowed) return { allowed: true };

  await recordConversionEvent({
    userId,
    eventType: "limit_reached",
    surface: "tool",
    feature: "tools",
    source,
    channel: channelFromHeader(req.headers.get("x-umbil-channel")),
    limit: FREE_TOOL_LIMIT,
    period: "monthly",
  });

  return {
    allowed: false,
    status: 403,
    error: "LIMIT_REACHED",
    feature: CLINICAL_TOOL_FEATURE_LABEL,
  };
};
