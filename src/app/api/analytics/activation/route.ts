import { NextRequest, NextResponse } from "next/server";
import { recordActivationEvent } from "@/lib/analytics/recordActivationEvent";
import {
  isActivationDeviceId,
  isActivationEvent,
  isBlockReason,
} from "@/lib/analytics/activationEvents";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { supabase } from "@/lib/supabase";

export const OPTIONS = corsPreflight;

const readUserId = async (req: NextRequest): Promise<string | null> => {
  const token = req.headers.get("authorization")?.split("Bearer ")[1];
  if (!token) return null;
  try {
    const { data } = await supabase.auth.getUser(token);
    return data.user?.id ?? null;
  } catch {
    return null;
  }
};

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  if (!checkRateLimit(`activation:${ip}`, 80, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: CORS_HEADERS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: CORS_HEADERS });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid event" }, { status: 400, headers: CORS_HEADERS });
  }

  const record = body as { event?: unknown; reason?: unknown; channel?: unknown };
  if (!isActivationEvent(record.event)) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400, headers: CORS_HEADERS });
  }
  if (record.event === "question_blocked" && !isBlockReason(record.reason)) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400, headers: CORS_HEADERS });
  }

  const headerDevice = req.headers.get("x-device-id");
  const deviceId = isActivationDeviceId(headerDevice) ? headerDevice : null;
  const channel = record.channel === "app" ? "app" : "web";
  const userId = await readUserId(req);

  await recordActivationEvent({
    userId,
    event: record.event,
    deviceId,
    reason: isBlockReason(record.reason) ? record.reason : null,
    channel,
  });

  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
}
