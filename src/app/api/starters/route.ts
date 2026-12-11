import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { loadDailyStarters } from "@/lib/dailyStarters";

export const OPTIONS = corsPreflight;

const getUserId = async (req: NextRequest): Promise<string | null> => {
  try {
    const token = req.headers.get("authorization")?.split("Bearer ")[1];
    if (!token) return null;
    const { data } = await supabase.auth.getUser(token);
    return data.user?.id ?? null;
  } catch {
    return null;
  }
};

export async function GET(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) {
    return NextResponse.json({ prompts: [] }, { headers: CORS_HEADERS });
  }

  try {
    const prompts = await loadDailyStarters(userId);
    return NextResponse.json({ prompts }, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("[Umbil Starters] Failed:", error);
    return NextResponse.json({ prompts: [] }, { headers: CORS_HEADERS });
  }
};
