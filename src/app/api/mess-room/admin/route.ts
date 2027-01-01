import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { fetchAuthorMap } from "@/lib/mess-room/server";
import { buildMessHandle, pickAvatarColor } from "@/lib/mess-room/handle";
import type { MessAdminPulse, MessAdminReportRow } from "@/lib/mess-room/types";

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = await isMessAdmin(user.id);
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  const [
    profilesCount,
    openCollabCount,
    postsTotalCount,
    posts7dCount,
    comments7dCount,
    acceptedConnsCount,
    messages7dCount,
    reportsRes,
  ] = await Promise.all([
    supabaseService.from("mess_profiles").select("user_id", { count: "exact", head: true }),
    supabaseService
      .from("mess_profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("open_to_collaborate", true),
    supabaseService
      .from("mess_posts")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", false),
    supabaseService
      .from("mess_posts")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", false)
      .gte("created_at", sevenDaysAgo),
    supabaseService
      .from("mess_comments")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", false)
      .gte("created_at", sevenDaysAgo),
    supabaseService
      .from("mess_connections")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted"),
    supabaseService
      .from("mess_messages")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
    supabaseService
      .from("mess_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const rawReports = (reportsRes.data ?? []) as Array<{
    id: string;
    reporter_id: string;
    target_type: "post" | "comment" | "profile";
    target_id: string;
    reason: string;
    details: string | null;
    status: "open" | "reviewed" | "dismissed";
    created_at: string;
  }>;

  const postIds = rawReports.filter((r) => r.target_type === "post").map((r) => r.target_id);
  const commentIds = rawReports.filter((r) => r.target_type === "comment").map((r) => r.target_id);
  const profileIds = rawReports.filter((r) => r.target_type === "profile").map((r) => r.target_id);

  const [reporterMap, postsLookup, commentsLookup, profilesLookup] = await Promise.all([
    fetchAuthorMap(rawReports.map((r) => r.reporter_id)),
    postIds.length > 0
      ? supabaseService.from("mess_posts").select("id, title, is_hidden").in("id", postIds)
      : Promise.resolve({ data: [] }),
    commentIds.length > 0
      ? supabaseService
          .from("mess_comments")
          .select("id, post_id, body, is_hidden")
          .in("id", commentIds)
      : Promise.resolve({ data: [] }),
    profileIds.length > 0
      ? supabaseService
          .from("mess_profiles")
          .select("user_id, display_name, handle")
          .in("user_id", profileIds)
      : Promise.resolve({ data: [] }),
  ]);

  const postById = new Map(
    ((postsLookup.data ?? []) as Array<{ id: string; title: string; is_hidden: boolean }>).map(
      (p) => [p.id, p]
    )
  );
  const commentById = new Map(
    (
      (commentsLookup.data ?? []) as Array<{
        id: string;
        post_id: string;
        body: string;
        is_hidden: boolean;
      }>
    ).map((c) => [c.id, c])
  );
  const profileById = new Map(
    (
      (profilesLookup.data ?? []) as Array<{
        user_id: string;
        display_name: string;
        handle: string;
      }>
    ).map((p) => [p.user_id, p])
  );

  const reports: MessAdminReportRow[] = rawReports.map((r) => {
    let targetPreview = "Deleted item";
    let targetHref: string | null = null;

    if (r.target_type === "post") {
      const p = postById.get(r.target_id);
      if (p) {
        targetPreview = `${p.is_hidden ? "[Hidden] " : ""}${p.title}`;
        targetHref = `/mess-room/thread/${p.id}`;
      }
    } else if (r.target_type === "comment") {
      const c = commentById.get(r.target_id);
      if (c) {
        targetPreview = `${c.is_hidden ? "[Hidden] " : ""}${c.body.slice(0, 120)}`;
        targetHref = `/mess-room/thread/${c.post_id}`;
      }
    } else {
      const prof = profileById.get(r.target_id);
      if (prof) {
        targetPreview = `${prof.display_name} (@${prof.handle})`;
        targetHref = `/mess-room/u/${prof.handle}`;
      }
    }

    return {
      id: r.id,
      target_type: r.target_type,
      target_id: r.target_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      created_at: r.created_at,
      reporter: reporterMap.get(r.reporter_id) ?? {
        user_id: r.reporter_id,
        handle: buildMessHandle("Clinician", r.reporter_id),
        display_name: "Umbil Clinician",
        grade: null,
        specialty: null,
        workplace_setting: null,
        nation: null,
        institution: null,
        open_to_collaborate: false,
        verified_badge: null,
        avatar_color: pickAvatarColor(r.reporter_id),
        avatar_url: null,
      },
      target_preview: targetPreview,
      target_href: targetHref,
    };
  });

  const pulse: MessAdminPulse = {
    total_profiles: profilesCount.count ?? 0,
    open_to_collaborate: openCollabCount.count ?? 0,
    posts_total: postsTotalCount.count ?? 0,
    posts_7d: posts7dCount.count ?? 0,
    comments_7d: comments7dCount.count ?? 0,
    accepted_connections: acceptedConnsCount.count ?? 0,
    messages_7d: messages7dCount.count ?? 0,
    open_reports: rawReports.filter((r) => r.status === "open").length,
  };

  return NextResponse.json({ pulse, reports });
}

export async function PATCH(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = await isMessAdmin(user.id);
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  let body: { report_id?: unknown; action?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const reportId = typeof body.report_id === "string" ? body.report_id : "";
  const action = typeof body.action === "string" ? body.action : "";
  if (
    !reportId ||
    !["hide_and_resolve", "restore_and_dismiss", "dismiss", "mark_reviewed"].includes(action)
  ) {
    return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
  }

  const { data: report } = await supabaseService
    .from("mess_reports")
    .select("id, target_type, target_id")
    .eq("id", reportId)
    .maybeSingle();

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (action === "hide_and_resolve") {
    if (report.target_type === "post") {
      await supabaseService
        .from("mess_posts")
        .update({ is_hidden: true, updated_at: new Date().toISOString() })
        .eq("id", report.target_id);
    } else if (report.target_type === "comment") {
      await supabaseService
        .from("mess_comments")
        .update({ is_hidden: true, updated_at: new Date().toISOString() })
        .eq("id", report.target_id);
    }
  } else if (action === "restore_and_dismiss") {
    if (report.target_type === "post") {
      await supabaseService
        .from("mess_posts")
        .update({ is_hidden: false, updated_at: new Date().toISOString() })
        .eq("id", report.target_id);
    } else if (report.target_type === "comment") {
      await supabaseService
        .from("mess_comments")
        .update({ is_hidden: false, updated_at: new Date().toISOString() })
        .eq("id", report.target_id);
    }
  }

  const nextStatus =
    action === "dismiss" || action === "restore_and_dismiss" ? "dismissed" : "reviewed";
  await supabaseService
    .from("mess_reports")
    .update({ status: nextStatus })
    .eq("id", reportId);

  return NextResponse.json({ ok: true, status: nextStatus });
}
