import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { QIA_IMPACT_CONSENT_VERSION, QIA_IMPACT_MIN_CYCLE_N } from "@/lib/qia/gating";
import { anonymisedPayloadContainsPii, buildAnonymisedImpactPayload } from "@/lib/qia/consent";
import { qiaImpactSourceHash } from "@/lib/qia/consentHash";
import { normalizeEntry, normalizeProject } from "@/lib/qia/normalize";
import { consentRequestSchema, parseOrError, payloadExceedsLimit } from "@/lib/qia/validation";

export const OPTIONS = corsPreflight;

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

  const parsed = parseOrError(consentRequestSchema, body);
  if (!parsed.data) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: CORS_HEADERS });
  }

  const { projectId, share } = parsed.data;
  const { data: projectRow, error: projectError } = await supabaseService
    .from("qia_projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (projectError || !projectRow) {
    return NextResponse.json({ error: "QIA not found." }, { status: 404, headers: CORS_HEADERS });
  }

  const project = normalizeProject(projectRow as Record<string, unknown>);
  let sourceHash: string;
  try {
    sourceHash = qiaImpactSourceHash(userId, project.id);
  } catch {
    return NextResponse.json(
      { error: "Impact sharing is not configured." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  if (!share) {
    await supabaseService.from("qia_anonymised_impact").delete().eq("source_hash", sourceHash);
    const { error: updateError } = await supabaseService
      .from("qia_projects")
      .update({
        consent_shared: false,
        consent_at: null,
        consent_version: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", project.id)
      .eq("user_id", userId);
    if (updateError) {
      return NextResponse.json(
        { error: "Could not revoke consent." },
        { status: 500, headers: CORS_HEADERS }
      );
    }
    return NextResponse.json({ shared: false, revoked: true }, { headers: CORS_HEADERS });
  }

  const { data: entryRows } = await supabaseService
    .from("qia_entries")
    .select("*")
    .eq("project_id", project.id)
    .eq("user_id", userId);

  const payload = buildAnonymisedImpactPayload(
    project,
    (entryRows ?? []).map((row) => normalizeEntry(row as Record<string, unknown>))
  );

  if (!payload) {
    return NextResponse.json(
      { error: "Impact sharing is only available for Umbil-related QIA templates." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (payload.baseline_n < QIA_IMPACT_MIN_CYCLE_N || payload.post_n < QIA_IMPACT_MIN_CYCLE_N) {
    return NextResponse.json(
      {
        error: `Share anonymised metrics after at least ${QIA_IMPACT_MIN_CYCLE_N} cases in each cycle.`,
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (anonymisedPayloadContainsPii(payload, [project.role_label || "", project.title])) {
    return NextResponse.json(
      { error: "Could not store anonymised impact." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { error: upsertError } = await supabaseService.from("qia_anonymised_impact").upsert(
    {
      source_hash: sourceHash,
      ...payload,
    },
    { onConflict: "source_hash" }
  );

  if (upsertError) {
    console.error("[Umbil] QIA consent upsert failed:", upsertError);
    return NextResponse.json(
      { error: "Could not store anonymised impact." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const consentedAt = new Date().toISOString();
  const { error: updateError } = await supabaseService
    .from("qia_projects")
    .update({
      consent_shared: true,
      consent_at: consentedAt,
      consent_version: QIA_IMPACT_CONSENT_VERSION,
      updated_at: consentedAt,
    })
    .eq("id", project.id)
    .eq("user_id", userId);

  if (updateError) {
    return NextResponse.json(
      { error: "Could not record consent." },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  return NextResponse.json(
    { shared: true, consentedAt, payload },
    { headers: CORS_HEADERS }
  );
}
