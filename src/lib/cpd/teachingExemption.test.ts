import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTeachingFeedbackCpd } from "./teachingExemption";

describe("isTeachingFeedbackCpd", () => {
  it("accepts a teaching-feedback portfolio save", () => {
    assert.equal(
      isTeachingFeedbackCpd({
        question: "Teaching Feedback Review - Cardiology tutorial",
        tags: ["Teaching Feedback", "Education"],
      }),
      true
    );
  });

  it("rejects a normal learning log even if the teaching tag is copied on", () => {
    assert.equal(
      isTeachingFeedbackCpd({
        question: "Chest pain red flags",
        tags: ["Teaching Feedback"],
      }),
      false
    );
  });
});
