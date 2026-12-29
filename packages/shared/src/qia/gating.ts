/**
 * Single place to toggle QIA access. PSQ/MSF keep collection free and lock the
 * appraisal PDF plus AI report behind Pro. QIA follows the same split.
 *
 * Set QIA_FREE_TIER_REFERRAL_TEMPLATE to false to require Pro before a clinician
 * can start the featured Referral Writer template.
 */
export const QIA_REPORT_REQUIRES_PRO = true;
export const QIA_AI_REQUIRES_PRO = true;
export const QIA_FREE_TIER_REFERRAL_TEMPLATE = true;

export const QIA_IMPACT_CONSENT_VERSION = "2026-12-25";

export const canStartQiaTemplate = (
  templateKey: string,
  isPro: boolean
): boolean => {
  if (isPro) return true;
  if (templateKey === "referral_writer") return QIA_FREE_TIER_REFERRAL_TEMPLATE;
  return true;
};

export const canUseQiaAi = (isPro: boolean): boolean =>
  !QIA_AI_REQUIRES_PRO || isPro;

export const canExportQiaReport = (isPro: boolean): boolean =>
  !QIA_REPORT_REQUIRES_PRO || isPro;
