import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { settleAccess } from "@/lib/billing/complimentary";
import { hasUnlimitedAccess } from "@/lib/store/usage";
import { bucketsFromRows } from "@/lib/usage/questionPool";
import { CPD_USAGE_FEATURE, QUESTION_USAGE_FEATURES, TOOL_USAGE_FEATURE } from "@umbil/shared";

export const OPTIONS = corsPreflight;

const endsLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.split("Bearer ")[1];
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }

  const { data: auth } = await supabase.auth.getUser(token);
  const userId = auth.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }

  // Access settle already loads the profile fields we need for the unlimited flag.
  const [settled, usageResult] = await Promise.all([
    settleAccess(userId),
    supabaseService
      .from("usage_tracking")
      .select("feature, usage_count, last_reset_date")
      .eq("user_id", userId)
      .in("feature", [...QUESTION_USAGE_FEATURES, TOOL_USAGE_FEATURE, CPD_USAGE_FEATURE]),
  ]);

  const access = {
    is_pro: settled.is_pro,
    subscription_status: settled.subscription_status,
  };
  const billed =
    settled.subscription_status === "active" || settled.subscription_status === "trialing";
  const buckets = bucketsFromRows(usageResult.data ?? []);

  return NextResponse.json(
    {
      unlimited: hasUnlimitedAccess(access),
      ...buckets,
      transition: settled.notice && !billed
        ? {
            offer: settled.notice.offer,
            accessUntil: settled.notice.access_until,
            endsLabel: endsLabel(settled.notice.access_until),
          }
        : null,
    },
    { headers: CORS_HEADERS }
  );
}
