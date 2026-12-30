import { QIA_IMPACT_MIN_CYCLE_N, qiaImpactSyncAction } from "@umbil/shared";
import type { QiaEntry, QiaProject } from "./types";
import { qiaAuthHeaders } from "./client";

export const syncSharedQiaImpact = async ({
  project,
  entries,
}: {
  project: QiaProject;
  entries: QiaEntry[];
}): Promise<{ revoked: boolean; error: string | null }> => {
  const baselineN = entries.filter((entry) => entry.cycle === "baseline").length;
  const postN = entries.filter((entry) => entry.cycle === "post").length;
  const action = qiaImpactSyncAction(
    project.consent_shared,
    baselineN,
    postN,
    QIA_IMPACT_MIN_CYCLE_N
  );
  if (action === "none") return { revoked: false, error: null };

  const response = await fetch("/api/qia/consent", {
    method: "POST",
    headers: await qiaAuthHeaders(),
    body: JSON.stringify({ projectId: project.id, share: action === "resync" }),
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    return { revoked: false, error: json.error || "Could not refresh anonymised impact." };
  }
  return { revoked: action === "revoke", error: null };
};
