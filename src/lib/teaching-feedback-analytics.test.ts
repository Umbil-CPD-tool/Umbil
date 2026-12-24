import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTeachingFeedbackAnalytics } from "./teaching-feedback-analytics";
import { isValidTeachingFeedbackAnswers } from "./teaching-feedback-submit";
import { TEACHING_FEEDBACK_QUESTIONS } from "./teaching-feedback-questions";

const scoredAnswers = (overrides: Record<string, unknown> = {}) => ({
  q1: 5,
  q2: 4,
  q3: 5,
  q4: 4,
  q5: 5,
  q6: 5,
  q7: 5,
  q8: 4,
  q9: 5,
  q10: 4,
  ...overrides,
});

describe("calculateTeachingFeedbackAnalytics", () => {
  it("averages scored answers and ignores not applicable", () => {
    const result = calculateTeachingFeedbackAnalytics(
      { id: "form-1", title: "Cardiology tutorial" },
      [
        { answers: scoredAnswers({ q1: 5, q2: 0, effective: "  Clear examples  ", improve: "More cases" }) },
        { answers: scoredAnswers({ q1: 3, q2: 4, learned: "Safer prescribing" }) },
      ]
    );

    assert.equal(result.stats.totalResponses, 2);
    assert.equal(result.stats.resultsReady, true);
    assert.equal(result.questionBreakdown.find((row) => row.id === "q1")?.score, 4);
    assert.equal(result.questionBreakdown.find((row) => row.id === "q2")?.score, 4);
    assert.equal(result.questionBreakdown.find((row) => row.id === "q2")?.count, 1);
    assert.equal(result.textFeedback.length, 2);
    assert.ok(result.textFeedback.some((entry) => entry.effective === "Clear examples"));
    assert.ok(result.textFeedback.some((entry) => entry.learned === "Safer prescribing"));
  });

  it("keeps results hidden until the first response arrives", () => {
    const result = calculateTeachingFeedbackAnalytics(
      { id: "form-2", title: "Empty lecture" },
      []
    );

    assert.equal(result.stats.totalResponses, 0);
    assert.equal(result.stats.resultsReady, false);
    assert.equal(result.textFeedback.length, 0);
    assert.equal(result.customFeedback.length, 0);
    assert.equal(TEACHING_FEEDBACK_QUESTIONS.length, 10);
  });

  it("groups answers to the educator's custom questions", () => {
    const result = calculateTeachingFeedbackAnalytics(
      { id: "form-3", title: "Simulation", custom_questions: ["Which case should we cover next?"] },
      [{ answers: scoredAnswers({ custom_0: "  Sepsis recognition  " }) }]
    );

    assert.equal(result.customFeedback[0]?.question, "Which case should we cover next?");
    assert.deepEqual(result.customFeedback[0]?.answers, ["Sepsis recognition"]);
  });
});

describe("isValidTeachingFeedbackAnswers", () => {
  it("accepts a complete Likert submission with optional comments", () => {
    assert.equal(
      isValidTeachingFeedbackAnswers(scoredAnswers({ additional: "Thank you", q8: 0 })),
      true
    );
  });

  it("rejects missing Likert items and unexpected keys", () => {
    const { q10, ...incomplete } = scoredAnswers();
    assert.equal(isValidTeachingFeedbackAnswers(incomplete), false);
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ extra: 5 })), false);
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ q1: 6 })), false);
  });

  it("rejects written answers the educator has not added to the form", () => {
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ effective: "Clear" }), []), false);
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ effective: "Clear" }), ["effective"]), true);
  });

  it("accepts custom answers only when the form has those questions", () => {
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ custom_0: "More cases" }), [], 0), false);
    assert.equal(isValidTeachingFeedbackAnswers(scoredAnswers({ custom_0: "More cases" }), [], 1), true);
  });
});
