import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isActivationDeviceId, isActivationEvent, isBlockReason } from "./activationEvents";

describe("activation events", () => {
  it("accepts the signup-to-question steps and rejects anything else", () => {
    assert.equal(isActivationEvent("signup_form_opened"), true);
    assert.equal(isActivationEvent("question_blocked"), true);
    assert.equal(isActivationEvent("question_asked"), false);
    assert.equal(isActivationEvent("pricing_viewed"), false);
  });

  it("only allows the two ways a question is blocked", () => {
    assert.equal(isBlockReason("guest_limit"), true);
    assert.equal(isBlockReason("tour"), true);
    assert.equal(isBlockReason("paywall"), false);
  });

  it("keeps real browser ids and drops placeholders", () => {
    assert.equal(isActivationDeviceId("3f1c0c2e-6b1a-4d2e-9c10-a1b2c3d4e5f6"), true);
    assert.equal(isActivationDeviceId("unknown"), false);
    assert.equal(isActivationDeviceId("server-side"), false);
    assert.equal(isActivationDeviceId("short"), false);
    assert.equal(isActivationDeviceId("has spaces"), false);
  });
});
