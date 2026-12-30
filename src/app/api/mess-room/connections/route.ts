import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { messConnectionCreateSchema } from "@/lib/mess-room/validation";
import { fetchAuthorMap, getMessSummaryCounts } from "@/lib/mess-room/server";
import { buildMessHandle, pickAvatarColor } from "@/lib/mess-room/handle";
import type { MessConnectionRecord, MessConnectionWithPeer } from "@/lib/mess-room/types";

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to view connections." }, { status: 401 });
  }

  const { data: rows, error } = await supabaseService
    .from("mess_connections")
    .select("*")
    .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .neq("status", "declined")
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("[MessRoom] List connections failed:", error);
    return NextResponse.json({ error: "Could not load connections." }, { status: 500 });
  }

  const records = (rows ?? []) as MessConnectionRecord[];
  const peerIds = records.map((c) => (c.requester_id === user.id ? c.recipient_id : c.requester_id));
  const acceptedIds = records.filter((c) => c.status === "accepted").map((c) => c.id);

  const [authorMap, summary, messagesRes] = await Promise.all([
    fetchAuthorMap(peerIds),
    getMessSummaryCounts(user.id),
    acceptedIds.length > 0
      ? supabaseService
          .from("mess_messages")
          .select("connection_id, sender_id, body, read_at, created_at")
          .in("connection_id", acceptedIds)
          .order("created_at", { ascending: false })
          .limit(300)
      : Promise.resolve({ data: [] }),
  ]);

  const unreadByConn = new Map<string, number>();
  const lastMsgByConn = new Map<string, { body: string; created_at: string }>();

  for (const m of (messagesRes.data ?? []) as Array<{
    connection_id: string;
    sender_id: string;
    body: string;
    read_at: string | null;
    created_at: string;
  }>) {
    if (!lastMsgByConn.has(m.connection_id)) {
      lastMsgByConn.set(m.connection_id, { body: m.body, created_at: m.created_at });
    }
    if (m.sender_id !== user.id && !m.read_at) {
      unreadByConn.set(m.connection_id, (unreadByConn.get(m.connection_id) ?? 0) + 1);
    }
  }

  const connections: MessConnectionWithPeer[] = records.map((rec) => {
    const peerId = rec.requester_id === user.id ? rec.recipient_id : rec.requester_id;
    const last = lastMsgByConn.get(rec.id);
    return {
      ...rec,
      direction: rec.requester_id === user.id ? "outgoing" : "incoming",
      peer: authorMap.get(peerId) ?? {
        user_id: peerId,
        handle: buildMessHandle("Clinician", peerId),
        display_name: "Umbil Clinician",
        grade: null,
        specialty: null,
        workplace_setting: null,
        nation: null,
        institution: null,
        open_to_collaborate: false,
        verified_badge: null,
        avatar_color: pickAvatarColor(peerId),
        avatar_url: null,
      },
      unread_count: unreadByConn.get(rec.id) ?? 0,
      last_message_preview: last?.body ?? null,
      last_message_at: last?.created_at ?? null,
    };
  });

  return NextResponse.json({ connections, summary });
}

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to connect." }, { status: 401 });
  }

  if (!checkRateLimit(`mess-connect:${user.id}`, 20, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many connection requests right now. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messConnectionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid connection request." },
      { status: 400 }
    );
  }

  const { recipient_id, note } = parsed.data;
  if (recipient_id === user.id) {
    return NextResponse.json({ error: "You cannot connect with yourself." }, { status: 400 });
  }

  const [{ data: myProfile }, { data: peerProfile }] = await Promise.all([
    supabaseService
      .from("mess_profiles")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabaseService
      .from("mess_profiles")
      .select("user_id")
      .eq("user_id", recipient_id)
      .maybeSingle(),
  ]);

  if (!myProfile) {
    return NextResponse.json(
      { error: "Please complete your Mess Profile before connecting." },
      { status: 400 }
    );
  }
  if (!peerProfile) {
    return NextResponse.json({ error: "Clinician not found in the Mess Room." }, { status: 404 });
  }

  // Check if a connection row already exists in either direction
  const { data: existing } = await supabaseService
    .from("mess_connections")
    .select("*")
    .or(
      `and(requester_id.eq.${user.id},recipient_id.eq.${recipient_id}),and(requester_id.eq.${recipient_id},recipient_id.eq.${user.id})`
    )
    .maybeSingle();

  if (existing) {
    if (existing.status === "accepted") {
      return NextResponse.json({ connection: existing });
    }
    if (existing.status === "pending" && existing.requester_id === recipient_id) {
      // Mutual interest: auto-accept!
      const { data: accepted, error } = await supabaseService
        .from("mess_connections")
        .update({ status: "accepted", updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ error: "Could not accept connection." }, { status: 500 });
      }
      return NextResponse.json({ connection: accepted });
    }
    if (existing.status === "declined") {
      const { data: reopened, error } = await supabaseService
        .from("mess_connections")
        .update({
          requester_id: user.id,
          recipient_id,
          status: "pending",
          note,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ error: "Could not send connection request." }, { status: 500 });
      }
      return NextResponse.json({ connection: reopened }, { status: 201 });
    }
    return NextResponse.json({ connection: existing });
  }

  const { data: created, error } = await supabaseService
    .from("mess_connections")
    .insert({
      requester_id: user.id,
      recipient_id,
      status: "pending",
      note,
    })
    .select("*")
    .single();

  if (error || !created) {
    console.error("[MessRoom] Connection request failed:", error);
    return NextResponse.json({ error: "Could not send connection request." }, { status: 500 });
  }

  return NextResponse.json({ connection: created }, { status: 201 });
}
