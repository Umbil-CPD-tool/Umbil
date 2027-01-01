import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { fetchAuthorMap } from "@/lib/mess-room/server";
import { buildMessHandle, pickAvatarColor } from "@/lib/mess-room/handle";
import type { MessActivityItem, MessAuthorSummary } from "@/lib/mess-room/types";

const fallbackActor = (id: string): MessAuthorSummary => ({
  user_id: id,
  handle: buildMessHandle("Clinician", id),
  display_name: "Umbil Clinician",
  grade: null,
  specialty: null,
  workplace_setting: null,
  nation: null,
  institution: null,
  open_to_collaborate: false,
  verified_badge: null,
  avatar_color: pickAvatarColor(id),
  avatar_url: null,
});

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: myPosts }, { data: myConns }] = await Promise.all([
    supabaseService
      .from("mess_posts")
      .select("id, title")
      .eq("author_id", user.id)
      .eq("is_hidden", false)
      .limit(50),
    supabaseService
      .from("mess_connections")
      .select("id, requester_id, recipient_id, status, note, created_at")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
  ]);

  const postMap = new Map<string, string>(
    ((myPosts ?? []) as Array<{ id: string; title: string }>).map((p) => [p.id, p.title])
  );
  const myPostIds = Array.from(postMap.keys());
  const connRows = (myConns ?? []) as Array<{
    id: string;
    requester_id: string;
    recipient_id: string;
    status: string;
    note: string | null;
    created_at: string;
  }>;

  const acceptedConnIds = connRows.filter((c) => c.status === "accepted").map((c) => c.id);

  const [repliesRes, helpfulsRes, unreadMsgsRes] = await Promise.all([
    myPostIds.length > 0
      ? supabaseService
          .from("mess_comments")
          .select("id, post_id, author_id, body, created_at")
          .in("post_id", myPostIds)
          .neq("author_id", user.id)
          .eq("is_hidden", false)
          .order("created_at", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [] }),
    myPostIds.length > 0
      ? supabaseService
          .from("mess_reactions")
          .select("id, target_id, user_id, created_at")
          .eq("target_type", "post")
          .eq("kind", "helpful")
          .in("target_id", myPostIds)
          .neq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
    acceptedConnIds.length > 0
      ? supabaseService
          .from("mess_messages")
          .select("id, connection_id, sender_id, body, created_at")
          .in("connection_id", acceptedConnIds)
          .neq("sender_id", user.id)
          .is("read_at", null)
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
  ]);

  const incomingReqs = connRows.filter(
    (c) => c.status === "pending" && c.recipient_id === user.id
  );

  const replies = (repliesRes.data ?? []) as Array<{
    id: string;
    post_id: string;
    author_id: string;
    body: string;
    created_at: string;
  }>;
  const helpfuls = (helpfulsRes.data ?? []) as Array<{
    id: string;
    target_id: string;
    user_id: string;
    created_at: string;
  }>;
  const unreadMsgs = (unreadMsgsRes.data ?? []) as Array<{
    id: string;
    connection_id: string;
    sender_id: string;
    body: string;
    created_at: string;
  }>;

  const actorIds = [
    ...replies.map((r) => r.author_id),
    ...helpfuls.map((h) => h.user_id),
    ...incomingReqs.map((c) => c.requester_id),
    ...unreadMsgs.map((m) => m.sender_id),
  ];

  const actorMap = await fetchAuthorMap(actorIds);
  const items: MessActivityItem[] = [];

  for (const r of replies) {
    items.push({
      id: `reply-${r.id}`,
      type: "reply",
      created_at: r.created_at,
      actor: actorMap.get(r.author_id) ?? fallbackActor(r.author_id),
      title: `replied to "${postMap.get(r.post_id) ?? "your thread"}"`,
      preview: r.body.slice(0, 110),
      href: `/mess-room/thread/${r.post_id}`,
    });
  }

  for (const h of helpfuls) {
    items.push({
      id: `helpful-${h.id}`,
      type: "helpful",
      created_at: h.created_at,
      actor: actorMap.get(h.user_id) ?? fallbackActor(h.user_id),
      title: `found "${postMap.get(h.target_id) ?? "your thread"}" helpful`,
      preview: null,
      href: `/mess-room/thread/${h.target_id}`,
    });
  }

  for (const c of incomingReqs) {
    items.push({
      id: `conn-${c.id}`,
      type: "connection_request",
      created_at: c.created_at,
      actor: actorMap.get(c.requester_id) ?? fallbackActor(c.requester_id),
      title: "sent you a connection request",
      preview: c.note,
      href: "/mess-room?tab=connections",
    });
  }

  for (const m of unreadMsgs) {
    items.push({
      id: `msg-${m.id}`,
      type: "message",
      created_at: m.created_at,
      actor: actorMap.get(m.sender_id) ?? fallbackActor(m.sender_id),
      title: "sent you a message",
      preview: m.body.slice(0, 110),
      href: `/mess-room?tab=connections&c=${m.connection_id}`,
    });
  }

  items.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return NextResponse.json({ items: items.slice(0, 20) });
}
