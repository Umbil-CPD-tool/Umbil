import { supabaseService } from "@/lib/supabaseService";
import { CLINICIAN_TRANSITION_COUPON_ID } from "@/lib/stripePrices";
import { isUkAcademicEmail, type TransitionOffer } from "@umbil/shared";

export type ProNotice = {
  offer: TransitionOffer;
  access_until: string;
};

export type SettledAccess = {
  notice: ProNotice | null;
  is_pro: boolean;
  subscription_status: string | null;
  email: string | null;
};

type NoticeRow = {
  offer?: string | null;
  access_until?: string | null;
};

type AccessProfileRow = {
  email?: string | null;
  is_pro?: boolean | null;
  is_admin?: boolean | null;
  subscription_status?: string | null;
};

const OPEN_BILLING = new Set(["active", "trialing", "past_due"]);

/** Complimentary Pro that stays without an admin flag. */
const KEPT_COMPLIMENTARY_EMAILS = new Set(["umbil.support@gmail.com"]);

const isKeptComplimentary = (email: string | null | undefined): boolean =>
  KEPT_COMPLIMENTARY_EMAILS.has((email ?? "").trim().toLowerCase());

export const noticeFromRow = (
  email: string | null | undefined,
  data: NoticeRow | null | undefined,
  error: { message?: string } | null | undefined
): ProNotice | null => {
  if (isKeptComplimentary(email)) return null;
  if (error || !data?.access_until) return null;
  if (data.offer !== "student" && data.offer !== "clinician") return null;
  return { offer: data.offer, access_until: data.access_until };
};

/**
 * Ends complimentary Pro once the notice window has passed, using a profile row
 * the caller already loaded. Paying and admin accounts stay Pro.
 * Returns the is_pro value after any write.
 */
export const expireComplimentaryIfNeeded = async (
  userId: string,
  profile: AccessProfileRow | null | undefined,
  notice: ProNotice | null
): Promise<boolean> => {
  const isPro = profile?.is_pro === true;
  if (!notice) return isPro;
  if (new Date(notice.access_until).getTime() > Date.now()) return isPro;
  if (!isPro || profile?.is_admin) return isPro;
  if (OPEN_BILLING.has(profile?.subscription_status ?? "")) return isPro;

  const { error: updateError } = await supabaseService
    .from("profiles")
    .update({ is_pro: false })
    .eq("id", userId);

  if (updateError) {
    console.error("Failed to end complimentary Pro", updateError);
    return isPro;
  }
  return false;
};

export const readProNotice = async (userId: string): Promise<ProNotice | null> => {
  // Every question, tool run, and allowance check passes through here, so the two
  // lookups go out together instead of one waiting on the other.
  const [{ data: profile }, { data, error }] = await Promise.all([
    supabaseService.from("profiles").select("email").eq("id", userId).maybeSingle(),
    supabaseService
      .from("pro_access_notices")
      .select("offer, access_until")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  return noticeFromRow(profile?.email, data, error);
};

/**
 * One round trip for the access fields ask/tools need: profile + notice together,
 * then a write only when complimentary Pro has expired.
 */
export const settleAccess = async (userId: string): Promise<SettledAccess> => {
  const [{ data: profile }, { data, error }] = await Promise.all([
    supabaseService
      .from("profiles")
      .select("email, is_pro, is_admin, subscription_status")
      .eq("id", userId)
      .maybeSingle(),
    supabaseService
      .from("pro_access_notices")
      .select("offer, access_until")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const notice = noticeFromRow(profile?.email, data, error);
  const is_pro = await expireComplimentaryIfNeeded(userId, profile, notice);

  return {
    notice,
    is_pro,
    subscription_status: profile?.subscription_status ?? null,
    email: profile?.email ?? null,
  };
};

/**
 * Ends complimentary Pro once the 14-day notice window has passed. Paying and admin accounts stay.
 * Returns the notice it read, so a caller that also shows the notice does not look it up twice.
 */
export const settleComplimentaryAccess = async (userId: string): Promise<ProNotice | null> =>
  (await settleAccess(userId)).notice;

export const canPurchaseStudentPlan = async (userId: string): Promise<boolean> => {
  const [profileResult, authResult, notice] = await Promise.all([
    supabaseService.from("profiles").select("email, academic_email").eq("id", userId).maybeSingle(),
    supabaseService.auth.admin.getUserById(userId),
    readProNotice(userId),
  ]);

  if (notice?.offer === "student") return true;
  const emails = [
    profileResult.data?.email,
    profileResult.data?.academic_email,
    authResult.data.user?.email,
  ];
  return emails.some((email) => isUkAcademicEmail(email));
};

/** Coupon is attached by the server for complimentary clinicians. It is not a public code. */
export const clinicianTransitionCoupon = async (
  userId: string,
  planType: string
): Promise<string | null> => {
  if (planType !== "pro_monthly") return null;
  const notice = await readProNotice(userId);
  if (notice?.offer !== "clinician") return null;

  const { data: profile } = await supabaseService
    .from("profiles")
    .select("subscription_status")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.subscription_status === "active" || profile?.subscription_status === "trialing") {
    return null;
  }
  return CLINICIAN_TRANSITION_COUPON_ID;
};
