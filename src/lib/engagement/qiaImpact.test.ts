import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summariseQiaImpact } from "./qiaImpactSummary";

describe("QIA anonymised impact summary", () => {
  it("counts templates and summarises headline change plus balancing scores", () => {
    const summary = summariseQiaImpact([
      {
        template_key: "referral_writer",
        pct_change: -20,
        secondary_baseline_mean: 3,
        secondary_post_mean: 4,
      },
      {
        template_key: "referral_writer",
        pct_change: -10,
        secondary_baseline_mean: 3.5,
        secondary_post_mean: 4.5,
      },
      {
        template_key: "clinical_query",
        pct_change: -30,
        secondary_baseline_mean: null,
        secondary_post_mean: null,
      },
    ]);

    assert.equal(summary.opted_in, 3);
    assert.deepEqual(summary.by_template, [
      { template_key: "referral_writer", count: 2 },
      { template_key: "clinical_query", count: 1 },
    ]);
    assert.equal(summary.mean_pct_change, -20);
    assert.equal(summary.median_pct_change, -20);
    assert.equal(summary.mean_balancing_delta, 1);
  });
});
