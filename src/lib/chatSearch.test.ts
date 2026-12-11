import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chatSearchTerms, searchChatRows, type ChatSearchRow } from "@umbil/shared";

const row = (id: string, question: string, answer: string, createdAt: string): ChatSearchRow => ({
  conversationId: id,
  question,
  answer,
  createdAt,
});

describe("searchChatRows", () => {
  const rows = [
    row("editorial", "I'm writing an editorial on SGLT2 inhibitors", "Lead with the eGFR threshold.", "2026-12-01T10:00:00.000Z"),
    row("editorial", "What did we decide?", "Keep a practical tone for GPs.", "2026-12-02T10:00:00.000Z"),
    row("dose", "Amoxicillin dose", "500 mg three times a day for an adult.", "2026-12-03T10:00:00.000Z"),
  ];

  it("requires every word and uses the first question as the title", () => {
    const hits = searchChatRows(rows, "editorial eGFR");
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.conversationId, "editorial");
    assert.match(hits[0]?.title ?? "", /editorial on SGLT2/);
    assert.equal(hits[0]?.matchedAt, "2026-12-01T10:00:00.000Z");
    assert.match(hits[0]?.snippet ?? "", /eGFR/);
  });

  it("finds a word that is only in a later message", () => {
    const hits = searchChatRows(rows, "practical");
    assert.equal(hits[0]?.conversationId, "editorial");
    assert.equal(hits[0]?.matchedAt, "2026-12-02T10:00:00.000Z");
  });

  it("ignores a query that is only noise", () => {
    assert.deepEqual(chatSearchTerms("the and"), []);
    assert.deepEqual(searchChatRows(rows, "a"), []);
  });
});
