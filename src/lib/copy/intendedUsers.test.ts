import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INTENDED_USERS_SUMMARY, UK_FOCUS_SUMMARY } from "./intendedUsers";

describe("intended users copy", () => {
  it("includes clinicians, students, and UK practice", () => {
    assert.match(INTENDED_USERS_SUMMARY, /healthcare professionals/);
    assert.match(INTENDED_USERS_SUMMARY, /medical students/);
    assert.match(INTENDED_USERS_SUMMARY, /United Kingdom/);
    assert.match(UK_FOCUS_SUMMARY, /UK clinical practice/);
  });
});
