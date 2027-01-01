import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { messPostCreateSchema } from "@/lib/mess-room/validation";
import { hydratePosts } from "@/lib/mess-room/server";
import type { MessPost } from "@/lib/mess-room/types";

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to read Mess Room threads." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const channel = sp.get("channel")?.trim();
  const postType = sp.get("post_type")?.trim();
  const sort = sp.get("sort")?.trim() || "recent";
  const savedOnly = sp.get("saved") === "1";
  const search = sp.get("q")?.trim().toLowerCase() || "";
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || 30)));

  let filterPostIds: string[] | null = null;
  if (savedOnly) {
    const { data: bookmarks } = await supabaseService
      .from("mess_reactions")
      .select("target_id")
      .eq("user_id", user.id)
      .eq("target_type", "post")
      .eq("kind", "bookmark");
    filterPostIds = ((bookmarks ?? []) as Array<{ target_id: string }>).map((b) => b.target_id);
    if (filterPostIds.length === 0) {
      return NextResponse.json({ posts: [] });
    }
  }

  let connectionAuthorIds: string[] | null = null;
  if (sort === "connections") {
    const { data: conns } = await supabaseService
      .from("mess_connections")
      .select("requester_id, recipient_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`);

    const peerIds = new Set<string>([user.id]);
    for (const c of (conns ?? []) as Array<{ requester_id: string; recipient_id: string }>) {
      peerIds.add(c.requester_id === user.id ? c.recipient_id : c.requester_id);
    }
    connectionAuthorIds = Array.from(peerIds);
  }

  let query = supabaseService
    .from("mess_posts")
    .select("*")
    .eq("is_hidden", false);

  if (channel && channel !== "all") {
    query = query.eq("channel", channel);
  }
  if (postType && postType !== "all") {
    query = query.eq("post_type", postType);
  }
  if (filterPostIds) {
    query = query.in("id", filterPostIds);
  }
  if (connectionAuthorIds) {
    query = query.in("author_id", connectionAuthorIds);
  }

  if (sort === "helpful") {
    query = query
      .order("is_pinned", { ascending: false })
      .order("helpful_count", { ascending: false })
      .order("created_at", { ascending: false });
  } else {
    query = query
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });
  }

  const { data, error } = await query.limit(search ? 100 : limit);
  if (error) {
    console.error("[MessRoom] List posts failed:", error);
    return NextResponse.json({ error: "Could not load Mess Room discussions." }, { status: 500 });
  }

  let rows = (data ?? []) as MessPost[];
  if (search) {
    rows = rows.filter((post) => {
      const haystack = [
        post.title,
        post.body,
        post.paper_title,
        post.paper_journal,
        post.paper_takeaway,
        ...(post.tags ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(search);
    });
    rows = rows.slice(0, limit);
  }

  const admin = await isMessAdmin(user.id);
  const posts = await hydratePosts(rows, user.id, admin);
  return NextResponse.json({ posts });
}

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to post in the Mess Room." }, { status: 401 });
  }

  if (!checkRateLimit(`mess-post:${user.id}`, 8, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "You've posted several threads recently. Please wait a few minutes before posting again." },
      { status: 429 }
    );
  }

  const { data: messProfile } = await supabaseService
    .from("mess_profiles")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!messProfile) {
    return NextResponse.json(
      { error: "Please set up your Mess Room profile before posting." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messPostCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check your post details." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const { data: created, error } = await supabaseService
    .from("mess_posts")
    .insert({
      author_id: user.id,
      post_type: input.post_type,
      channel: input.channel,
      title: input.title,
      body: input.body,
      paper_url: input.post_type === "journal_club" ? input.paper_url : null,
      paper_title: input.post_type === "journal_club" ? input.paper_title : null,
      paper_journal: input.post_type === "journal_club" ? input.paper_journal : null,
      paper_year: input.post_type === "journal_club" ? input.paper_year : null,
      paper_takeaway: input.post_type === "journal_club" ? input.paper_takeaway : null,
      collab_type: input.post_type === "collaboration" ? input.collab_type : null,
      collab_commitment: input.post_type === "collaboration" ? input.collab_commitment : null,
      collab_status: "open",
      poll_options: input.poll_options,
      tags: input.tags,
    })
    .select("*")
    .single();

  if (error || !created) {
    console.error("[MessRoom] Create post failed:", error);
    return NextResponse.json({ error: "Could not publish your post." }, { status: 500 });
  }

  const admin = await isMessAdmin(user.id);
  const [hydrated] = await hydratePosts([created as MessPost], user.id, admin);
  return NextResponse.json({ post: hydrated }, { status: 201 });
}
