import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import { messConnectionRespondSchema } from "@/lib/mess-room/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = messConnectionRespondSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const { data: existing } = await supabaseService
    .from("mess_connections")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Connection request not found." }, { status: 404 });
  }

  // Only the recipient can accept or decline a pending request
  if (existing.recipient_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const nextStatus = parsed.data.action === "accept" ? "accepted" : "declined";
  const { data: updated, error } = await supabaseService
    .from("mess_connections")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    console.error("[MessRoom] Connection respond failed:", error);
    return NextResponse.json({ error: "Could not update connection." }, { status: 500 });
  }

  return NextResponse.json({ connection: updated });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { data: existing } = await supabaseService
    .from("mess_connections")
    .select("id, requester_id, recipient_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Connection not found." }, { status: 404 });
  }

  if (existing.requester_id !== user.id && existing.recipient_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error } = await supabaseService.from("mess_connections").delete().eq("id", id);
  if (error) {
    console.error("[MessRoom] Remove connection failed:", error);
    return NextResponse.json({ error: "Could not remove connection." }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
