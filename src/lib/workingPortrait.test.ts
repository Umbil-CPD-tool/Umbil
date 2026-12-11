import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptPortrait, formatWorkingPortrait, portraitFingerprint } from "@umbil/shared";

describe("working portrait", () => {
  it("changes only when the notes change", () => {
    const first = portraitFingerprint(["User is a GP.", "Prefers shorter referral letters."]);
    const same = portraitFingerprint(["Prefers shorter referral letters.", "User is a GP."]);
    const next = portraitFingerprint(["User is a GP.", "Prefers continuous prose."]);
    assert.equal(first, same);
    assert.notEqual(first, next);
  });

  it("keeps how they work and drops a patient result", () => {
    const portrait = acceptPortrait(
      "Writes referrals in continuous prose and wants challenging feedback. eGFR is 51 on empagliflozin 10 mg."
    );
    assert.match(portrait, /continuous prose/);
    assert.doesNotMatch(portrait, /eGFR/);
    assert.equal(acceptPortrait("NONE"), "");
    assert.match(formatWorkingPortrait(portrait), /shape of the work only/);
  });
});
