import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { messCommentCreateSchema } from "@/lib/mess-room/validation";
import { fetchAuthorMap, syncPostReplyCount } from "@/lib/mess-room/server";
import { buildMessHandle, pickAvatarColor } from "@/lib/mess-room/handle";
import type { MessComment, MessCommentWithAuthor } from "@/lib/mess-room/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to reply." }, { status: 401 });
  }

  if (!checkRateLimit(`mess-comment:${user.id}`, 25, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "You're replying very quickly. Please pause a moment before posting again." },
      { status: 429 }
    );
  }

  const { id: postId } = await context.params;

  const [{ data: profile }, { data: post }] = await Promise.all([
    supabaseService
      .from("mess_profiles")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabaseService
      .from("mess_posts")
      .select("id, is_hidden")
      .eq("id", postId)
      .maybeSingle(),
  ]);

  if (!profile) {
    return NextResponse.json(
      { error: "Please complete your Mess Profile before replying." },
      { status: 400 }
    );
  }

  if (!post || post.is_hidden) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messCommentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reply." },
      { status: 400 }
    );
  }

  let resolvedParentId = parsed.data.parent_comment_id;
  if (resolvedParentId) {
    const { data: parentRow } = await supabaseService
      .from("mess_comments")
      .select("id, post_id, parent_comment_id")
      .eq("id", resolvedParentId)
      .maybeSingle();

    if (!parentRow || parentRow.post_id !== postId) {
      return NextResponse.json({ error: "Parent reply not found." }, { status: 400 });
    }
    // Enforce max 1-level nesting by attaching replies-to-replies under the top-level parent
    if (parentRow.parent_comment_id) {
      resolvedParentId = parentRow.parent_comment_id;
    }
  }

  const { data: inserted, error } = await supabaseService
    .from("mess_comments")
    .insert({
      post_id: postId,
      author_id: user.id,
      parent_comment_id: resolvedParentId,
      body: parsed.data.body,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    console.error("[MessRoom] Comment insert failed:", error);
    return NextResponse.json({ error: "Could not post your reply." }, { status: 500 });
  }

  const [replyCount, authorMap, admin] = await Promise.all([
    syncPostReplyCount(postId),
    fetchAuthorMap([user.id]),
    isMessAdmin(user.id),
  ]);

  const raw = inserted as MessComment;
  const comment: MessCommentWithAuthor = {
    ...raw,
    author: authorMap.get(user.id) ?? {
      user_id: user.id,
      handle: buildMessHandle("Clinician", user.id),
      display_name: "Umbil Clinician",
      grade: null,
      specialty: null,
      workplace_setting: null,
      nation: null,
      institution: null,
      open_to_collaborate: false,
      verified_badge: null,
      avatar_color: pickAvatarColor(user.id),
      avatar_url: null,
    },
    viewer_has_helpful: false,
    can_delete: true || admin,
    replies: [],
  };

  return NextResponse.json({ comment, reply_count: replyCount }, { status: 201 });
}
