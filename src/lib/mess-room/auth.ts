import { NextRequest } from "next/server";
import { cookies as nextCookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";

export type MessRequestUser = {
  id: string;
  email: string | null;
};

/**
 * Resolves the authenticated Supabase user from either a Bearer JWT header
 * or the browser session cookie. Never trusts client-supplied user IDs.
 */
export const getMessRequestUser = async (
  req: NextRequest
): Promise<MessRequestUser | null> => {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : null;

    if (token) {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data.user) {
        return { id: data.user.id, email: data.user.email ?? null };
      }
    }

    const serverClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          async getAll() {
            const store = await nextCookies();
            return store.getAll();
          },
        },
      }
    );

    const { data, error } = await serverClient.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? null };
  } catch {
    return null;
  }
};

export const isMessAdmin = async (userId: string): Promise<boolean> => {
  const { data } = await supabaseService
    .from("profiles")
    .select("is_admin")
    .eq("id", userId)
    .maybeSingle();
  return Boolean(data?.is_admin);
};
