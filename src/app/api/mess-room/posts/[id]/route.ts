import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { messPostUpdateSchema } from "@/lib/mess-room/validation";
import { hydrateCommentsTree, hydratePosts } from "@/lib/mess-room/server";
import type { MessComment, MessPost } from "@/lib/mess-room/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to view this thread." }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = await isMessAdmin(user.id);

  const { data: postRow, error } = await supabaseService
    .from("mess_posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !postRow) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  if (postRow.is_hidden && postRow.author_id !== user.id && !admin) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  const { data: commentRows } = await supabaseService
    .from("mess_comments")
    .select("*")
    .eq("post_id", id)
    .eq("is_hidden", false)
    .order("created_at", { ascending: true });

  const [[post], comments] = await Promise.all([
    hydratePosts([postRow as MessPost], user.id, admin),
    hydrateCommentsTree((commentRows ?? []) as MessComment[], user.id, admin),
  ]);

  return NextResponse.json({ post, comments });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = await isMessAdmin(user.id);

  const { data: existing } = await supabaseService
    .from("mess_posts")
    .select("id, author_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  if (existing.author_id !== user.id && !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messPostUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.body !== undefined) patch.body = parsed.data.body;
  if (parsed.data.collab_status !== undefined) patch.collab_status = parsed.data.collab_status;
  if (admin && parsed.data.is_pinned !== undefined) patch.is_pinned = parsed.data.is_pinned;
  if (admin && parsed.data.is_hidden !== undefined) patch.is_hidden = parsed.data.is_hidden;

  const { data: updated, error } = await supabaseService
    .from("mess_posts")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    console.error("[MessRoom] Update post failed:", error);
    return NextResponse.json({ error: "Could not update this thread." }, { status: 500 });
  }

  const [post] = await hydratePosts([updated as MessPost], user.id, admin);
  return NextResponse.json({ post });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = await isMessAdmin(user.id);

  const { data: existing } = await supabaseService
    .from("mess_posts")
    .select("id, author_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  if (existing.author_id !== user.id && !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error } = await supabaseService.from("mess_posts").delete().eq("id", id);
  if (error) {
    console.error("[MessRoom] Delete post failed:", error);
    return NextResponse.json({ error: "Could not delete this thread." }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
