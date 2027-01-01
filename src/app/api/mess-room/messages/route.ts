import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { messMessageCreateSchema } from "@/lib/mess-room/validation";
import type { MessMessage } from "@/lib/mess-room/types";

const verifyAcceptedConnection = async (connectionId: string, userId: string) => {
  const { data } = await supabaseService
    .from("mess_connections")
    .select("id, requester_id, recipient_id, status")
    .eq("id", connectionId)
    .maybeSingle();

  if (!data) return { ok: false as const, status: 404, error: "Connection not found." };
  if (data.requester_id !== userId && data.recipient_id !== userId) {
    return { ok: false as const, status: 403, error: "Forbidden" };
  }
  if (data.status !== "accepted") {
    return {
      ok: false as const,
      status: 403,
      error: "You can only message clinicians after a connection is accepted.",
    };
  }
  return { ok: true as const, connection: data };
};

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const connectionId = req.nextUrl.searchParams.get("connection_id")?.trim();
  if (!connectionId) {
    return NextResponse.json({ error: "connection_id is required." }, { status: 400 });
  }

  const check = await verifyAcceptedConnection(connectionId, user.id);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const { data, error } = await supabaseService
    .from("mess_messages")
    .select("*")
    .eq("connection_id", connectionId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    console.error("[MessRoom] List messages failed:", error);
    return NextResponse.json({ error: "Could not load messages." }, { status: 500 });
  }

  return NextResponse.json({ messages: (data ?? []) as MessMessage[] });
}

export async function POST(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!checkRateLimit(`mess-msg:${user.id}`, 40, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Message rate limit reached. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messMessageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message." },
      { status: 400 }
    );
  }

  const check = await verifyAcceptedConnection(parsed.data.connection_id, user.id);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const { data: created, error } = await supabaseService
    .from("mess_messages")
    .insert({
      connection_id: parsed.data.connection_id,
      sender_id: user.id,
      body: parsed.data.body,
    })
    .select("*")
    .single();

  if (error || !created) {
    console.error("[MessRoom] Send message failed:", error);
    return NextResponse.json({ error: "Could not send message." }, { status: 500 });
  }

  await supabaseService
    .from("mess_connections")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", parsed.data.connection_id);

  return NextResponse.json({ message: created as MessMessage }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { connection_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const connectionId = typeof body.connection_id === "string" ? body.connection_id.trim() : "";
  if (!connectionId) {
    return NextResponse.json({ error: "connection_id is required." }, { status: 400 });
  }

  const check = await verifyAcceptedConnection(connectionId, user.id);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  await supabaseService
    .from("mess_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("connection_id", connectionId)
    .neq("sender_id", user.id)
    .is("read_at", null);

  return NextResponse.json({ ok: true });
}
