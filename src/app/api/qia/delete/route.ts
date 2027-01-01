import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { qiaImpactSourceHash } from "@/lib/qia/consentHash";
import { parseOrError, payloadExceedsLimit } from "@/lib/qia/validation";
import { z } from "zod";

export const OPTIONS = corsPreflight;

const deleteRequestSchema = z.object({
  projectId: z.string().uuid(),
});

const getUserId = async (req: NextRequest): Promise<string | null> => {
  try {
    const token = req.headers.get("authorization")?.split("Bearer ")[1];
    if (!token) return null;
    const { data } = await supabase.auth.getUser(token);
    return data.user?.id || null;
  } catch {
    return null;
  }
};

export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400, headers: CORS_HEADERS });
  }

  if (payloadExceedsLimit(body)) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413, headers: CORS_HEADERS });
  }

  const parsed = parseOrError(deleteRequestSchema, body);
  if (!parsed.data) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: CORS_HEADERS });
  }

  const { data: projectRow } = await supabaseService
    .from("qia_projects")
    .select("id")
    .eq("id", parsed.data.projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!projectRow) {
    return NextResponse.json({ error: "QIA not found." }, { status: 404, headers: CORS_HEADERS });
  }

  try {
    const sourceHash = qiaImpactSourceHash(userId, parsed.data.projectId);
    await supabaseService.from("qia_anonymised_impact").delete().eq("source_hash", sourceHash);
  } catch (error) {
    console.error("[Umbil] QIA impact revoke on delete failed:", error);
  }

  const { error: entriesError } = await supabaseService
    .from("qia_entries")
    .delete()
    .eq("project_id", parsed.data.projectId)
    .eq("user_id", userId);
  if (entriesError) {
    return NextResponse.json(
      { error: "Could not delete this QIA." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const { error: projectError } = await supabaseService
    .from("qia_projects")
    .delete()
    .eq("id", parsed.data.projectId)
    .eq("user_id", userId);
  if (projectError) {
    return NextResponse.json(
      { error: "Could not delete this QIA." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  return NextResponse.json({ deleted: true }, { headers: CORS_HEADERS });
}
