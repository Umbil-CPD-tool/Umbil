import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { getMessRequestUser } from "@/lib/mess-room/auth";
import type { MessDirectoryEntry, MessProfile } from "@/lib/mess-room/types";

export async function GET(req: NextRequest) {
  const user = await getMessRequestUser(req);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to browse clinicians." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const specialty = sp.get("specialty")?.trim().toLowerCase() || "";
  const nation = sp.get("nation")?.trim() || "";
  const openOnly = sp.get("open_to_collaborate") === "1";
  const search = sp.get("q")?.trim().toLowerCase() || "";

  let query = supabaseService
    .from("mess_profiles")
    .select("*")
    .neq("user_id", user.id)
    .order("open_to_collaborate", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(100);

  if (nation) {
    query = query.eq("nation", nation);
  }
  if (openOnly) {
    query = query.eq("open_to_collaborate", true);
  }

  const [{ data: rows, error }, { data: connections }] = await Promise.all([
    query,
    supabaseService
      .from("mess_connections")
      .select("id, requester_id, recipient_id, status")
      .or(`requester_id.eq.${user.id},recipient_id.eq.${user.id}`),
  ]);

  if (error) {
    console.error("[MessRoom] Directory fetch failed:", error);
    return NextResponse.json({ error: "Could not load clinician directory." }, { status: 500 });
  }

  const connByPeer = new Map<
    string,
    { status: MessDirectoryEntry["connection_status"]; connection_id: string }
  >();

  for (const c of (connections ?? []) as Array<{
    id: string;
    requester_id: string;
    recipient_id: string;
    status: string;
  }>) {
    if (c.status === "declined") continue;
    const peerId = c.requester_id === user.id ? c.recipient_id : c.requester_id;
    const status: MessDirectoryEntry["connection_status"] =
      c.status === "accepted"
        ? "accepted"
        : c.requester_id === user.id
          ? "pending_outgoing"
          : "pending_incoming";
    connByPeer.set(peerId, { status, connection_id: c.id });
  }

  let profiles = (rows ?? []) as MessProfile[];

  if (specialty) {
    profiles = profiles.filter((p) => {
      const hay = [p.specialty, p.grade, ...(p.interests ?? [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(specialty);
    });
  }

  if (search) {
    profiles = profiles.filter((p) => {
      const hay = [
        p.display_name,
        p.handle,
        p.grade,
        p.specialty,
        p.institution,
        p.nation,
        p.bio,
        ...(p.interests ?? []),
        ...(p.collaboration_areas ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });
  }

  const directory: MessDirectoryEntry[] = profiles.slice(0, 60).map((p) => {
    const conn = connByPeer.get(p.user_id);
    return {
      ...p,
      connection_status: conn?.status ?? "none",
      connection_id: conn?.connection_id ?? null,
    };
  });

  return NextResponse.json({ profiles: directory });
}
