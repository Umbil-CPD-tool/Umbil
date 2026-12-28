import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cancelCustomerSubscriptions,
  shouldCancelSubscriptionStatus,
} from "./cancelCustomerSubscriptions";

describe("shouldCancelSubscriptionStatus", () => {
  it("cancels statuses that can still bill", () => {
    assert.equal(shouldCancelSubscriptionStatus("active"), true);
    assert.equal(shouldCancelSubscriptionStatus("trialing"), true);
    assert.equal(shouldCancelSubscriptionStatus("past_due"), true);
    assert.equal(shouldCancelSubscriptionStatus("unpaid"), true);
    assert.equal(shouldCancelSubscriptionStatus("paused"), true);
    assert.equal(shouldCancelSubscriptionStatus("incomplete"), true);
  });

  it("leaves already finished subscriptions alone", () => {
    assert.equal(shouldCancelSubscriptionStatus("canceled"), false);
    assert.equal(shouldCancelSubscriptionStatus("incomplete_expired"), false);
    assert.equal(shouldCancelSubscriptionStatus(null), false);
  });
});

describe("cancelCustomerSubscriptions", () => {
  it("cancels only billable subscriptions across pages", async () => {
    const cancelled: string[] = [];
    const stripe = {
      subscriptions: {
        list: async ({ starting_after }: { starting_after?: string }) => {
          if (!starting_after) {
            return {
              data: [
                { id: "sub_active", status: "active" },
                { id: "sub_canceled", status: "canceled" },
              ],
              has_more: true,
            };
          }
          return {
            data: [{ id: "sub_trial", status: "trialing" }],
            has_more: false,
          };
        },
        cancel: async (id: string) => {
          cancelled.push(id);
        },
      },
    };

    const result = await cancelCustomerSubscriptions(stripe, "cus_123");
    assert.deepEqual(cancelled, ["sub_active", "sub_trial"]);
    assert.deepEqual(result.cancelledIds, ["sub_active", "sub_trial"]);
  });
});
