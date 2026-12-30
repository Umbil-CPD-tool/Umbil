/**
 * QIA is free: clinicians can start any template, use the coach, and export
 * the appraisal PDF without Umbil Pro.
 */
export const QIA_REPORT_REQUIRES_PRO = false;
export const QIA_AI_REQUIRES_PRO = false;
export const QIA_FREE_TIER_ALL_TEMPLATES = true;

export const QIA_IMPACT_CONSENT_VERSION = "2026-12-30";
export const QIA_IMPACT_MIN_CYCLE_N = 3;
export const QIA_SMALL_SAMPLE_N = 10;

export const canStartQiaTemplate = (
  _templateKey: string,
  _isPro: boolean
): boolean => QIA_FREE_TIER_ALL_TEMPLATES;

export const canUseQiaAi = (_isPro: boolean): boolean => !QIA_AI_REQUIRES_PRO || _isPro;

export const canExportQiaReport = (_isPro: boolean): boolean =>
  !QIA_REPORT_REQUIRES_PRO || _isPro;
