type PeriodCarrier = {
  current_period_end?: number | null;
};

export type SubscriptionPeriodSource = PeriodCarrier & {
  items?: {
    data?: Array<PeriodCarrier | null> | null;
  } | null;
};

const unixSeconds = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

/**
 * Stripe API 2025-03-31.basil moved current_period_end from the Subscription
 * onto each Subscription Item. Webhook payloads follow the endpoint version,
 * so read the item field first and keep the old top-level field as a fallback.
 */
export const subscriptionPeriodEndUnix = (
  subscription: SubscriptionPeriodSource | null | undefined
): number | null => {
  if (!subscription) return null;

  const itemEnds = (subscription.items?.data ?? [])
    .map((item) => unixSeconds(item?.current_period_end))
    .filter((value): value is number => value != null);

  if (itemEnds.length > 0) return Math.max(...itemEnds);
  return unixSeconds(subscription.current_period_end);
};

export const subscriptionPeriodEndIso = (
  subscription: SubscriptionPeriodSource | null | undefined
): string | null => {
  const unix = subscriptionPeriodEndUnix(subscription);
  if (unix == null) return null;
  const date = new Date(unix * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
