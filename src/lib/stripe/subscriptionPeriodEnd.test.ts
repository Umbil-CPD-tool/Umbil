import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  subscriptionPeriodEndIso,
  subscriptionPeriodEndUnix,
} from "./subscriptionPeriodEnd";

describe("subscriptionPeriodEndUnix", () => {
  it("reads the basil item-level billing period", () => {
    assert.equal(
      subscriptionPeriodEndUnix({
        items: {
          data: [{ current_period_end: 1_798_761_600 }],
        },
      }),
      1_798_761_600
    );
  });

  it("uses the latest item period when a subscription has more than one price", () => {
    assert.equal(
      subscriptionPeriodEndUnix({
        items: {
          data: [
            { current_period_end: 1_798_761_600 },
            { current_period_end: 1_801_440_000 },
          ],
        },
      }),
      1_801_440_000
    );
  });

  it("falls back to the pre-basil subscription field", () => {
    assert.equal(
      subscriptionPeriodEndUnix({
        current_period_end: 1_798_761_600,
        items: { data: [{}] },
      }),
      1_798_761_600
    );
  });

  it("returns null when Stripe omitted the period, instead of crashing", () => {
    assert.equal(subscriptionPeriodEndUnix({ items: { data: [{}] } }), null);
    assert.equal(subscriptionPeriodEndUnix({}), null);
    assert.equal(subscriptionPeriodEndUnix(null), null);
  });
});

describe("subscriptionPeriodEndIso", () => {
  it("converts a unix period end to ISO time", () => {
    assert.equal(
      subscriptionPeriodEndIso({
        items: { data: [{ current_period_end: 1_798_761_600 }] },
      }),
      "2027-01-01T00:00:00.000Z"
    );
  });

  it("returns null rather than throwing on a missing period", () => {
    assert.equal(subscriptionPeriodEndIso({}), null);
  });
});
