import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { messReportCreateSchema } from "@/lib/mess-room/validation";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(`mess-report:${user.id}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "You have submitted several reports recently. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messReportCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report details." },
      { status: 400 }
    );
  }

  const { target_type, target_id, reason, details } = parsed.data;

  const { error } = await supabaseService.from("mess_reports").insert({
    reporter_id: user.id,
    target_type,
    target_id,
    reason,
    details,
  });

  if (error) {
    console.error("[MessRoom] Report insert failed:", error);
    return NextResponse.json({ error: "Could not submit report." }, { status: 500 });
  }

  // Clinical Safety Auto-Hide:
  // Immediately quarantine any post/comment flagged for Patient-Identifiable Information (pii)
  // OR flagged by 2+ distinct clinicians, pending Umbil admin review.
  let autoHidden = false;
  if (target_type === "post" || target_type === "comment") {
    let shouldHide = reason === "pii";
    if (!shouldHide) {
      const { data: openReports } = await supabaseService
        .from("mess_reports")
        .select("reporter_id")
        .eq("target_type", target_type)
        .eq("target_id", target_id)
        .eq("status", "open");
      const distinctReporters = new Set(
        ((openReports ?? []) as Array<{ reporter_id: string }>).map((r) => r.reporter_id)
      );
      shouldHide = distinctReporters.size >= 2;
    }

    if (shouldHide) {
      const table = target_type === "post" ? "mess_posts" : "mess_comments";
      await supabaseService
        .from(table)
        .update({ is_hidden: true, updated_at: new Date().toISOString() })
        .eq("id", target_id);
      autoHidden = true;
    }
  }

  return NextResponse.json({ submitted: true, auto_hidden: autoHidden }, { status: 201 });
}
