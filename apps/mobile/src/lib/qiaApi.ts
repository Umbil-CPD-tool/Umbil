import { API_PATHS } from "@umbil/shared";

import { getPublicEnv } from "./env";
import { getSupabase } from "./supabase";

const authHeaders = async () => {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-umbil-channel": "app",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export async function callQiaCoach(body: Record<string, unknown>) {
  const { apiUrl } = getPublicEnv();
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${API_PATHS.qiaCoach}`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
  const json = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(String(json.error || "AI helper unavailable."));
  }
  return json;
}

export async function deleteQiaProjectRemote(projectId: string) {
  const { apiUrl } = getPublicEnv();
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${API_PATHS.qiaDelete}`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ projectId }),
  });
  const json = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(String(json.error || "Could not delete this QIA."));
  }
  return json;
}

export async function setQiaConsent(projectId: string, share: boolean) {
  const { apiUrl } = getPublicEnv();
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${API_PATHS.qiaConsent}`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ projectId, share }),
  });
  const json = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(String(json.error || "Could not update consent."));
  }
  return json;
}
