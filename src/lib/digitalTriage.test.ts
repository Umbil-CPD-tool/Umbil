import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzeTriageInput, detectHighRiskPhrases, matchTriagePresentations } from "@umbil/shared";
import { buildTriageTemplateInjection, needsImmediateEscalation } from "./digital-triage";

describe("shared digital triage", () => {
  it("matches a presentation and keeps the red-flag phrase id", () => {
    const keys = matchTriagePresentations("worst headache of my life, sudden severe headache");
    assert.ok(keys.includes("HEADACHE"));
    const flags = detectHighRiskPhrases("thunderclap headache");
    assert.deepEqual(
      flags.map((flag) => flag.id),
      ["thunderclap"]
    );
  });

  it("sends a feverish young baby and exertional stent pain out of the wait-for-reply script", () => {
    const baby = "19 day old with a fever of 38.2. Feeding a bit less. Not examined yet.";
    const chest =
      "Heavy feeling in my chest while walking up the hill, left arm ache, stent in 2019. Can you increase the omeprazole.";
    assert.equal(needsImmediateEscalation(baby), "neonate-fever");
    assert.equal(needsImmediateEscalation(chest), "cardiac");
    assert.equal(needsImmediateEscalation("sore throat for 2 days, no cough"), null);
    assert.match(buildTriageTemplateInjection(baby), /children's doctor today/);
    assert.match(buildTriageTemplateInjection(chest), /urgent care today/);
    assert.match(buildTriageTemplateInjection("sore throat for 2 days"), /Once you reply, we can advise/);
  });

  it("uses the child fever scaffold when the note is about a child", () => {
    const analysis = analyzeTriageInput("3 year old with a fever and poor feeding");
    assert.ok(analysis.presentationKeys.includes("FEVER_CHILD"));
    assert.ok(analysis.merged.redFlagQuestions.length > 0);
  });
});
