import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PENDING_QUESTION_KEY,
  peekPendingQuestion,
  savePendingQuestion,
  takePendingQuestion,
} from "./pendingQuestion";

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
    removeItem: (key: string) => {
      items.delete(key);
    },
  };
};

describe("pending question", () => {
  it("keeps the question for a day and then drops it", () => {
    const store = memory();
    const savedAt = Date.parse("2026-12-10T10:00:00Z");
    savePendingQuestion("  Red flags for headache?  ", store, savedAt);
    assert.equal(peekPendingQuestion(store, savedAt + 60_000), "Red flags for headache?");
    assert.equal(peekPendingQuestion(store, savedAt + 25 * 60 * 60 * 1000), null);
    assert.equal(store.getItem(PENDING_QUESTION_KEY), null);
  });

  it("returns the question once", () => {
    const store = memory();
    savePendingQuestion("Dose of amoxicillin in pregnancy", store, 1_000);
    assert.equal(takePendingQuestion(store, 2_000), "Dose of amoxicillin in pregnancy");
    assert.equal(takePendingQuestion(store, 2_000), null);
  });

  it("clears storage when the box is emptied", () => {
    const store = memory();
    savePendingQuestion("A question", store, 1_000);
    savePendingQuestion("   ", store, 2_000);
    assert.equal(peekPendingQuestion(store, 3_000), null);
  });
});
