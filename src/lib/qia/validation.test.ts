import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  coachRequestSchema,
  consentRequestSchema,
  createProjectSchema,
  entrySchema,
  parseOrError,
} from "./validation";
import { DEFAULT_METRIC_CONFIG } from "./types";

describe("QIA API input validation", () => {
  it("accepts a valid project create payload", () => {
    const parsed = parseOrError(createProjectSchema, {
      title: "Evaluating AI-Assisted Referral Writing Efficiency",
      template_key: "referral_writer",
      role_label: "GP",
      problem: "Referrals take too long.",
      smart_aim: "Reduce median time by 20% in 4 weeks.",
      metric_config: DEFAULT_METRIC_CONFIG,
      target_sample_size: 10,
    });
    assert.equal(parsed.error, null);
    assert.equal(parsed.data?.template_key, "referral_writer");
  });

  it("rejects a negative duration and an oversized note", () => {
    const negative = parseOrError(entrySchema, {
      cycle: "baseline",
      case_number: 1,
      value_numeric: -1,
      metric_type: "duration",
    });
    assert.ok(negative.error);

    const oversized = parseOrError(entrySchema, {
      cycle: "baseline",
      case_number: 1,
      value_numeric: 4,
      note: "x".repeat(501),
    });
    assert.ok(oversized.error);
  });

  it("rejects a score outside 1-5", () => {
    const parsed = parseOrError(entrySchema, {
      cycle: "post",
      case_number: 2,
      value_numeric: 9,
      metric_type: "score",
    });
    assert.match(parsed.error || "", /1 and 5/);
  });

  it("validates coach and consent payloads", () => {
    const coach = parseOrError(coachRequestSchema, {
      mode: "draft_plan",
      problem: "Clinic queries take too long to resolve.",
    });
    assert.equal(coach.error, null);

    const badCoach = parseOrError(coachRequestSchema, { mode: "ghostwrite" });
    assert.ok(badCoach.error);

    const consent = parseOrError(consentRequestSchema, {
      projectId: "11111111-1111-4111-8111-111111111111",
      share: true,
    });
    assert.equal(consent.error, null);

    const badConsent = parseOrError(consentRequestSchema, {
      projectId: "not-a-uuid",
      share: true,
    });
    assert.ok(badConsent.error);
  });
});
