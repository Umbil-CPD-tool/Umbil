import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTeachingAnalytics } from "./teachingAnalytics";

describe("calculateTeachingAnalytics", () => {
  it("averages scored answers, ignores not applicable, and groups GMC domains", () => {
    const result = calculateTeachingAnalytics([
      {
        answers: {
          q1: 5,
          q2: 4,
          q3: 5,
          q4: 0,
          q5: 4,
          q6: 5,
          q7: 5,
          q8: 4,
          q9: 5,
          q10: 4,
          effective: "Clear examples",
        },
      },
    ]);

    assert.equal(result.totalResponses, 1);
    assert.equal(result.questionScores.find((row) => row.id === "q4")?.score, "—");
    assert.equal(result.domainScores.find((row) => row.name.startsWith("Domain 2"))?.score, 5);
    assert.equal(result.comments[0]?.items[0], "Clear examples");
  });

  it("collects answers to custom session questions", () => {
    const result = calculateTeachingAnalytics(
      [{ answers: { q1: 5, custom_0: "Cover sepsis next" } }],
      ["Which case should we cover next?"]
    );
    assert.equal(result.customFeedback[0]?.answers[0], "Cover sepsis next");
  });
});
