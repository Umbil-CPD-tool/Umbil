import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser, isMessAdmin } from "@/lib/mess-room/auth";
import { syncPostReplyCount } from "@/lib/mess-room/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = await isMessAdmin(user.id);

  const { data: existing } = await supabaseService
    .from("mess_comments")
    .select("id, post_id, author_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Reply not found." }, { status: 404 });
  }

  if (existing.author_id !== user.id && !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error } = await supabaseService.from("mess_comments").delete().eq("id", id);
  if (error) {
    console.error("[MessRoom] Delete comment failed:", error);
    return NextResponse.json({ error: "Could not delete reply." }, { status: 500 });
  }

  const replyCount = await syncPostReplyCount(existing.post_id);
  return NextResponse.json({ deleted: true, reply_count: replyCount });
}
