import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldChargeAskToolGeneration } from "./askToolCharge";

describe("shouldChargeAskToolGeneration", () => {
  it("charges a new chat tool generation", () => {
    assert.equal(shouldChargeAskToolGeneration(true, false), true);
  });

  it("does not charge an ordinary clinical question", () => {
    assert.equal(shouldChargeAskToolGeneration(false, false), false);
  });

  it("does not charge a revision of a draft that already used a tool credit", () => {
    assert.equal(shouldChargeAskToolGeneration(true, true), false);
  });
});
