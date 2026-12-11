import { fetch as expoFetch } from "expo/fetch";
import type { AnswerStyle } from "@umbil/shared";
import { API_PATHS } from "@umbil/shared";
import * as WebBrowser from "expo-web-browser";
import { Linking, Platform } from "react-native";

import { getPublicEnv } from "./env";
import { getDeviceId } from "./ids";
import { getSupabase } from "./supabase";
import type { Profile } from "./profile";
import { readTextStream } from "./stream";

export const NO_STRIPE_BILLING_MESSAGE =
  "This Pro access isn't billed through Stripe, so there's no card to manage.";

export const isNoBillingProfileError = (err: unknown) => {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /no billing profile found/i.test(message);
};

type JsonBody = { error?: string; url?: string };

const readJsonBody = async (response: Response): Promise<JsonBody> => {
  try {
    return (await response.json()) as JsonBody;
  } catch {
    return {};
  }
};

export const openExternalUrl = async (url: string) => {
  try {
    await Linking.openURL(url);
  } catch {
    await WebBrowser.openBrowserAsync(url);
  }
};

export const getWebsiteOrigin = () => getPublicEnv().apiUrl.replace(/\/$/, "");

/** Opens the Stripe billing portal (same destination as the website button). */
export const openWebsiteBilling = async () => {
  try {
    const { url } = await openBillingPortal();
    if (url) {
      await openExternalUrl(url);
      return;
    }
  } catch {
    // Fall through to the website Pro page if the portal session cannot be created.
  }
  await openExternalUrl(`${getWebsiteOrigin()}/pro`);
};

const trimSlash = (url: string) => url.replace(/\/$/, "");

const streamHeaders = async (extra: Record<string, string> = {}) => {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  return {
    Accept: "text/plain",
    "Content-Type": "application/json",
    "x-umbil-channel": "app",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

const authHeaders = async (extra: Record<string, string> = {}) => {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  return {
    Accept: "text/plain, application/json",
    "Content-Type": "application/json",
    "x-umbil-channel": "app",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

export async function streamAsk(params: {
  messages: { role: "user" | "assistant"; content: string; toolId?: string }[];
  profile: Profile | null;
  answerStyle: AnswerStyle;
  conversationId: string | null;
  onChunk: (text: string) => void;
}) {
  const { apiUrl } = getPublicEnv();
  const deviceId = await getDeviceId();
  const headers = await streamHeaders({ "x-device-id": deviceId });

  const response = await expoFetch(`${trimSlash(apiUrl)}${API_PATHS.ask}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      messages: params.messages,
      profile: params.profile,
      answerStyle: params.answerStyle,
      conversationId: params.conversationId,
      saveToHistory: true,
    }),
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    if (contentType.includes("application/json")) {
      const json = (await response.json()) as { error?: string; feature?: string };
      if (json.error === "LIMIT_REACHED") {
        throw new Error(`LIMIT_REACHED:${json.feature || "this answer style"}`);
      }
      throw new Error(json.error || `Ask failed (${response.status})`);
    }
    throw new Error(await response.text());
  }

  if (contentType.includes("application/json")) {
    const json = (await response.json()) as { answer?: string };
    const answer = json.answer ?? "";
    params.onChunk(answer);
    return answer;
  }

  return readTextStream(response, params.onChunk);
}

export async function streamTool(params: {
  toolType: string;
  input: string;
  signerName?: string | null;
  signerRole?: string | null;
  referralMode?: "quick" | "detailed";
  targetLanguage?: string;
  onChunk: (text: string) => void;
}) {
  const { apiUrl } = getPublicEnv();
  const headers = await streamHeaders();

  const response = await expoFetch(`${trimSlash(apiUrl)}${API_PATHS.tools}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      toolType: params.toolType,
      input: params.input,
      signerName: params.signerName,
      signerRole: params.signerRole,
      referralMode: params.referralMode ?? "detailed",
      ...(params.targetLanguage
        ? { targetLanguage: params.targetLanguage }
        : {}),
    }),
  });

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    if (contentType.includes("application/json")) {
      const json = await response.json();
      throw new Error(json.error || `Tools failed (${response.status})`);
    }
    throw new Error(await response.text());
  }

  return readTextStream(response, params.onChunk);
}

export async function streamReflection(params: {
  body: Record<string, unknown>;
  onChunk: (text: string) => void;
}) {
  const { apiUrl } = getPublicEnv();
  const headers = await streamHeaders();

  const response = await expoFetch(
    `${trimSlash(apiUrl)}${API_PATHS.generateReflection}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(params.body),
    }
  );

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    if (contentType.includes("application/json")) {
      const json = await response.json();
      throw new Error(json.error || `Reflection failed (${response.status})`);
    }
    throw new Error(await response.text());
  }

  return readTextStream(response, params.onChunk);
}

export async function startCheckout(priceId: string, planType: string) {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.stripeCheckout}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ priceId, planType, channel: "app" }),
  });
  const json = await readJsonBody(response);
  if (!response.ok) throw new Error(json.error || "Checkout failed");
  return json as { url?: string };
}

export async function trackFunnelEvent(body: {
  event: "pricing_viewed" | "upgrade_clicked" | "upgrade_dismissed" | "limit_reached";
  source?: string;
  surface?: "question" | "tool" | "cpd";
  feature?: string;
  planType?: string;
  channel?: "web" | "app";
}) {
  try {
    const { apiUrl } = getPublicEnv();
    const headers = await authHeaders();
    await fetch(`${trimSlash(apiUrl)}${API_PATHS.funnel}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...body, channel: body.channel ?? "app" }),
    });
  } catch {
    // Analytics must not block checkout, pricing, or CPD logging.
  }
}

export async function getAllowance() {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.usageAllowance}`, { headers });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error || "Failed to load allowance");
  return json as {
    unlimited: boolean;
    questions: { remaining: number };
    tools: { remaining: number };
    cpd: { remaining: number };
    transition: { offer: "student" | "clinician"; endsLabel: string } | null;
  };
}

export async function getUserStats() {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.userStats}`, {
    headers,
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error || "Failed to load stats");
  return json as { questions: number; tools: number; captures: number };
}

export async function openBillingPortal() {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.stripePortal}`, {
    method: "POST",
    headers,
  });
  const json = await readJsonBody(response);
  if (!response.ok) throw new Error(json.error || "Portal failed");
  return json as { url?: string };
}

export async function deleteAccount() {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.deleteAccount}`, {
    method: "DELETE",
    headers,
  });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.error || "Delete failed");
  }
}

export async function reportContent(params: {
  question: string;
  answer: string;
  reason: string;
}) {
  const { apiUrl } = getPublicEnv();
  const headers = await authHeaders({ Accept: "application/json" });
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.report}`, {
    method: "POST",
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.error || "Report failed");
  }
}

export async function transcribeAudio(
  file: { uri: string; name: string; type: string },
  _context?: string,
  options?: { interim?: boolean }
) {
  const interim = Boolean(options?.interim);
  const { apiUrl } = getPublicEnv();
  const deviceId = await getDeviceId();
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  const form = new FormData();

  if (Platform.OS === "web") {
    const blobRes = await fetch(file.uri);
    const blob = await blobRes.blob();
    form.append("file", blob, file.name);
  } else {
    form.append("file", {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);
  }

  if (interim) form.append("interim", "true");

  // expo/fetch rejects React Native file parts ("unsupported FormDataPart
  // implementation"). The platform fetch speaks the native multipart form.
  const response = await fetch(`${trimSlash(apiUrl)}${API_PATHS.transcribe}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "x-device-id": deviceId,
    },
    body: form,
  });

  const json = (await response.json().catch(() => null)) as
    | { text?: string; error?: string }
    | null;
  if (!response.ok) {
    if (interim) return "";
    throw new Error(json?.error || "Could not transcribe. Please try again or type your question.");
  }
  const text = json?.text?.trim();
  if (!text) {
    if (interim) return "";
    throw new Error("No speech detected — try again.");
  }
  return text;
}
