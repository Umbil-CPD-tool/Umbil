import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { messPollVoteSchema } from "@/lib/mess-room/validation";

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to vote." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messPollVoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid poll vote." }, { status: 400 });
  }

  const { post_id, option_index } = parsed.data;

  const { data: post } = await supabaseService
    .from("mess_posts")
    .select("id, poll_options, is_hidden")
    .eq("id", post_id)
    .maybeSingle();

  if (!post || post.is_hidden || !Array.isArray(post.poll_options)) {
    return NextResponse.json({ error: "Poll not found." }, { status: 404 });
  }

  if (option_index < 0 || option_index >= post.poll_options.length) {
    return NextResponse.json({ error: "Invalid poll option." }, { status: 400 });
  }

  const { error } = await supabaseService
    .from("mess_poll_votes")
    .upsert(
      {
        post_id,
        user_id: user.id,
        option_index,
      },
      { onConflict: "post_id,user_id" }
    );

  if (error) {
    console.error("[MessRoom] Poll vote failed:", error);
    return NextResponse.json({ error: "Could not record vote." }, { status: 500 });
  }

  const { data: allVotes } = await supabaseService
    .from("mess_poll_votes")
    .select("option_index")
    .eq("post_id", post_id);

  const counts = post.poll_options.map(() => 0);
  let total = 0;
  for (const row of (allVotes ?? []) as Array<{ option_index: number }>) {
    if (row.option_index >= 0 && row.option_index < counts.length) {
      counts[row.option_index] += 1;
      total += 1;
    }
  }

  return NextResponse.json({
    poll_counts: counts,
    poll_total_votes: total,
    viewer_poll_vote: option_index,
  });
}
