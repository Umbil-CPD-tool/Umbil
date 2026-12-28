import type Stripe from "stripe";

/** Statuses that can still generate a future invoice if left running. */
export const CANCELLABLE_SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
  "incomplete",
] as const;

export type CancellableSubscriptionStatus = (typeof CANCELLABLE_SUBSCRIPTION_STATUSES)[number];

export const shouldCancelSubscriptionStatus = (status: string | null | undefined): boolean =>
  typeof status === "string" &&
  (CANCELLABLE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);

type SubscriptionLister = {
  subscriptions: {
    list: (params: {
      customer: string;
      status: "all";
      limit: number;
      starting_after?: string;
    }) => Promise<{ data: Array<{ id: string; status: string }>; has_more: boolean }>;
    cancel: (id: string) => Promise<unknown>;
  };
};

/**
 * Immediately cancel every billable subscription on a Stripe customer.
 * Used before account deletion so a wiped Umbil login cannot keep charging.
 */
export const cancelCustomerSubscriptions = async (
  stripe: SubscriptionLister | Stripe,
  customerId: string
): Promise<{ cancelledIds: string[] }> => {
  const cancelledIds: string[] = [];
  let startingAfter: string | undefined;

  for (;;) {
    const page = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });

    for (const subscription of page.data) {
      if (!shouldCancelSubscriptionStatus(subscription.status)) continue;
      await stripe.subscriptions.cancel(subscription.id);
      cancelledIds.push(subscription.id);
    }

    if (!page.has_more) break;
    startingAfter = page.data[page.data.length - 1]?.id;
    if (!startingAfter) break;
  }

  return { cancelledIds };
};
