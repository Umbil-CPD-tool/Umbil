import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ANONYMISED_IMPACT_KEYS,
  anonymisedPayloadContainsPii,
  buildAnonymisedImpactPayload,
} from "./consent";
import type { QiaEntry, QiaProject } from "./types";
import { EMPTY_INTERVENTION, EMPTY_REFLECTION } from "./types";
import { getQiaTemplate } from "./templates";
import { QIA_IMPACT_CONSENT_VERSION, qiaImpactSyncAction } from "@umbil/shared";

const project = (overrides: Partial<QiaProject> = {}): QiaProject => ({
  id: "proj-1",
  user_id: "user-1",
  title: "Evaluating AI-Assisted Referral Writing Efficiency",
  template_key: "referral_writer",
  status: "completed",
  role_label: "GP",
  problem: "Referral letters take too long for Dr Jane Smith.",
  smart_aim: "Reduce time.",
  metric_config: getQiaTemplate("referral_writer").metricConfig,
  target_sample_size: 10,
  intervention_details: {
    ...EMPTY_INTERVENTION,
    changeIntroduced: "Used Referral Writer",
  },
  reflection: {
    ...EMPTY_REFLECTION,
    dataShowed: "Time fell. Contact me at gp@example.com",
  },
  consent_shared: true,
  consent_at: "2026-12-25T00:00:00.000Z",
  consent_version: "2026-12-30",
  current_step: 7,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-25T00:00:00.000Z",
  ...overrides,
});

const entries: QiaEntry[] = [
  {
    id: "e1",
    project_id: "proj-1",
    user_id: "user-1",
    cycle: "baseline",
    case_number: 1,
    value_numeric: 12,
    secondary_value: 3,
    category_label: "2WW",
    note: "Patient John Smith NHS 943 476 5919",
    logged_at: "2026-12-02T00:00:00.000Z",
  },
  {
    id: "e2",
    project_id: "proj-1",
    user_id: "user-1",
    cycle: "post",
    case_number: 1,
    value_numeric: 8,
    secondary_value: 4,
    category_label: "routine",
    note: "Faster draft",
    logged_at: "2026-12-10T00:00:00.000Z",
  },
];

describe("QIA consent and anonymisation payload", () => {
  it("builds an aggregate snapshot with no PII or free text", () => {
    const payload = buildAnonymisedImpactPayload(project(), entries);
    assert.ok(payload);
    assert.deepEqual(Object.keys(payload).sort(), [...ANONYMISED_IMPACT_KEYS].sort());
    assert.equal(payload.template_key, "referral_writer");
    assert.equal(payload.role_label, "GP");
    assert.equal(payload.baseline_n, 1);
    assert.equal(payload.post_n, 1);
    assert.equal(payload.baseline_mean, 12);
    assert.equal(payload.post_mean, 8);
    assert.equal(payload.headline_metric, "median");
    assert.equal(payload.baseline_median, 12);
    assert.equal(payload.post_median, 8);
    assert.equal(payload.secondary_baseline_mean, 3);
    assert.equal(payload.secondary_post_mean, 4);
    assert.equal(
      anonymisedPayloadContainsPii(payload, [
        "Jane Smith",
        "gp@example.com",
        "John Smith",
        "943 476 5919",
        "Time fell",
        "Used Referral Writer",
        "Patient John Smith",
      ]),
      false
    );
    const serialised = JSON.stringify(payload);
    assert.equal(serialised.includes("example.com"), false);
    assert.equal(serialised.includes("Jane"), false);
    assert.equal(serialised.includes("reflection"), false);
    assert.equal(serialised.includes("note"), false);
  });

  it("refuses to build a snapshot for a custom QIA", () => {
    assert.equal(
      buildAnonymisedImpactPayload(project({ template_key: "custom" }), entries),
      null
    );
  });

  it("drops a role label that looks like an identifier", () => {
    const payload = buildAnonymisedImpactPayload(
      project({ role_label: "gp@example.com" }),
      entries
    );
    assert.equal(payload?.role_label, null);
  });

  it("stamps the current consent version on new snapshots", () => {
    const payload = buildAnonymisedImpactPayload(project(), entries);
    assert.equal(payload?.consent_version, QIA_IMPACT_CONSENT_VERSION);
    assert.equal(QIA_IMPACT_CONSENT_VERSION, "2026-12-30");
  });

  it("resyncs shared impact while both cycles stay at the minimum, otherwise revokes", () => {
    assert.equal(qiaImpactSyncAction(false, 4, 4, 3), "none");
    assert.equal(qiaImpactSyncAction(true, 3, 3, 3), "resync");
    assert.equal(qiaImpactSyncAction(true, 2, 4, 3), "revoke");
  });
});
