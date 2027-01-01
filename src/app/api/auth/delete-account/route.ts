// src/app/auth/delete-account/route.ts
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseService } from "@/lib/supabaseService";
import { supabase } from "@/lib/supabase";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { qiaImpactSourceHash } from "@/lib/qia/consentHash";
import { cancelCustomerSubscriptions } from "@/lib/stripe/cancelCustomerSubscriptions";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_dummy_build_key", {
  apiVersion: "2026-03-25.dahlia" as any,
});

const resolveStripeCustomerId = async (userId: string, email?: string | null): Promise<string | null> => {
  const { data: profile } = await supabaseService
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .maybeSingle();

  const storedId = profile?.stripe_customer_id?.trim() || null;
  if (storedId) return storedId;

  if (!email || !process.env.STRIPE_SECRET_KEY) return null;

  const matches = await stripe.customers.list({ email, limit: 1 });
  return matches.data[0]?.id ?? null;
};

export const OPTIONS = corsPreflight;

export async function DELETE(req: NextRequest) {
  // 1. Verify the user via the standard client (gets user from the cookie/token)
  const token = req.headers.get("authorization")?.split("Bearer ")[1];
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser(token);

  if (userError || !user) {
    return NextResponse.json({ error: "User not found" }, { status: 401, headers: CORS_HEADERS });
  }

  try {
    const userId = user.id;

    // Cancel billing before wiping the profile, otherwise the Stripe customer id is lost
    // and a deleted Pro account can keep charging.
    const customerId = await resolveStripeCustomerId(userId, user.email);
    if (customerId) {
      if (!process.env.STRIPE_SECRET_KEY) {
        throw new Error("Unable to cancel subscription");
      }
      await cancelCustomerSubscriptions(stripe, customerId);
    }

    const [cyclesResult, surveysResult, teachingResult, qiaResult] = await Promise.allSettled([
      supabaseService.from('msf_cycles').select('id').eq('user_id', userId),
      supabaseService.from('psq_surveys').select('id').eq('user_id', userId),
      supabaseService.from('teaching_feedback_forms').select('id').eq('user_id', userId),
      supabaseService.from('qia_projects').select('id').eq('user_id', userId),
    ]);

    const cycleIds =
      cyclesResult.status === 'fulfilled' && cyclesResult.value.data
        ? cyclesResult.value.data.map((row: { id: string }) => row.id)
        : [];
    const surveyIds =
      surveysResult.status === 'fulfilled' && surveysResult.value.data
        ? surveysResult.value.data.map((row: { id: string }) => row.id)
        : [];
    const teachingFormIds =
      teachingResult.status === 'fulfilled' && teachingResult.value.data
        ? teachingResult.value.data.map((row: { id: string }) => row.id)
        : [];
    const qiaProjectIds =
      qiaResult.status === 'fulfilled' && qiaResult.value.data
        ? qiaResult.value.data.map((row: { id: string }) => row.id)
        : [];
    let qiaImpactHashes: string[] = [];
    try {
      qiaImpactHashes = qiaProjectIds.map((projectId) => qiaImpactSourceHash(userId, projectId));
    } catch (error) {
      console.error("[Umbil] QIA impact hash failed during account deletion:", error);
    }

    // 2. Explicitly delete associated data first
    await Promise.allSettled([
      supabaseService.from('cpd_entries').delete().eq('user_id', userId),
      supabaseService.from('profiles').delete().eq('id', userId),
      supabaseService.from('app_analytics').delete().eq('user_id', userId),
      supabaseService.from('chat_history').delete().eq('user_id', userId),
      supabaseService.from('clinician_memories').delete().eq('user_id', userId),
      supabaseService.from('clinician_portraits').delete().eq('user_id', userId),
      supabaseService.from('clinician_memory_signals').delete().eq('user_id', userId),
      supabaseService.from('conversation_notes').delete().eq('user_id', userId),
      supabaseService.from('pdp_goals').delete().eq('user_id', userId),
      supabaseService.from('tool_history').delete().eq('user_id', userId),
      supabaseService.from('tool_drafts').delete().eq('user_id', userId),
      supabaseService.from('usage_tracking').delete().eq('user_id', userId),
      cycleIds.length > 0
        ? supabaseService.from('msf_responses').delete().in('cycle_id', cycleIds)
        : Promise.resolve(),
      surveyIds.length > 0
        ? supabaseService.from('psq_responses').delete().in('survey_id', surveyIds)
        : Promise.resolve(),
      teachingFormIds.length > 0
        ? supabaseService.from('teaching_feedback_responses').delete().in('form_id', teachingFormIds)
        : Promise.resolve(),
      supabaseService.from('qia_entries').delete().eq('user_id', userId),
      supabaseService.from('mess_messages').delete().eq('sender_id', userId),
      supabaseService.from('mess_poll_votes').delete().eq('user_id', userId),
      supabaseService.from('mess_reactions').delete().eq('user_id', userId),
      supabaseService.from('mess_reports').delete().eq('reporter_id', userId),
      supabaseService.from('mess_comments').delete().eq('author_id', userId),
      supabaseService.from('mess_posts').delete().eq('author_id', userId),
      supabaseService.from('mess_connections').delete().or(`requester_id.eq.${userId},recipient_id.eq.${userId}`),
      supabaseService.from('mess_profiles').delete().eq('user_id', userId),
      supabaseService.storage
        .from('mess-avatars')
        .list(userId, { limit: 20 })
        .then(({ data }) => {
          const paths = (data ?? []).map((f) => `${userId}/${f.name}`);
          return paths.length > 0 ? supabaseService.storage.from('mess-avatars').remove(paths) : null;
        }),
      qiaImpactHashes.length > 0
        ? supabaseService.from('qia_anonymised_impact').delete().in('source_hash', qiaImpactHashes)
        : Promise.resolve(),
    ]);

    await Promise.allSettled([
      supabaseService.from('msf_cycles').delete().eq('user_id', userId),
      supabaseService.from('psq_surveys').delete().eq('user_id', userId),
      supabaseService.from('teaching_feedback_forms').delete().eq('user_id', userId),
      supabaseService.from('qia_projects').delete().eq('user_id', userId),
    ]);

    // 3. Use the Service Role client to delete the user from auth.users.
    const { error: deleteError } = await supabaseService.auth.admin.deleteUser(userId);

    if (deleteError) {
      console.error("Delete user error:", deleteError);
      throw new Error("Unable to delete account");
    }

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch (err: unknown) {
    console.error("Delete account exception:", err);
    return NextResponse.json({ error: "Unable to delete account" }, { status: 500, headers: CORS_HEADERS });
  }
}
