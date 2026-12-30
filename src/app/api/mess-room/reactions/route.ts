import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { messReactionToggleSchema } from "@/lib/mess-room/validation";
import { syncHelpfulCount } from "@/lib/mess-room/server";

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to react." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messReactionToggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reaction request." }, { status: 400 });
  }

  const { target_type, target_id, kind } = parsed.data;
  if (target_type === "comment" && kind === "bookmark") {
    return NextResponse.json({ error: "Bookmarks are only available on threads." }, { status: 400 });
  }

  const targetTable = target_type === "post" ? "mess_posts" : "mess_comments";
  const { data: targetExists } = await supabaseService
    .from(targetTable)
    .select("id")
    .eq("id", target_id)
    .maybeSingle();

  if (!targetExists) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  const { data: existing } = await supabaseService
    .from("mess_reactions")
    .select("id")
    .eq("user_id", user.id)
    .eq("target_type", target_type)
    .eq("target_id", target_id)
    .eq("kind", kind)
    .maybeSingle();

  let active: boolean;
  if (existing) {
    await supabaseService.from("mess_reactions").delete().eq("id", existing.id);
    active = false;
  } else {
    const { error } = await supabaseService.from("mess_reactions").insert({
      user_id: user.id,
      target_type,
      target_id,
      kind,
    });
    if (error) {
      console.error("[MessRoom] Reaction insert failed:", error);
      return NextResponse.json({ error: "Could not save reaction." }, { status: 500 });
    }
    active = true;
  }

  if (kind === "helpful") {
    const helpfulCount = await syncHelpfulCount(target_type, target_id);
    return NextResponse.json({ active, helpful_count: helpfulCount });
  }

  return NextResponse.json({ active });
}
