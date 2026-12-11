import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  acceptDailyStarters,
  londonDateKey,
  parseStarterJson,
  prepareAskedQuestions,
  previousLondonDate,
  sameStarter,
  shouldShowDailyStarters,
  STARTER_EVERY,
} from "@umbil/shared";

describe("daily starters", () => {
  it("shows on a blank chat only every fifth question", () => {
    assert.equal(STARTER_EVERY, 5);
    assert.equal(shouldShowDailyStarters(4), false);
    assert.equal(shouldShowDailyStarters(5), true);
    assert.equal(shouldShowDailyStarters(6), false);
    assert.equal(shouldShowDailyStarters(10), true);
  });

  it("uses the London day and the day before it", () => {
    assert.equal(londonDateKey(new Date("2026-06-14T23:30:00Z")), "2026-06-15");
    assert.equal(previousLondonDate("2026-06-15"), "2026-06-14");
  });

  it("strips an NHS number from the questions the model is allowed to see", () => {
    const prepared = prepareAskedQuestions([
      "Mrs Jones NHS 485 777 3456 CRP 120. I want absolute numbers.",
      "What is the amoxicillin dose in pneumonia?",
    ]);
    assert.equal(prepared.length, 2);
    assert.doesNotMatch(prepared[0] ?? "", /485/);
    assert.match(prepared[1] ?? "", /amoxicillin/);
  });

  it("keeps a fresh wording and drops yesterday's question", () => {
    assert.equal(
      sameStarter(
        "What is the usual adult amoxicillin dose for pneumonia?",
        "What is the usual adult amoxicillin dose for pneumonia?"
      ),
      true
    );
    const kept = acceptDailyStarters(
      [
        {
          label: "Dose",
          question: "What is the usual adult amoxicillin dose for pneumonia?",
        },
        {
          label: "Headache",
          question: "Which headache features need same-day assessment in adults?",
        },
      ],
      ["What is the usual adult amoxicillin dose for pneumonia?"]
    );
    assert.equal(kept.length, 1);
    assert.match(kept[0]?.question ?? "", /headache/i);
  });

  it("reads the model JSON and refuses a question that still has an identifier", () => {
    const parsed = parseStarterJson(
      'Sure\n{"prompts":[{"label":"Dose","question":"What is the adult amoxicillin course for pneumonia?"},{"label":"Bad","question":"Check NHS 485 777 3456 and the CRP."}]}'
    );
    const kept = acceptDailyStarters(parsed, []);
    assert.equal(kept.length, 1);
    assert.match(kept[0]?.question ?? "", /amoxicillin/);
  });
});
