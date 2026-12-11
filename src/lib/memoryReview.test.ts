import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prepareMemoryReview, shouldReviewMemory, stripPatientMemory } from "@umbil/shared";

describe("shouldReviewMemory", () => {
  it("skips thanks and reviews a clinical question and a short correction", () => {
    assert.equal(shouldReviewMemory("thanks"), false);
    assert.equal(shouldReviewMemory("ok"), false);
    assert.equal(shouldReviewMemory("too long"), true);
    assert.equal(shouldReviewMemory("What is the dose of amoxicillin?"), true);
    assert.equal(shouldReviewMemory("Je préfère des lettres de referral plus courtes."), true);
  });
});

describe("prepareMemoryReview", () => {
  it("redacts an email and an NHS number before the model sees the turn", () => {
    const review = prepareMemoryReview({
      currentMemory: "User is a GP.",
      userMessage: "Email me at gp@surgery.nhs.uk about NHS 123 456 7890. I prefer shorter referral letters.",
      previousKind: "referral",
      previousExcerpt: "Dear colleague, please see this patient. Kind regards.",
    });
    assert.doesNotMatch(review, /gp@surgery\.nhs\.uk/);
    assert.doesNotMatch(review, /123 456 7890/);
    assert.match(review, /Kind: referral/);
    assert.match(review, /shorter referral letters/);
    assert.match(review, /User is a GP/);
  });
});

describe("stripPatientMemory", () => {
  it("drops a patient result and keeps the clinician preference", () => {
    const cleaned = stripPatientMemory(
      "User is a GP. eGFR is 51 on empagliflozin 10 mg. User prefers shorter referral letters."
    );
    assert.match(cleaned, /User is a GP/);
    assert.match(cleaned, /shorter referral letters/);
    assert.doesNotMatch(cleaned, /eGFR/);
    assert.doesNotMatch(cleaned, /10 mg/);
  });
});
