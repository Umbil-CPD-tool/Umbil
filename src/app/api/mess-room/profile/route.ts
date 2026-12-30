import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { messProfileUpsertSchema } from "@/lib/mess-room/validation";
import { buildMessHandle, pickAvatarColor } from "@/lib/mess-room/handle";
import { resolveVerifiedBadge } from "@/lib/mess-room/badge";
import {
  buildBootstrapFromUmbilProfile,
  getMessSummaryCounts,
  hydratePosts,
} from "@/lib/mess-room/server";
import type { MessPost, MessProfile } from "@/lib/mess-room/types";

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to access the Mess Room." }, { status: 401 });
  }

  const handle = req.nextUrl.searchParams.get("handle")?.trim().toLowerCase();

  if (handle) {
    const { data: targetProfile, error } = await supabaseService
      .from("mess_profiles")
      .select("*")
      .ilike("handle", handle)
      .maybeSingle();

    if (error || !targetProfile) {
      return NextResponse.json({ error: "Clinician profile not found." }, { status: 404 });
    }

    const viewerIsAdmin = await isMessAdmin(user.id);
    const { data: rawPosts } = await supabaseService
      .from("mess_posts")
      .select("*")
      .eq("author_id", targetProfile.user_id)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(20);

    const [posts, { count: postCount }, { count: connCount }] = await Promise.all([
      hydratePosts((rawPosts ?? []) as MessPost[], user.id, viewerIsAdmin),
      supabaseService
        .from("mess_posts")
        .select("id", { count: "exact", head: true })
        .eq("author_id", targetProfile.user_id)
        .eq("is_hidden", false),
      supabaseService
        .from("mess_connections")
        .select("id", { count: "exact", head: true })
        .eq("status", "accepted")
        .or(`requester_id.eq.${targetProfile.user_id},recipient_id.eq.${targetProfile.user_id}`),
    ]);

    const helpfulReceived = ((rawPosts ?? []) as MessPost[]).reduce(
      (sum, p) => sum + (p.helpful_count ?? 0),
      0
    );

    const stats = {
      post_count: postCount ?? posts.length,
      helpful_received: helpfulReceived,
      connection_count: connCount ?? 0,
    };

    let connection: {
      status: "self" | "none" | "pending_outgoing" | "pending_incoming" | "accepted";
      connection_id: string | null;
    } = { status: "none", connection_id: null };

    if (targetProfile.user_id === user.id) {
      connection = { status: "self", connection_id: null };
    } else {
      const { data: conn } = await supabaseService
        .from("mess_connections")
        .select("id, requester_id, recipient_id, status")
        .or(
          `and(requester_id.eq.${user.id},recipient_id.eq.${targetProfile.user_id}),and(requester_id.eq.${targetProfile.user_id},recipient_id.eq.${user.id})`
        )
        .maybeSingle();

      if (conn) {
        if (conn.status === "accepted") {
          connection = { status: "accepted", connection_id: conn.id };
        } else if (conn.status === "pending") {
          connection = {
            status: conn.requester_id === user.id ? "pending_outgoing" : "pending_incoming",
            connection_id: conn.id,
          };
        }
      }
    }

    return NextResponse.json({
      profile: targetProfile as MessProfile,
      posts,
      connection,
      stats,
    });
  }

  const [{ data: existing }, bootstrap, admin, summary] = await Promise.all([
    supabaseService
      .from("mess_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    buildBootstrapFromUmbilProfile(user.id, user.email),
    isMessAdmin(user.id),
    getMessSummaryCounts(user.id),
  ]);

  let openReportsCount = 0;
  if (admin) {
    const { count } = await supabaseService
      .from("mess_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open");
    openReportsCount = count ?? 0;
  }

  return NextResponse.json({
    profile: (existing as MessProfile | null) ?? null,
    bootstrap,
    isAdmin: admin,
    summary,
    openReportsCount,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to save your Mess Profile." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messProfileUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile details." },
      { status: 400 }
    );
  }

  const [{ data: existing }, { data: umbilProfile }] = await Promise.all([
    supabaseService
      .from("mess_profiles")
      .select("handle, avatar_color, avatar_url, charter_accepted_at")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabaseService
      .from("profiles")
      .select("email, academic_email")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const input = parsed.data;
  const candidateHandle =
    input.handle ??
    existing?.handle ??
    buildMessHandle(input.display_name, user.id);

  // Ensure handle uniqueness across other users
  const { data: handleConflict } = await supabaseService
    .from("mess_profiles")
    .select("user_id")
    .ilike("handle", candidateHandle)
    .neq("user_id", user.id)
    .maybeSingle();

  if (handleConflict) {
    return NextResponse.json(
      { error: "That handle is already taken. Please choose another." },
      { status: 409 }
    );
  }

  const verifiedBadge = resolveVerifiedBadge(
    umbilProfile?.email ?? user.email,
    umbilProfile?.academic_email
  );

  const payload = {
    user_id: user.id,
    handle: candidateHandle,
    display_name: input.display_name,
    grade: input.grade,
    specialty: input.specialty,
    workplace_setting: input.workplace_setting,
    nation: input.nation,
    institution: input.institution,
    bio: input.bio,
    interests: input.interests,
    open_to_collaborate: input.open_to_collaborate,
    collaboration_areas: input.collaboration_areas,
    orcid_url: input.orcid_url,
    scholar_url: input.scholar_url,
    verified_badge: verifiedBadge,
    avatar_color: input.avatar_color ?? existing?.avatar_color ?? pickAvatarColor(user.id),
    avatar_url: input.avatar_url !== undefined ? input.avatar_url : (existing?.avatar_url ?? null),
    charter_accepted_at:
      existing?.charter_accepted_at ??
      (input.accept_charter ? new Date().toISOString() : null),
    updated_at: new Date().toISOString(),
  };

  const { data: saved, error } = await supabaseService
    .from("mess_profiles")
    .upsert(payload, { onConflict: "user_id" })
    .select("*")
    .single();

  if (error) {
    console.error("[MessRoom] Profile upsert failed:", error);
    return NextResponse.json({ error: "Could not save your Mess Profile." }, { status: 500 });
  }

  return NextResponse.json({ profile: saved as MessProfile });
}
