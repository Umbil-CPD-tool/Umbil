import { supabase } from "@/lib/supabase";

export const deleteQiaProject = async (projectId: string): Promise<{ error: string | null }> => {
  const response = await fetch("/api/qia/delete", {
    method: "POST",
    headers: await qiaAuthHeaders(),
    body: JSON.stringify({ projectId }),
  });
  const json = (await response.json()) as { error?: string };
  if (!response.ok) return { error: json.error || "Could not delete this QIA." };
  return { error: null };
};

export const qiaAuthHeaders = async (): Promise<HeadersInit> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return {
    "Content-Type": "application/json",
    ...(session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : {}),
  };
};
